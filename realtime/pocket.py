"""Warm Pocket process. Only protocol records go to stdout."""
import base64
import contextlib
import json
import queue
import sys
import threading

wire = sys.stdout
sys.stdout = sys.stderr

import torch
from pocket_tts import TTSModel

torch.set_num_threads(2)
torch.set_num_interop_threads(1)
speaker = "stuart_bell"
quantized = True
model = TTSModel.load_model(quantize=quantized)
voice = model.get_state_for_audio_prompt(speaker)
jobs = queue.Queue(1)
latest = None


def receive():
    global latest
    for line in sys.stdin:
        job = json.loads(line)
        if latest:
            latest.set()
        latest = threading.Event() if job.get("id") else None
        try:
            jobs.get_nowait()
        except queue.Empty:
            pass
        if latest:
            job["stop"] = latest
            jobs.put(job)
    if latest:
        latest.set()
    jobs.put(None)


def emit(**event):
    print(json.dumps(event), file=wire, flush=True)


threading.Thread(target=receive, daemon=True).start()
emit(type="ready", rate=model.sample_rate, engine="pocket_tts", voice=speaker, int8=quantized)
while job := jobs.get():
    key = job["id"]
    try:
        stop = job["stop"]
        with contextlib.closing(model.generate_audio_stream(voice, job["text"], stop=stop)) as chunks:
            for i, chunk in enumerate(chunks):
                if stop.is_set():
                    continue
                pcm = (chunk.detach().flatten().clamp(-1, 1) * 32767).short().numpy()
                emit(type="audio", id=key, seq=i, pcm=base64.b64encode(pcm).decode())
        emit(type="end", id=key)
    except Exception:
        emit(type="error", id=key)
