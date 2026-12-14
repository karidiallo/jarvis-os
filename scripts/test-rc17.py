"""Real local SQLite + Chromium. Set REAL_VOICE=1 for a local worker and Piper test input."""
import base64, json, os, socket, subprocess, tempfile, threading, time, urllib.request, wave
from pathlib import Path
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
real=os.getenv('REAL_VOICE')=='1'
worker='http://127.0.0.1:8787'
calls=[]

class Mock(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def output(self,payload):
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(json.dumps(payload).encode())
    def do_GET(self):
        self.output(dict(stt=True,voices=['en-us-libritts-high'],languages=['en']))
    def do_POST(self):
        p=json.loads(self.rfile.read(int(self.headers['content-length'])))
        if self.path=='/stt':
            return self.output(dict(text='Please tell me what time the meeting starts tomorrow.',language='en'))
        if self.path=='/tts':
            return self.output(dict(wav=base64.b64encode(audio.read_bytes()).decode()))
        assert self.path=='/v1/chat/completions' and p['stream']
        calls.append(p['messages'][-1]['content'])
        self.send_response(200)
        self.send_header('Content-Type','text/event-stream')
        self.end_headers()
        self.wfile.write(b'data: {"choices":[{"delta":{"content":"The meeting starts tomorrow morning. "}}]}\n\n')
        self.wfile.flush()
        time.sleep(2)
        self.wfile.write(b'data: {"choices":[{"delta":{"content":"Bring your notes."}}]}\n\ndata: [DONE]\n\n')

def mock(port):
    s=ThreadingHTTPServer(('127.0.0.1',port),Mock)
    threading.Thread(target=s.serve_forever,daemon=True).start()
    return s.server_port

with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
    audio=Path(tmp)/'input.wav'
    if real:
        body=json.dumps(dict(text='Please tell me what time the meeting starts tomorrow.',voice='en-us-libritts-high')).encode()
        with urllib.request.urlopen(worker+'/tts',body,timeout=20) as r:
            audio.write_bytes(base64.b64decode(json.load(r)['wav']))
    else:
        mock(8787)
        import math,struct
        with wave.open(str(audio),'wb') as f:
            f.setparams((1,2,16000,0,'NONE',''))
            f.writeframes(b''.join(struct.pack('<h',int(8000*math.sin(i/15))) for i in range(16000)))
    with wave.open(str(audio),'rb') as f:
        params=f.getparams()
        samples=f.readframes(f.getnframes())
    with wave.open(str(audio),'wb') as f:
        f.setparams(params)
        f.writeframes(samples+bytes(params.framerate*2))
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    origin=f'http://127.0.0.1:{port}'
    env=dict(PATH=os.environ['PATH'],JARVIS_DB=tmp+'/fixture.sqlite',PORT=str(port),HERMES_ENABLED='true',
             HERMES_OWNER_USERNAME='alpha',HERMES_API_URL=f'http://127.0.0.1:{mock(0)}',
             HERMES_API_KEY='fixture-only',JARVIS_VOICE_URL=worker)
    if os.getenv('TEST_RC19'):
        env.update(JARVIS_REALTIME_URL='ws://127.0.0.1:8790')
    if os.getenv('TEST_LIVEKIT'):
        env.update(LIVEKIT_PUBLIC_URL='ws://127.0.0.1:7880',LIVEKIT_API_KEY='fixture',
                   LIVEKIT_API_SECRET='synthetic-only-not-a-real-credential-abcdef')
    for name in ['alpha','bravo']:
        subprocess.run(['node','server/create-user.mjs',name,name],cwd=root,env=env,input='local-fixture-123',text=True,check=True)
    api=subprocess.Popen(['node','server/server.mjs'],cwd=root,env=env,stdout=subprocess.PIPE)
    try:
        assert b'listening' in api.stdout.readline()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--use-fake-device-for-media-stream',
            '--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+str(audio),'--disable-background-networking'])
        page=browser.new_page(viewport={'width':1280,'height':800})
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith((origin+'/','blob:')) else r.abort())
        def post(client,path,p,uid=''):
            return client.post(origin+'/api/'+path,data=p,headers={'Origin':origin,'X-Jarvis-Account':uid})
        def login(client,name):
            r=post(client,'login',dict(username=name,password='local-fixture-123'))
            assert r.ok
            return client.get(origin+'/api/session').json()['user']['id']
        a=page.request
        b=pw.request.new_context()
        assert post(a,'voice/open',{}).status==401
        uid=login(a,'alpha')
        time.sleep(.85)
        other=login(b,'bravo')
        token=post(a,'voice/open',{},uid).json()['session']
        if os.getenv('TEST_RC19'):
            foreign=post(b,'voice/open',{},other).json()['session']
            page.goto(origin)
            assert page.evaluate("""session=>new Promise((resolve,reject)=>{
                const ws=new WebSocket(location.origin.replace('http','ws')+'/api/voice/live');
                ws.onopen=()=>ws.send(JSON.stringify({session}));
                ws.onmessage=()=>reject(Error('Foreign session admitted'));
                ws.onclose=e=>resolve(e.code);
            })""",foreign)==1008
        assert post(b,'voice/stt',dict(session=token,seq=1),other).status==403
        assert post(b,'voice/open',{},uid).status==409
        assert post(b,'initiative',dict(action='history'),uid).status==409
        assert post(a,'voice/stt',dict(session=token,seq=1,pcm='too short',lang='en'),uid).status==400
        assert post(a,'voice/close',dict(session=token),uid).ok
        time.sleep(.15)
        assert post(a,'voice/stt',dict(session=token,seq=2),uid).status==403
        if os.getenv('TEST_RC19'):
            page.add_init_script("""navigator.mediaDevices.getUserMedia=async()=>{
                throw new DOMException('Denied','NotAllowedError')
            }""")
        page.goto(origin)
        page.locator('#jarvisContext8').wait_for(state='attached')
        page.locator('#boot113').wait_for(state='detached')
        if os.getenv('TEST_RC19'):
            page.evaluate('''async ()=>{
                JarvisPreviewStorage.setItem('jarvis-voice17',JSON.stringify({
                    language:'en-GB',speech:'pl-PL',transport:'LiveKit',rate:1.6,voices:{'en-GB':'old'}
                }))
                await JarvisPreviewStorage.flush()
            }''')
            page.reload()
            page.locator('#jarvisContext8').wait_for(state='attached')
            page.locator('#boot113').wait_for(state='detached')
        elif real or os.getenv('TEST_LIVEKIT'):
            page.evaluate('''async transport=>{
                JarvisPreviewStorage.setItem('jarvis-voice17',JSON.stringify({transport,recognition:'en-US'}))
                await JarvisPreviewStorage.flush()
            }''','LiveKit' if os.getenv('TEST_LIVEKIT') else 'HTTPS')
            page.reload()
            page.locator('#jarvisContext8').wait_for(state='attached')
            page.locator('#boot113').wait_for(state='detached')
        page.evaluate("window.originalCore=document.getElementById('cube')")
        page.locator("#dockAgent09").evaluate("el=>el.click()")
        panel=page.locator('#personalVoice184')
        def btn(name):return panel.locator('[data-v17='+name+']')
        if os.getenv('TEST_RC19'):
            def phase(state):
                page.locator('#personalVoice184[data-state='+state+']').wait_for(timeout=15000)
            phase('ERROR')
            btn('transcript').click()
            for index in range(3):
                panel.locator('[data-words]').fill('Typed message '+str(index))
                btn('send').click()
                try:
                    phase('JARVIS_SPEAKING')
                except Exception:
                    print(panel.locator('[data-info]').text_content(), errors)
                    raise
                assert btn('mic').get_attribute('aria-pressed')=='false'
                if index==1:
                    btn('stop').click()
                    phase('MUTED')
                    page.wait_for_timeout(2100)
                    phase('MUTED')
                else:
                    phase('IDLE')
                    assert 'Bring your notes' in panel.locator('[data-answer]').text_content()
                    timing=panel.locator('[data-timing]').text_content()
                    print(timing)
                    assert 'First PCM' in timing and 'PCM to render' in timing
                    assert 'Within phrase' not in timing
                    assert '1×' in panel.locator('[data-engine]').text_content()
            for action in ['replay','preview','arm']:
                if action=='preview':
                    btn('settings').click()
                    panel.locator('summary').filter(has_text='Languages').click()
                if action=='arm':
                    panel.locator('summary').filter(has_text='Initiative').click()
                    panel.locator('[name=initiative]').select_option('1')
                btn(action).click()
                phase('JARVIS_SPEAKING')
                assert 'Pocket TTS INT8 · Stuart Bell' in panel.locator('[data-engine]').text_content()
                phase('IDLE')
            assert len(calls)==3 and not errors,errors
            print('PASS RC19 denied mic, authenticated audio, stop and recovery')
            browser.close()
            raise SystemExit(0)
        page.locator('#personalVoice184[data-state=LISTENING]').wait_for()
        btn('mic').click()
        btn('settings').click()
        panel.locator('summary').filter(has_text='Languages').click()
        btn('preview').click()
        page.locator('#personalVoice184[data-state=ERROR]').wait_for()
        assert 'Realtime unavailable' in panel.locator('[data-info]').text_content()
        panel.locator('[data-legacy]').check()
        btn('settings').click()
        btn('mic').click()
        page.locator('#personalVoice184[data-state=LISTENING]').wait_for()
        assert panel.evaluate("el=>el.querySelector('canvas')===originalCore")
        def shot(name):
            if os.getenv('VOICE_SHOTS'):
                page.screenshot(path=os.path.join(os.environ['VOICE_SHOTS'],name+'.png'))
        page.wait_for_timeout(350)
        if os.getenv('TEST_LIVEKIT'):
            assert 'WebRTC' in panel.locator('[data-provider]').text_content()
        shot('listening')
        btn('transcript').click()
        def wait(predicate):
            end=time.monotonic()+30
            while not page.evaluate(predicate):
                if errors or time.monotonic()>end or panel.get_attribute('data-state')=='ERROR':
                    raise AssertionError((errors,panel.inner_text()[:450]))
                page.wait_for_timeout(80)
        wait("document.querySelector('#personalVoice184').dataset.state==='JARVIS_SPEAKING'")
        assert 'Bring' not in panel.locator('[data-answer]').text_content()
        shot('conversation')
        wait("document.querySelector('[data-answer]').textContent.includes('Bring')")
        print(panel.locator('[data-timing]').text_content())
        wait("document.querySelector('#personalVoice184').dataset.state==='LISTENING'")
        wait("document.querySelector('#personalVoice184').dataset.state==='JARVIS_SPEAKING'")
        print('Second turn',panel.locator('[data-timing]').text_content())
        btn('stop').click()
        assert panel.get_attribute('data-state')=='MUTED' and len(calls)==2
        page.wait_for_timeout(2200)
        assert panel.get_attribute('data-state')=='MUTED'
        print('PASS two automatic turns, streaming audio, stop during SSE')
        btn('replay').click()
        page.locator('#personalVoice184[data-state=JARVIS_SPEAKING]').wait_for()
        page.locator('#personalVoice184[data-state=IDLE]').wait_for()
        assert not errors,errors
        print('PASS', 'real STT/TTS' if real else 'mock STT/TTS', 'mock Hermes, Chromium playback, interruption, auth')
        page.set_viewport_size({'width':390,'height':844})
        shot('mobile')
        btn('settings').click()
        assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        panel.locator('summary').filter(has_text='Initiative').click()
        panel.locator('[name=initiative]').select_option('1')
        panel.locator('[name=zone]').fill('UTC')
        panel.locator('[name=zone]').blur()
        for name,value in [('quiet','00:00'),('wake','00:00'),('reminder','Test reminder'),
                           ('remindAt',time.strftime('%H:%M',time.gmtime()))]:
            el=panel.locator('[name='+name+']')
            el.fill(value)
            el.blur()
        btn('arm').click()
        btn('arm').filter(has_text='Pause').wait_for()
        btn('poll').click()
        page.locator('.notice17').filter(has_text='Test reminder').wait_for()
        page.locator('#personalVoice184[data-state=JARVIS_SPEAKING]').wait_for()
        page.locator('#personalVoice184[data-state=IDLE]').wait_for()
        page.get_by_text('Got it',exact=True).last.click()
        page.wait_for_timeout(300)
        btn('history').click()
        panel.locator('[data-log]').filter(has_text='ACKNOWLEDGED').wait_for()
        panel.locator('summary').filter(has_text='Language Academy').click()
        panel.locator('[data-expression]').fill('Bonjour')
        panel.locator('[data-meaning]').fill('Hello')
        btn('addCard').click()
        btn('reveal').click()
        assert 'Hello' in panel.locator('[data-card]').inner_text()
        btn('good').click()
        assert '0 due' in panel.locator('[data-progress]').inner_text()
        btn('spanish').click()
        assert '0 words' in panel.locator('[data-progress]').inner_text()
        btn('speaker').click()
        btn('lesson').click()
        wait("document.querySelector('[data-answer]').textContent.includes('Bring') && !JarvisAssistantUI.isBusy()")
        assert 'es-ES' in calls[-1] and 'Language tutor' in calls[-1]
        page.once('dialog',lambda dialog:dialog.accept('Good'))
        btn('finish').click()
        assert '1 exercises' in panel.locator('[data-progress]').inner_text()
        page.evaluate('JarvisPreviewStorage.flush()')
        meta=json.loads(a.get(origin+'/api/session').json()['snapshot']['entries']['jarvis-voice17'])
        assert meta['cards'][0]['days']==1 and meta['lessons'][0]['lang']=='es-ES'
        assert 'jarvis-voice17' not in b.get(origin+'/api/session').json()['snapshot']['entries']
        assert not errors,errors
        print('PASS proactive speech, receipt, Academy review, lesson and isolation')
        btn('normal').click()
        btn('transcript').click()
        panel.locator('[data-words]').fill('Typed question')
        btn('send').click()
        wait("document.querySelector('[data-answer]').textContent.includes('Bring') && !JarvisAssistantUI.isBusy()")
        assert 'Typed question' in calls[-1]
        btn('exit').click()
        assert panel.is_hidden()
        assert page.evaluate("originalCore.parentElement.id!=='personalVoice184' && !originalCore.voiceFrame")
        page.evaluate("() => { navigator.mediaDevices.getUserMedia=()=>Promise.reject(new DOMException('Denied','NotAllowedError')) }")
        page.evaluate('JarvisAssistantUI.openVoice()')
        page.locator('#personalVoice184[data-state=ERROR]').wait_for()
        assert 'blocked' in panel.locator('[data-info]').inner_text()
        assert not errors,errors
        print('PASS permission denied and text fallback')
        browser.close()
    except Exception as exc:
        if os.getenv('GITHUB_ACTIONS'):
            import traceback
            line=next(frame.lineno for frame in reversed(traceback.extract_tb(exc.__traceback__)) if frame.filename==__file__)
            detail=str(exc).splitlines()[0][:300] if str(exc) else type(exc).__name__
            print(f'::error file=scripts/test-rc17.py,line={line}::Voice test after {len(calls)} chat calls. {detail}')
        raise
    finally:
        api.terminate()
        api.wait(timeout=10)
        for line in api.stdout:
            if line.startswith(b'jarvis_chat_timing'):
                print(line.decode().strip())
                break
