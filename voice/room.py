"""Local LiveKit peer. PCM is sent over reliable WebRTC data packets, not RTP."""
import asyncio
import base64
import json
import os
import threading
import time
from livekit import rtc

slots = threading.BoundedSemaphore(4)


def join(token, recognize, gate):
    if not slots.acquire(False):
        raise ValueError("room limit")
    ready = threading.Event()

    async def serve():
        room = rtc.Room()
        done = asyncio.Event()
        frames = bytearray()
        sequence = count = 0
        pending = set()
        last = 0

        async def answer(turn, lang, raw):
            if not gate.acquire(False):
                result = {"error": "busy"}
            else:
                try:
                    result = await asyncio.to_thread(recognize, {"lang": lang, "pcm": base64.b64encode(raw)})
                except Exception:
                    result = {"error": "inference"}
                finally:
                    gate.release()
            await room.local_participant.publish_data(json.dumps(result), reliable=True,
                topic="result:"+str(turn), destination_identities=["browser"])

        @room.on("participant_disconnected")
        def left(participant):
            if participant.identity == "browser":
                done.set()

        @room.on("data_received")
        def packet(pkt):
            nonlocal sequence, count, last
            if not pkt.participant or pkt.participant.identity != "browser":
                return
            try:
                kind, turn, index, lang = (pkt.topic or "").split(":")
                turn, index = int(turn), int(index)
                if turn > sequence and index == 0:
                    frames.clear()
                    sequence, count = turn, 0
                if turn != sequence or count != index or len(frames)+len(pkt.data)>960000 or count>100:
                    raise ValueError()
                if kind=="pcm" and pkt.data:
                    frames.extend(pkt.data)
                    count += 1
                elif kind=="end" and frames and not pending and time.monotonic()-last>.5:
                    last = time.monotonic()
                    task = asyncio.create_task(answer(turn, lang, bytes(frames)))
                    pending.add(task)
                    task.add_done_callback(pending.discard)
                    count = -1
                    frames.clear()
                else:
                    raise ValueError()
            except ValueError:
                done.set()

        try:
            await asyncio.wait_for(room.connect(os.environ["LIVEKIT_INTERNAL_URL"], token), 6)
            ready.set()
            await asyncio.wait_for(done.wait(), 300)
        except (TimeoutError, rtc.ConnectError):
            pass
        finally:
            frames.clear()
            await room.disconnect()

    def run():
        try:
            asyncio.run(serve())
        finally:
            slots.release()
    threading.Thread(target=run, daemon=True).start()
    if not ready.wait(8):
        raise RuntimeError("room unavailable")
    return {"ok": True}
