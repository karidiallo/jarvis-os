"""Local integration test; uses a temporary DB and mock model, no paid requests."""
import os,subprocess,tempfile,time,json,urllib.request,urllib.error,http.cookiejar,pathlib,socket
ROOT=pathlib.Path(__file__).resolve().parent
with tempfile.TemporaryDirectory() as tmp:
    sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
    env=dict(os.environ,JARVIS_DB=tmp+'/test.sqlite',PORT=str(port),OPENAI_API_KEY='mock',OPENAI_MODEL='mock')
    for user in ['alpha','bravo','charlie']:
        subprocess.run(['node',str(ROOT/'create-user.mjs'),user,user],input='test-password-123\n',text=True,env=env,check=True,capture_output=True)
    mock=pathlib.Path(tmp)/'mock.mjs';mock.write_text('globalThis.fetch=async (url,options)=>{const body=JSON.parse(options.body);return {ok:true,json:async()=>({output:[{content:[{type:"output_text",text:JSON.stringify({summary:body.input,actions:[]})}]}]})}};')
    server=subprocess.Popen(['node','--import',str(mock),str(ROOT/'server.mjs')],env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    base=f'http://127.0.0.1:{port}'
    def client():return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def req(c,path,data=None,status=200,origin=True):
        h={'Content-Type':'application/json'}
        if origin:h['Origin']=base
        r=urllib.request.Request(base+path,data=None if data is None else json.dumps(data).encode(),headers=h)
        try:resp=c.open(r,timeout=5)
        except urllib.error.HTTPError as e:resp=e
        assert resp.code==status,(path,resp.code,status,resp.read())
        raw=resp.read().decode();return json.loads(raw) if path!='/' else raw
    try:
        a,b,c=client(),client(),client()
        for _ in range(50):
            try:req(a,'/');break
            except OSError:time.sleep(.1)
        assert 'Sign in' in req(a,'/');req(a,'/api/memories',status=401)
        for obj,u in [(a,'alpha'),(b,'bravo'),(c,'charlie')]:
            req(obj,'/api/login',{'username':u,'password':'test-password-123'});time.sleep(.8)
        req(a,'/api/storage',{'key':'jarvis-v04','value':json.dumps({'tasks':[{'title':'ALPHA_PRIVATE_TASK'}]})});assert 'ALPHA_PRIVATE_TASK' in req(a,'/');assert 'ALPHA_PRIVATE_TASK' not in req(b,'/')
        req(a,'/api/memories',{'content':'ALPHA_PRIVATE_MEMORY'});mid=req(a,'/api/memories')[0]['id'];assert req(b,'/api/memories')==[]
        req(b,'/api/memories/delete',{'id':mid});assert len(req(a,'/api/memories'))==1
        req(b,'/api/memories',{'content':'BRAVO_PRIVATE_MEMORY'});assert 'BRAVO_PRIVATE_MEMORY' not in str(req(a,'/api/memories'))
        sid=req(a,'/api/spaces',{'name':'Joint project'})['id'];req(b,f'/api/spaces/{sid}',status=403);req(a,'/api/spaces/member',{'id':sid,'username':'bravo'});req(b,'/api/spaces/member',{'id':sid,'username':'charlie'},status=403)
        req(b,'/api/spaces/note',{'id':sid,'content':'SHARED_NOTE'});assert 'SHARED_NOTE' in str(req(a,f'/api/spaces/{sid}'));req(c,f'/api/spaces/{sid}',status=403)
        def ask(obj,**extra):return json.loads(req(obj,'/api/agent',{'transcript':'What do you know?','date':'2026-12-06',**extra})['summary'])['context']
        ctx=ask(a);assert 'ALPHA_PRIVATE_MEMORY' in str(ctx) and 'ALPHA_PRIVATE_TASK' in str(ctx) and 'BRAVO_PRIVATE_MEMORY' not in str(ctx);ctx=ask(b);assert 'BRAVO_PRIVATE_MEMORY' in str(ctx) and 'ALPHA_PRIVATE' not in str(ctx)
        time.sleep(1.3);ctx=ask(a,spaceId=sid);assert 'SHARED_NOTE' in str(ctx) and 'PRIVATE' not in str(ctx);req(c,'/api/agent',{'transcript':'x','date':'2026-12-06','spaceId':sid},status=403)
        req(a,'/api/storage',{'key':'jarvis-v04','value':'{}'},status=403,origin=False);req(a,'/api/logout',{});req(a,'/api/memories',status=401)
        print('PASS: authenticated sessions, account state isolation, private memory, cross-account deletion blocked, workspace membership, owner permissions, model context isolation (mock), origin checks, logout.')
    finally:server.terminate();server.wait(timeout=5)
