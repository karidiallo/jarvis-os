"""One private streaming session per CPU worker. PCM16 mono, 16 kHz in."""
import asyncio
import time
import json
import os
import traceback
import uuid
from collections import deque
from pathlib import Path

import numpy as np
import sherpa_onnx
from pipecat.audio.turn.smart_turn.local_smart_turn_v3 import LocalSmartTurnAnalyzerV3
from pipecat.audio.turn.smart_turn.base_smart_turn import SmartTurnParams, EndOfTurnState
from pipecat.audio.vad.silero import SileroVADAnalyzer
from websockets.asyncio.server import serve

RATE = 16000
model = Path("/models/asr")


class Recognition:
    def __init__(self):
        self.asr = sherpa_onnx.OnlineRecognizer.from_transducer(
            tokens=str(model / "tokens.txt"), num_threads=2, sample_rate=RATE,
            feature_dim=80, provider="cpu", enable_endpoint_detection=False,
            **{name: str(model / f"{name}.int8.onnx") for name in ("encoder", "decoder", "joiner")})
        self.turn = LocalSmartTurnAnalyzerV3(sample_rate=RATE, params=SmartTurnParams(stop_secs=2.3))
        self.turn.set_sample_rate(RATE)
        self.vad = SileroVADAnalyzer(sample_rate=RATE)
        self.vad.set_sample_rate(RATE)
        self.reset()

    def reset(self):
        self.pre = deque(maxlen=16)
        self.stream = None
        self.partial = ""
        self.voiced = self.quiet = self.samples = 0
        self.turn.clear()
        self.vad._model.reset_states()

    def decode(self, stream, pcm, final):
        audio = np.frombuffer(pcm, dtype="<i2").astype(np.float32) / 32768
        stream.accept_waveform(RATE, audio)
        if final:
            stream.input_finished()
        while self.asr.is_ready(stream):
            self.asr.decode_stream(stream)
        return self.asr.get_result(stream).strip()

    async def accept(self, pcm, send):
        # Silero consumes 512 samples. Keep pre-roll until sustained speech.
        speech = self.vad.voice_confidence(pcm) >= .55
        if self.stream is None:
            self.pre.append(pcm)
            self.voiced = self.voiced + 512 if speech else 0
            if self.voiced < .128 * RATE:
                return
            self.stream = self.asr.create_stream()
            await send(type="start")
            for frame in list(self.pre)[:-1]:
                self.turn.append_audio(frame, False)
            packet = b"".join(self.pre)
        else:
            packet = pcm
        self.samples += len(packet) // 2
        self.quiet = 0 if speech else self.quiet + 512
        started = time.monotonic()
        state = self.turn.append_audio(pcm, speech)
        if self.quiet in (14*512, 35*512):
            state, _ = await self.turn.analyze_end_of_turn()
        final = state == EndOfTurnState.COMPLETE or self.samples >= RATE * 90
        if final:
            packet += bytes(2 * max(0, RATE - self.quiet))
        decoding = time.monotonic()
        text = await asyncio.to_thread(self.decode, self.stream, packet, final)
        if final:
            await send(type="final", text=text, silenceMs=self.quiet // 16,
                       endpointMs=round((decoding-started)*1000),
                       asrMs=round((time.monotonic()-decoding)*1000))
            self.reset()
        elif text and text != self.partial:
            self.partial = text
            await send(type="partial", text=text)


async def main():
    cores = sorted(os.sched_getaffinity(0))
    if len(cores) >= 6:
        # Pocket has concurrent latent generation and decoding, each using
        # two Torch threads. The child inherits this mask across exec.
        os.sched_setaffinity(0, cores[-4:])
    proc = await asyncio.create_subprocess_exec(
        "/tts/bin/python", "-u", "pocket.py", stdin=-1, stdout=-1)
    if len(cores) >= 6:
        os.sched_setaffinity(0, cores[:2])
    recognizer = Recognition()
    ready = json.loads(await asyncio.wait_for(proc.stdout.readline(), 120))
    lock = asyncio.Lock()

    async def monitor():
        await proc.wait()
        os._exit(1)

    async def session(ws):
        if lock.locked():
            return await ws.close(1013)
        async with lock:
            recognizer.reset()
            active = None
            previous = 0
            credit = asyncio.BoundedSemaphore(20)

            async def send(**item):
                await asyncio.wait_for(ws.send(json.dumps(item)), 5)

            def command(**item):
                proc.stdin.write(json.dumps(item).encode() + b"\n")

            async def output():
                nonlocal active
                while True:
                    event = json.loads(await proc.stdout.readline())
                    if not active or event["id"] != active[0]:
                        continue
                    if event["type"] == "audio":
                        await asyncio.wait_for(credit.acquire(), 15)
                        if not active or event["id"] != active[0]:
                            continue
                    event["id"] = active[1]
                    if event["type"] != "audio":
                        active = None
                    await send(**event)

            async def receive():
                nonlocal active, previous, credit
                await send(**ready)
                while True:
                    data = await asyncio.wait_for(ws.recv(), 150)
                    if isinstance(data, bytes):
                        if len(data) != 2048:
                            raise ValueError()
                        for offset in (0, 1024):
                            await recognizer.accept(data[offset:offset+1024], send)
                        continue
                    msg = json.loads(data)
                    op = msg["type"]
                    if op == "cancel":
                        active = None
                        command()
                        if credit.locked():
                            credit.release()
                        credit = asyncio.BoundedSemaphore(20)
                    elif op == "ack":
                        credit.release()
                    elif op == "speak" and not active:
                        key, text = msg["id"], msg["text"]
                        if type(key) is not int or not previous < key <= 2**53 or not isinstance(text, str) or not 1 <= len(text.strip()) <= 280 or len(text)>280:
                            raise ValueError()
                        previous = key
                        active = (uuid.uuid4().hex, key)
                        command(id=active[0], text=text)
                    else:
                        raise ValueError()

            tasks = [asyncio.create_task(fn()) for fn in (receive, output)]
            try:
                done, _ = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
                for task in done:
                    error = task.exception()
                    if error:
                        print(type(error).__name__, traceback.extract_tb(error.__traceback__)[-1].lineno)
                        await ws.close(1008)
            finally:
                command()
                for task in tasks:
                    task.cancel()
                await asyncio.gather(*tasks, return_exceptions=True)

    async with serve(session, "0.0.0.0", 8790, max_size=4096, max_queue=32, compression=None):
        print("RC19 ready", ready["rate"])
        await monitor()


if __name__ == "__main__":
    asyncio.run(main())
