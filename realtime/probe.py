"""Synthetic Stuart Bell round trip inside a network-isolated worker."""
import asyncio
import base64
import json
import time
from pathlib import Path

import numpy as np
import soxr
from websockets.asyncio.client import connect

clock = time.perf_counter


async def run():
    async with connect("ws://127.0.0.1:8790", proxy=None) as ws:
        async def send(**item):
            await ws.send(json.dumps(item))

        async def read():
            event = json.loads(await asyncio.wait_for(ws.recv(), 20))
            assert event["type"] != "error"
            return event

        rate = (await read())["rate"]
        sample = bytearray()

        async def synth(key, text, collect=False):
            start = clock()
            await send(type="speak", id=key, text=text)
            size = seq = 0
            while True:
                e = await read()
                if e["type"] in ("partial", "start", "final"):
                    events.append((clock(), e))
                    continue
                assert e["id"] == key
                if e["type"] == "end":
                    break
                assert e["seq"] == seq
                seq += 1
                if not size:
                    first = clock() - start
                chunk = base64.b64decode(e["pcm"])
                size += len(chunk)
                if collect:
                    sample.extend(chunk)
                await send(type="ack")
            print("Stuart", key, "chunks", seq, "first_ms", round(first*1000),
                  "RTF", round((clock()-start)*2*rate/size, 3), flush=True)

        events = []
        text = "Please compare the two options and explain which one would be better for our business."
        await synth(1, text, True)
        await synth(2, "Good morning. What would you like to discuss today?")
        await send(type="speak", id=3, text=text)
        assert (await read())["id"] == 3
        await send(type="cancel")
        await asyncio.sleep(.2)
        pcm = soxr.resample(np.frombuffer(sample, "<i2"), rate, 16000).tobytes()
        data = pcm + bytes(8000) + pcm
        start = clock()
        cpu = Path("/sys/fs/cgroup/cpu.stat")
        before = int(cpu.read_text().split()[1])

        async def feed():
            for i in range(0, len(data)+96000, 2048):
                await asyncio.sleep(max(0, start+i/32000-clock()))
                await ws.send(data[i:i+2048].ljust(2048, b"\0"))

        await asyncio.gather(feed(), synth(4, text))
        while not events or events[-1][1]["type"] != "final":
            event = await read()
            events.append((clock(), event))
        finals = [e for _, e in events if e["type"] == "final"]
        print("first partial ms", round(1000*(next(t for t,e in events if e["type"]=="partial")-start)),
              "finals", [(e["silenceMs"], e["text"]) for e in finals],
              "avg cores", round((int(cpu.read_text().split()[1])-before)/1e6/(clock()-start),2),
              "peak MiB", int(Path("/sys/fs/cgroup/memory.peak").read_text())//2**20)
        assert "business" in " ".join(e["text"].lower() for e in finals)


asyncio.run(run())
