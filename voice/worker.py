"""Private, bounded, single-flight speech worker. No audio files or request logs."""
import base64
import functools
import io
import json
import logging
import os
from pathlib import Path
import threading
import time
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
from faster_whisper import WhisperModel
from faster_whisper.vad import VadOptions, get_speech_timestamps
from piper import PiperVoice, SynthesisConfig
import onnxruntime as ort

logging.getLogger("piper.phoneme_ids").setLevel(logging.ERROR)
ROOT = Path(os.getenv("MODEL_DIR", "/models"))
STT = ROOT / os.getenv("WHISPER_MODEL", "whisper")
THREADS = max(1, min(8, int(os.getenv("VOICE_THREADS", "2"))))
VAD = VadOptions(threshold=float(os.getenv("VAD_THRESHOLD", "0.5")),
                 min_speech_duration_ms=220, min_silence_duration_ms=450)
if not 0 < VAD.threshold < 1:
    raise ValueError("Invalid VAD threshold")
LANGS = set(os.getenv("VOICE_LANGS", "pl,en,fr,es").split(","))
VOICES = {p.stem: p for p in ROOT.glob("*.onnx")
          if p.name[:2] in LANGS and Path(str(p)+".json").is_file()}
gate = threading.BoundedSemaphore(1)


@functools.lru_cache(maxsize=1)
def recognizer():
    return WhisperModel(str(STT), device="cpu", compute_type="int8",
                        cpu_threads=THREADS, local_files_only=True)


@functools.lru_cache(maxsize=1)
def speaker(name):
    from piper.config import PiperConfig
    path = VOICES[name]
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = THREADS
    opts.inter_op_num_threads = 1
    return PiperVoice(config=PiperConfig.from_dict(json.loads(Path(str(path)+".json").read_text())),
                      session=ort.InferenceSession(str(path), opts, providers=["CPUExecutionProvider"]))


def transcribe(payload):
    raw = base64.b64decode(payload["pcm"], validate=True)
    lang = payload["lang"]
    if lang not in LANGS | {"auto"} or not 6400 <= len(raw) <= 960000 or len(raw) % 2:
        raise ValueError()
    audio = np.frombuffer(raw, dtype="<i2").astype(np.float32)/32768
    if not get_speech_timestamps(audio, VAD):
        return {"text": "", "silence": True}
    segments, info = recognizer().transcribe(audio, language=None if lang=="auto" else lang,
        beam_size=2, condition_on_previous_text=False, without_timestamps=True, max_new_tokens=180)
    text = " ".join(s.text.strip() for s in segments if s.no_speech_prob < .65 and s.avg_logprob > -1.2)
    return {"text": text[:2000], "language": info.language, "languageProbability": info.language_probability}


def synthesize(payload):
    text = payload["text"]
    if not 0 < len(text.strip()) <= 280 or payload["voice"] not in VOICES:
        raise ValueError()
    model = speaker(payload["voice"])
    cfg = SynthesisConfig(length_scale=1/max(.65, min(1.6, float(payload.get("rate", 1)))),speaker_id=0)
    out = io.BytesIO()
    with wave.open(out, "wb") as wav:
        wav.setparams((1, 2, model.config.sample_rate, 0, "NONE", ""))
        for chunk in model.synthesize(text, syn_config=cfg):
            wav.writeframes(chunk.audio_int16_bytes)
            if out.tell() > 2_000_000:
                raise ValueError()
    return {"wav": base64.b64encode(out.getvalue()).decode()}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def send(self, code, body):
        raw = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path != "/health":
            return self.send(404,{})
        self.send(200, {"stt": all((STT/f).is_file() for f in ["model.bin","config.json","tokenizer.json"]),
                        "voices": sorted(VOICES), "languages": sorted(LANGS)})

    def do_POST(self):
        if not gate.acquire(False):
            return self.send(429,{})
        try:
            self.connection.settimeout(8)
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= 1_300_000:
                return self.send(413,{})
            payload = json.loads(self.rfile.read(size))
            if self.path == "/room" and os.getenv("LIVEKIT_INTERNAL_URL"):
                from room import join
                return self.send(200, join(payload["token"],transcribe,gate))
            op = {"/stt": transcribe, "/tts": synthesize}[self.path]
            start = time.perf_counter()
            result = op(payload)
            result["engineMs"] = round((time.perf_counter()-start)*1000)
        except (KeyError, TypeError, ValueError):
            return self.send(400,{})
        except Exception:
            return self.send(503,{})
        finally:
            gate.release()
        self.send(200,result)


if __name__ == "__main__":
    ThreadingHTTPServer((os.getenv("VOICE_BIND","127.0.0.1"), 8787),Handler).serve_forever()
