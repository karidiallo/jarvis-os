"""Local SQLite + mocked Hermes HTTP tests. No real credentials or paid calls."""
import os, subprocess, tempfile, time, json, urllib.request, urllib.error, http.cookiejar, pathlib, socket, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
ROOT=pathlib.Path(__file__).resolve().parent
calls=[]
class Hermes(BaseHTTPRequestHandler):
    def do_POST(self):
        data=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert self.path=='/v1/chat/completions' and self.headers['Authorization']=='Bearer test-only'
        calls.append(data)
        result=json.dumps({'choices':[{'message':{'content':'Mock: '+data['messages'][-1]['content']}}],'usage':{'prompt_tokens':5,'completion_tokens':2}}).encode()
        self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(result)));self.end_headers();self.wfile.write(result)
    def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as tmp:
    sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
    mock=ThreadingHTTPServer(('127.0.0.1',0),Hermes);threading.Thread(target=mock.serve_forever,daemon=True).start()
    env={k:v for k,v in os.environ.items() if k not in ['DATABASE_URL','DATABASE_CA_CERT','PUBLIC_ORIGIN','FRONTEND_ORIGIN','HERMES_API_KEY']}
    env.update(JARVIS_DB=tmp+'/test.sqlite',PORT=str(port),HERMES_ENABLED='true',HERMES_OWNER_USERNAME='alpha',HERMES_API_URL=f'http://127.0.0.1:{mock.server_port}',HERMES_API_KEY='test-only',JARVIS_AI_DAILY_LIMIT='1')
    for user in ['alpha','bravo','charlie']:
        subprocess.run(['node',str(ROOT/'create-user.mjs'),user,user],input='test-password-123\n',text=True,env=env,check=True,capture_output=True)
    server=subprocess.Popen(['node',str(ROOT/'server.mjs')],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    base=f'http://127.0.0.1:{port}'
    def client():return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def req(c,path,data=None,status=200,origin=base,uid=None,method=None,extra=None):
        h={'Content-Type':'application/json'}
        if origin is not None:h['Origin']=origin
        if uid:h['X-Jarvis-Account']=uid
        h.update(extra or {})
        r=urllib.request.Request(base+path,data=None if data is None else json.dumps(data).encode(),headers=h,method=method)
        try:resp=c.open(r,timeout=10)
        except urllib.error.HTTPError as e:resp=e
        raw=resp.read().decode();assert resp.code==status,(path,resp.code,status,raw)
        return json.loads(raw) if raw and path!='/' else raw
    try:
        a,b,c=client(),client(),client()
        for _ in range(50):
            try:req(a,'/health');break
            except OSError:time.sleep(.1)
        assert 'entryForm001' in req(a,'/');req(a,'/api/session',status=401);req(a,'/ready')
        req(a,'/api/session',origin='https://evil.example',status=403)
        req(a,'/api/login',{'username':'alpha','password':'test-password-123'},origin=None,status=403)
        req(a,'/api/session',method='OPTIONS',status=204,extra={'Access-Control-Request-Method':'GET'})
        ids=[]
        for obj,u in [(a,'alpha'),(b,'bravo'),(c,'charlie')]:
            req(obj,'/api/login',{'username':u,'password':'test-password-123'});time.sleep(.8)
            ids.append(req(obj,'/api/session')['user']['id'])
        aid,bid,cid=ids
        assert req(a,'/api/session')['assistantEnabled'] and not req(b,'/api/session')['assistantEnabled']
        entries={'human-sargulis-v1':'ALPHA_PRIVATE','sargulis-sidebar-widths':'{}'}
        req(a,'/api/snapshot',{'revision':0,'entries':entries},uid=aid)
        assert req(a,'/api/session')['snapshot']=={'revision':1,'entries':entries}
        assert req(b,'/api/session')['snapshot']=={'revision':0,'entries':{}}
        req(b,'/api/snapshot',{'revision':0,'entries':entries},uid=aid,status=409)
        req(a,'/api/snapshot',{'revision':0,'entries':{}},uid=aid,status=409)
        req(a,'/api/snapshot',{'revision':1,'entries':{'bad':'x'}},uid=aid,status=400)
        req(a,'/api/snapshot',{'revision':1,'entries':{}},uid=aid,origin=None,status=403)
        req(a,'/api/memories',{'content':'ALPHA_PRIVATE_MEMORY'},uid=aid);mid=req(a,'/api/memories')[0]['id'];assert req(b,'/api/memories')==[]
        req(b,'/api/memories/delete',{'id':mid},uid=bid);assert len(req(a,'/api/memories'))==1
        sid=req(a,'/api/spaces',{'name':'Joint project'},uid=aid)['id'];req(b,f'/api/spaces/{sid}',status=403)
        req(a,'/api/spaces/member',{'id':sid,'username':'bravo'},uid=aid);req(b,'/api/spaces/member',{'id':sid,'username':'charlie'},uid=bid,status=403)
        req(b,'/api/spaces/note',{'id':sid,'content':'SHARED_NOTE'},uid=bid);assert 'SHARED_NOTE' in str(req(a,f'/api/spaces/{sid}'));req(c,f'/api/spaces/{sid}',status=403)
        payload={'messages':[{'role':'user','content':'Hello'}]}
        req(b,'/api/chat',payload,uid=bid,status=403)
        req(a,'/api/chat',payload,uid=bid,status=409)
        assert req(a,'/api/chat',payload,uid=aid)=={'content':'Mock: Hello'}
        assert len(calls)==1 and calls[0]['messages']==payload['messages']
        time.sleep(1.3);req(a,'/api/chat',payload,uid=aid,status=429)
        req(a,'/api/logout',{},uid=aid);req(a,'/api/session',status=401)
        print('PASS: login, sessions, origin checks, snapshot persistence, stale revisions, cross-account isolation, workspace membership, Hermes owner isolation, mock chat, daily quota, logout')
    finally:
        server.terminate();server.wait(timeout=5);mock.shutdown();print(server.stdout.read().decode().strip())
