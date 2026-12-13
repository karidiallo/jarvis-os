"""Measure real worker throughput over loopback with synthetic audio only."""
import asyncio
import base64
import json
import os
import time
from pathlib import Path

import numpy as np
import soxr
from websockets.asyncio.client import connect

clock = time.perf_counter
phrase = ("There are two options worth considering. We could start with a small "
          "pilot this week, then review the results together before making a decision.")


def cpu():
    stat = Path("/sys/fs/cgroup/cpu.stat").read_text().split()
    throttled = int(stat[stat.index("throttled_usec")+1])/1e6
    workers = [Path("/proc/1"), Path("/proc") / Path("/proc/1/task/1/children").read_text().split()[0]]
    return [throttled] + [sum(map(int, (p / "stat").read_text().split()[13:15])) /
                          os.sysconf("SC_CLK_TCK") for p in workers]


async def main():
    async with connect("ws://127.0.0.1:8790", proxy=None) as ws:
        async def read():
            return json.loads(await asyncio.wait_for(ws.recv(), 20))

        rate = (await read())["rate"]
        data = bytearray()
        starvation = []

        async def feed(pcm):
            start = clock()
            for offset in range(0, len(pcm), 2048):
                await asyncio.sleep(max(0, start+offset/32000-clock()))
                await ws.send(pcm[offset:offset+2048].ljust(2048, b"\0"))

        async def speak(key, text, mic, interrupt=False):
            before = cpu()
            start = clock()
            await ws.send(json.dumps(dict(type="speak", id=key, text=text)))
            task = asyncio.create_task(feed(mic))
            size = gap = seq = 0
            speech = partial = False
            try:
                while True:
                    event = await read()
                    kind = event["type"]
                    if kind == "start":
                        speech = True
                        print("onset_ms", round(1000*(clock()-start)), flush=True)
                        if interrupt:
                            await ws.send('{"type":"cancel"}')
                    elif kind == "partial":
                        partial = True
                    elif kind == "final":
                        if interrupt:
                            assert speech and partial and event["text"]
                            return
                    elif kind == "end":
                        assert not interrupt and event["id"] == key
                        break
                    else:
                        assert kind == "audio" and event["seq"] == seq and event["id"] == key
                        seq += 1
                        if interrupt and speech:
                            continue
                        if not size:
                            first = clock()
                        gap = max(gap, clock()-first-size/(rate*2)-.32)
                        chunk = base64.b64decode(event["pcm"])
                        if key == 1:
                            data.extend(chunk)
                        size += len(chunk)
                        await ws.send('{"type":"ack"}')
            finally:
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
            elapsed = clock()-start
            if key != 1:
                starvation.append(gap)
            print(key, "first_ms", round(1000*(first-start)), "rtf", round(elapsed*rate*2/size,3),
                  "starved_ms", round(gap*1000), "throttle,asr,tts",
                  [round((a-b)/elapsed,3) for a,b in zip(cpu(),before)], flush=True)

        await speak(1, "Please compare the two options for our business.", b"")
        await speak(2, phrase, bytes(32000*30))
        pcm = soxr.resample(np.frombuffer(data,"<i2"), rate, 16000).tobytes()
        await speak(3, phrase, bytes(16000)+pcm+bytes(96000), True)
        await speak(4, phrase, bytes(32000*30))
        assert not any(starvation), "Sustained playback buffer exhausted"


asyncio.run(main())
