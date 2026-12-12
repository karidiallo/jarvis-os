"""Synthetic speech round trips. No audio written to disk."""
import base64
import io
import resource
import time
import wave
import worker as w

samples={"en":"Please tell me what time the meeting starts tomorrow.",
         "pl":"Dzień dobry, jaki jest plan na jutro?",
         "fr":"Bonjour, quelle heure est-il à Paris ?",
         "es":"Buenos días, ¿qué tiempo hace hoy en Madrid?"}
clock=time.perf_counter
for lang,text in samples.items():
    name=next((v for v in w.VOICES if v.startswith(lang+'-')),None)
    if not name:
        print(lang,'missing')
        continue
    for run in range(2):
        cpu=time.process_time()
        start=clock()
        raw=w.synthesize(dict(text=text,voice=name))
        t=clock()
        with wave.open(io.BytesIO(base64.b64decode(raw['wav']))) as f:
            rate=f.getframerate()
            data=w.np.frombuffer(f.readframes(f.getnframes()),dtype='<i2')
            pcm=w.np.interp(w.np.arange(0,len(data),rate/16000),w.np.arange(len(data)),data).astype('<i2')
        payload=dict(pcm=base64.b64encode(pcm),lang=lang)
        before=clock()
        result=w.transcribe(payload)
        print(lang,run,"TTS %.3f STT %.3f audio %.2fs CPU %.3fs peak RSS %.1f MiB" %
              (t-start,clock()-before,len(pcm)/16000,time.process_time()-cpu,
               resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1024),result)
        assert result["text"]
assert w.transcribe(dict(pcm=base64.b64encode(bytes(32000)),lang="auto"))["silence"]
