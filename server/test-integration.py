"""Local SQLite + mocked Hermes HTTP tests. No real credentials or paid calls."""
import socketserver
import os, subprocess, tempfile, time, json, urllib.request, urllib.error, http.cookiejar, pathlib, socket, threading, base64, datetime
from zoneinfo import ZoneInfo
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
ROOT=pathlib.Path(__file__).resolve().parent
calls=[]
bridge_calls=[]
class Bridge(BaseHTTPRequestHandler):
    def do_POST(self):
        payload=json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        bridge_calls.append((self.path,payload))
        out={"items":[]} if self.path=="/history" else {"id":"a"*32,"state":"pending","afterHash":"test"}
        raw=json.dumps(out).encode();self.send_response(200);self.send_header("Content-Type","application/json");self.send_header("Content-Length",str(len(raw)));self.end_headers();self.wfile.write(raw)
    def log_message(self,*args):pass
cancelled=threading.Event()
class Hermes(BaseHTTPRequestHandler):
    def do_GET(self):
        assert self.headers['Authorization']=='Bearer test-only'
        if self.path!='/v1/toolsets':
            self.send_error(503);return
        raw=b'{"data":[{"enabled":true,"name":"hidden-test"}]}'
        self.send_response(200);self.send_header("Content-Length",str(len(raw)));self.end_headers();self.wfile.write(raw)
    def do_POST(self):
        data=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        assert self.path=='/v1/chat/completions' and self.headers['Authorization']=='Bearer test-only'
        calls.append(data)
        if data.get('stream'):
            if data['messages'][-1]['content']=='Provider limited':
                self.send_response(429);self.end_headers();return
            self.send_response(200);self.send_header('Content-Type','text/event-stream');self.end_headers()
            try:
                if data['messages'][-1]['content']=='Cancel test':
                    for i in range(200):
                        self.wfile.write(b'data: {"choices":[{"delta":{"content":"chunk"}}]}\n\n');self.wfile.flush();time.sleep(.03)
                    return
                for part in ['Mock: ',data['messages'][-1]['content']]:
                    event=('data: '+json.dumps({'choices':[{'delta':{'content':part}}]})+'\n\n').encode()
                    self.wfile.write(event[:8]);self.wfile.flush();time.sleep(.02);self.wfile.write(event[8:]);self.wfile.flush();time.sleep(.1)
                self.wfile.write(b'data: {"usage":{"prompt_tokens":5,"completion_tokens":2},"choices":[]}\n\ndata: [DONE]\n\n');self.wfile.flush()
            except (BrokenPipeError,ConnectionResetError):
                if data['messages'][-1]['content']=='Cancel test':cancelled.set()
            return
        result=json.dumps({'choices':[{'message':{'content':'Mock: '+data['messages'][-1]['content']}}],'usage':{'prompt_tokens':5,'completion_tokens':2}}).encode()
        self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(result)));self.end_headers();self.wfile.write(result)
    def log_message(self,*args):pass
with tempfile.TemporaryDirectory() as tmp:
    sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
    mock=ThreadingHTTPServer(('127.0.0.1',0),Hermes);threading.Thread(target=mock.serve_forever,daemon=True).start()
    bridge=socketserver.UnixStreamServer(tmp+'/bridge.sock',Bridge);threading.Thread(target=bridge.serve_forever,daemon=True).start()
    env={k:v for k,v in os.environ.items() if k not in ['DATABASE_URL','DATABASE_CA_CERT','PUBLIC_ORIGIN','FRONTEND_ORIGIN','HERMES_API_KEY','JARVIS_CONTEXT_OWNER','JARVIS_CONTEXT_PROFILE_B64','JARVIS_CONTEXT_TIMEZONE','JARVIS_KNOWLEDGE_MIRROR_OWNER','JARVIS_KNOWLEDGE_MIRROR_DIR','JARVIS_KNOWLEDGE_MIRROR_PIN_CORE','JARVIS_KNOWLEDGE_WRITE_SOCKET']}
    env.update(JARVIS_DB=tmp+'/test.sqlite',PORT=str(port),HERMES_ENABLED='true',HERMES_OWNER_USERNAME='alpha',HERMES_API_URL=f'http://127.0.0.1:{mock.server_port}',HERMES_API_KEY='test-only',JARVIS_AI_DAILY_LIMIT='4')
    mirror=pathlib.Path(tmp)/'mirror';(mirror/'Research').mkdir(parents=True);(mirror/'Research'/'Orion.md').write_text('ORION_MIRROR_REFERENCE telescope documentation');(mirror/'Research'/'escape.md').symlink_to('/etc/passwd')
    env.update(JARVIS_CONTEXT_OWNER='alpha',JARVIS_CONTEXT_PROFILE_B64=base64.b64encode(json.dumps({'profile':'ALPHA_CURATED_PROFILE','projects':'ALPHA_CURATED_PROJECT','timezone':'Europe/Warsaw'}).encode()).decode(),JARVIS_KNOWLEDGE_MIRROR_OWNER='alpha',JARVIS_KNOWLEDGE_MIRROR_DIR=str(mirror))
    env['JARVIS_KNOWLEDGE_WRITE_SOCKET']=tmp+'/bridge.sock'
    for user in ['alpha','bravo','charlie']:
        subprocess.run(['node',str(ROOT/'create-user.mjs'),user,user],input='test-password-123\n',text=True,env=env,check=True,capture_output=True)
    server=subprocess.Popen(['node',str(ROOT/'server.mjs')],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    base=f'http://127.0.0.1:{port}'
    def client():return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    account_ids={}
    def req(c,path,data=None,status=200,origin=base,uid=None,method=None,extra=None):
        h={'Content-Type':'application/json'}
        if origin is not None:h['Origin']=origin
        if uid:h['X-Jarvis-Account']=uid
        elif (path.startswith('/api/spaces') or path.startswith('/api/knowledge') or path=='/api/memories') and data is None and c in account_ids:h['X-Jarvis-Account']=account_ids[c]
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
            ids.append(req(obj,'/api/session')['user']['id']);account_ids[obj]=ids[-1]
        aid,bid,cid=ids
        req(b,'/api/owner/catalog',{},uid=bid,status=403)
        catalog=req(a,'/api/owner/catalog',{},uid=aid)
        assert catalog['items'][0]['enabled']==1 and catalog['items'][1]['state']=='Unavailable'
        assert 'hidden-test' not in str(catalog)
        assert req(a,'/api/session')['assistantEnabled'] and not req(b,'/api/session')['assistantEnabled']
        assert req(a,'/api/session')['knowledgeWriteEnabled'] and not req(b,'/api/session')['knowledgeWriteEnabled']
        action={'path':'10-Inbox/Test.md','operation':'create','content':'TEST'}
        req(b,'/api/knowledge-actions/preview',action,uid=bid,status=403)
        req(a,'/api/knowledge-actions/preview',action,uid=bid,status=409)
        req(a,'/api/knowledge-actions/preview',action,uid=aid,origin=None,status=403)
        req(b,'/api/knowledge-actions/history',{},uid=bid,status=403)
        req(b,'/api/knowledge-actions/approve',{'id':'a'*32,'afterHash':'test'},uid=bid,status=403)
        assert bridge_calls==[],bridge_calls
        assert req(a,'/api/knowledge-actions/preview',action,uid=aid)['state']=='pending'
        assert bridge_calls==[('/preview',action)]
        print('PASS: owner-only knowledge action API, account binding, origin checks, Unix socket transport')
        today=datetime.datetime.now(ZoneInfo('Europe/Warsaw')).date().isoformat()
        live={'tasks':[{'id':'one','title':'ALPHA_OPEN_TASK','ws':'Personal','status':'todo','due':today},{'id':'done','title':'ALPHA_DONE_TASK','ws':'Personal','status':'done'},{'id':'repeat','title':'ALPHA_DAILY','ws':'Personal','status':'todo','repeat5':'everyday','repeatDone5':{today:True}},{'id':'company','title':'ALPHA_EXCLUDED_BUSINESS_TASK','ws':'Other private company','status':'todo'}], 'events':[{'title':'ALPHA_EVENT','date':today,'time':'09:00','ws':'Personal'}], 'life':{'Goals':[{'title':'ALPHA_GOAL','progress':50,'steps4':[{'title':'ALPHA_STEP','done':True}]}]},'dailyOS4':{'plans':{today:['one']},'habits':[{'title':'ALPHA_HABIT','days':{today:True}}],'home':[{'title':'ALPHA_HOME','days':{}}]},'companyRecords116':{'Private company':{'Projects':[{'title':'ALPHA_PRIVATE_PROJECT','status':'active'}]}},'unrelated':'ALPHA_PRIVATE'}
        live.setdefault('life',{})['Brands']=[{'id':'brand1','title':'Private company'}]
        entries={'human-sargulis-v1':json.dumps({'schema':1,'revision':1,'state':live}),'sargulis-sidebar-widths':'{}'}
        req(a,'/api/snapshot',{'revision':0,'entries':entries},uid=aid)
        assert req(a,'/api/session')['snapshot']=={'revision':1,'entries':entries}
        assert req(b,'/api/session')['snapshot']=={'revision':0,'entries':{}}
        req(b,'/api/snapshot',{'revision':0,'entries':entries},uid=aid,status=409)
        req(a,'/api/snapshot',{'revision':0,'entries':{}},uid=aid,status=409)
        req(a,'/api/snapshot',{'revision':1,'entries':{'bad':'x'}},uid=aid,status=400)
        req(a,'/api/snapshot',{'revision':1,'entries':{}},uid=aid,origin=None,status=403)
        req(a,'/api/memories',{'content':'ALPHA_PRIVATE_MEMORY'},uid=aid);mid=req(a,'/api/memories')[0]['id'];assert req(b,'/api/memories')==[]
        req(b,'/api/memories/delete',{'id':mid},uid=bid);assert len(req(a,'/api/memories'))==1
        req(a,'/api/memories/update',{'id':mid,'content':'ALPHA_UPDATED_MEMORY'},uid=aid)
        req(b,'/api/memories/update',{'id':mid,'content':'HACK'},uid=bid,status=404)
        assert req(a,'/api/memories')[0]['content']=='ALPHA_UPDATED_MEMORY'
        assert req(a,'/api/knowledge')['mirror']['available']
        assert req(b,'/api/knowledge')['items']==[] and not req(b,'/api/knowledge')['mirror']['enabled']
        assert len(req(a,'/api/knowledge')['items'])==1
        req(a,'/api/knowledge/import',{'revision':0,'documents':[{'path':'../escape.md','content':'x'}]},uid=aid,status=400)
        docs=[{'path':'00-Core/Identity.md','content':'ALPHA_PINNED_IDENTITY'},{'path':'Projects/Orion.md','content':'# Orion telescope\nALPHA_ORION_DETAIL for the Orion project.'},{'path':'Private/Unrelated.md','content':'ALPHA_UNRELATED_SECRET'}]
        v=req(a,'/api/knowledge/import',{'revision':0,'documents':docs,'pinCore':True},uid=aid);assert v['revision']==1 and sum(x['pinned'] for x in v['items'])==1
        core=v['items'][0]['id'];orion=v['items'][1]['id']
        assert req(a,'/api/knowledge/'+core)['content']=='ALPHA_PINNED_IDENTITY'
        req(b,'/api/knowledge/'+core,status=404)
        req(b,'/api/knowledge/'+core,uid=aid,status=409)
        req(b,'/api/knowledge/update',{'revision':0,'id':core,'content':'HACK','pinned':True},uid=bid,status=404)
        req(a,'/api/knowledge/import',{'revision':1,'documents':docs},uid=aid,status=409)
        req(a,'/api/knowledge/import',{'revision':0,'documents':docs,'replace':True},uid=aid,status=409)
        req(a,'/api/knowledge/update',{'revision':1,'id':core,'content':'x'*8001,'pinned':True},uid=aid,status=413)
        v=req(a,'/api/knowledge/update',{'revision':1,'id':core,'content':'ALPHA_PINNED_IDENTITY_UPDATED','pinned':True},uid=aid);assert v['revision']==2
        v=req(a,'/api/knowledge/import',{'revision':2,'documents':[{'path':'Projects/Orion.md','content':'# Orion telescope\nALPHA_ORION_DETAIL_UPDATED'}],'replace':True},uid=aid);assert v['revision']==3
        v=req(b,'/api/knowledge/import',{'revision':0,'documents':[{'path':'00-Core/Identity.md','content':'BRAVO_PRIVATE_DOC','pinned':True}]},uid=bid);assert v['revision']==1
        assert req(b,'/api/knowledge/'+core)['content']=='BRAVO_PRIVATE_DOC' and req(a,'/api/knowledge/'+core)['content']=='ALPHA_PINNED_IDENTITY_UPDATED'
        tmpdoc=req(a,'/api/knowledge/import',{'revision':3,'documents':[{'path':'Temp.md','content':'to remove'}]},uid=aid);tid=next(d['id'] for d in tmpdoc['items'] if d['path']=='Temp.md')
        req(a,'/api/knowledge/delete',{'revision':4,'id':tid},uid=aid);req(a,'/api/knowledge/'+tid,status=404)
        assert not any(d['path'].endswith('escape.md') for d in req(a,'/api/knowledge')['items'])
        print('PASS: vault CRUD, pinned budget, optimistic revisions, mirror, symlink rejection and cross-account isolation')
        # Four server-enforced roles, private snapshot isolation, and per-space records.
        sid=req(a,'/api/spaces',{'name':'Joint project'},uid=aid)['id'];other=req(c,'/api/spaces',{'name':'Unrelated company'},uid=cid)['id']
        req(b,f'/api/spaces/{sid}',status=403);assert req(b,'/api/spaces')==[]
        req(b,'/api/bridge',{'space':sid,'question':'Show CRM'},uid=bid,status=403)
        req(a,'/api/bridge',{'space':sid,'question':'Show CRM'},uid=bid,status=409)
        assert req(a,'/api/bridge',{'space':sid,'question':'Show CRM'},uid=aid)['id']=='sales'
        brandpath='/api/spaces/brand'
        readbrand={'action':'read','id':sid}
        brand=req(a,brandpath,readbrand,uid=aid)
        assert brand['options']==[{'id':'brand1','title':'Private company'}]
        link={'id':sid,'action':'set','brand':'brand1','revision':brand['revision'],'previous':''}
        req(a,brandpath,{**link,'brand':'unknown'},uid=aid,status=400)
        req(a,brandpath,{**link,'id':other},uid=aid,status=403)
        assert req(a,brandpath,link,uid=aid)['linked']=='brand1'
        req(a,brandpath,link,uid=aid,status=409)
        assert req(a,brandpath,readbrand,uid=aid)['linked']=='brand1'
        discovery='/api/spaces/discover'
        lookup={'id':sid,'prefix':'bra'}
        assert req(a,discovery,lookup,uid=aid)=={'usernames':[]}
        req(a,discovery,lookup,uid=aid,status=429)
        req(b,'/api/directory',{'action':'set','discoverable':True},uid=aid,status=409)
        assert req(b,'/api/directory',{'action':'read'},uid=bid)=={'discoverable':False}
        req(b,'/api/directory',{'action':'set','discoverable':True},uid=bid)
        req(c,discovery,lookup,uid=cid,status=403)
        time.sleep(.55)
        assert req(a,discovery,lookup,uid=aid)=={'usernames':['bravo']}
        req(b,'/api/directory',{'action':'set','discoverable':False},uid=bid)
        time.sleep(.55)
        assert req(a,discovery,lookup,uid=aid)=={'usernames':[]}
        req(a,'/api/spaces/member',{'id':sid,'username':'bravo','role':'viewer'},uid=aid)
        req(b,discovery,lookup,uid=bid,status=403)
        req(b,brandpath,readbrand,uid=bid,status=403)
        assert 'brand1' not in json.dumps(req(b,f'/api/spaces/{sid}'))
        assert req(b,f'/api/spaces/{sid}')['space']['role']=='viewer'
        def revenue(client,user,action,http_status=200,**fields):
            return req(client,'/api/spaces/revenue',dict(id=sid,action=action,**fields),uid=user,status=http_status)
        revenue(b,bid,'sprint',403)
        revenue(b,bid,'mission',403)
        revenue(c,cid,'sprint',403)
        revenue(a,aid,'profile',version=0,offer='Landing page tune-up',price='75',currency='USD')
        revenue(a,aid,'profile',409,version=0)
        req(b,f'/api/spaces/{sid}',uid=aid,status=409)
        req(b,'/api/spaces/rename',{'id':sid,'name':'Denied'},uid=bid,status=403)
        req(b,'/api/spaces/member',{'id':sid,'username':'charlie','role':'editor'},uid=bid,status=403)
        req(b,'/api/spaces/note',{'id':sid,'content':'BAD'},uid=bid,status=403)
        def save(c,uid,sid,kind,data,**extra):return req(c,'/api/spaces/record',{'id':sid,'kind':kind,'data':data,**extra},uid=uid)
        project=save(a,aid,sid,'project',{'title':'Launch','status':'active'})
        pid=project['id'];assert project['version']==1
        req(b,'/api/spaces/record',{'id':sid,'kind':'task','data':{'title':'Viewer write','status':'todo'}},uid=bid,status=403)
        req(b,'/api/spaces/record/delete',{'id':sid,'recordId':pid,'version':1},uid=bid,status=403)
        req(a,'/api/spaces/member',{'id':sid,'username':'bravo','role':'editor'},uid=aid)
        req(b,'/api/spaces/member',{'id':sid,'username':'charlie','role':'viewer'},uid=bid,status=403)
        revenue(b,bid,'profile',403,version=1)
        batch=revenue(b,bid,'sprint')
        assert len(batch['created'])==2 and len({r['run'] for r in batch['created']})==1
        assert revenue(b,bid,'sprint')['skipped']==2
        revenue(b,bid,'capture',400,url='file:///etc/hosts',title='bad')
        state=req(a,f'/api/spaces/{sid}')['revenue']
        assert not req(c,f'/api/spaces/{other}')['revenue']['leads']
        lead=state['leads'][0]
        assert 'USD 75' in lead['draft'] and lead['observation'] in lead['draft']
        key=dict(recordId=lead['id'],version=1)
        revenue(a,aid,'mission',503,**key)
        req(b,'/api/spaces/record/delete',dict(id=sid,**key),uid=bid,status=403)
        req(b,'/api/spaces/record',dict(id=sid,kind='document',data={'title':'overwrite'},**key),uid=bid,status=409)
        revenue(b,bid,'review',403,decision='Accepted',digest=lead['digest'],**key)
        revenue(a,aid,'review',409,decision='Accepted',digest='wrong',**key)
        revenue(a,aid,'review',decision='Accepted',digest=lead['digest'],**key)
        revenue(a,aid,'review',409,decision='Accepted',digest=lead['digest'],**key)
        revenue(b,bid,'update',recordId=lead['id'],version=2,stage='Qualified',draft='Edited',owner='bravo',eligibility='Unchecked')
        edited=next(r for r in req(b,f'/api/spaces/{sid}')['revenue']['leads'] if r['id']==lead['id'])
        assert edited['review'] is None and edited['version']==3 and len(edited['history'])==3
        print('PASS: revenue sprint, scoped evidence, role checks, review binding and replay')
        # RC30: real authenticated workspace CRUD, association and optimistic-lock checks.
        co=revenue(a,aid,'company',title='RC30 company',owner='alpha',status='active',version=0)
        ct=revenue(b,bid,'contact',title='RC30 contact',email='fixture@example.com',companyId=co['id'],owner='bravo',status='active',version=0)
        revenue(b,bid,'contact',400,title='Invalid email',email='not-an-email',owner='bravo',version=0)
        req(c,'/api/spaces/revenue',dict(id=other,action='contact',title='Cross workspace',companyId=co['id'],version=0),uid=cid,status=400)
        opportunity=revenue(b,bid,'manual',title='RC30 manual opportunity',companyId=co['id'],contactId=ct['id'],owner='bravo',amount='125.50',currency='USD',probability='60',closing='2026-12-30')
        rev30=req(a,f'/api/spaces/{sid}')['revenue']
        row30=next(r for r in rev30['leads'] if r['id']==opportunity['id'])
        assert row30['url']=='' and row30['draft']=='' and row30['amountMinor']==12550 and row30['probability']==60
        assert row30['companyId']==co['id'] and row30['contactId']==ct['id']
        assert any(r['id']==co['id'] for r in rev30['companies']) and any(r['id']==ct['id'] for r in rev30['contacts'])
        revenue(a,aid,'review',400,recordId=row30['id'],version=1,digest=row30['digest'],decision='Accepted')
        revenue(a,aid,'stage',recordId=row30['id'],version=1,stage='Qualified')
        revenue(a,aid,'stage',409,recordId=row30['id'],version=1,stage='Won')
        revenue(a,aid,'update',recordId=row30['id'],version=2,stage='Qualified',owner='alpha',eligibility='Unchecked',title='RC30 updated opportunity',draft='',details='Recorded',amount='200.00',probability='70')
        row30=next(r for r in req(b,f'/api/spaces/{sid}')['revenue']['leads'] if r['id']==opportunity['id'])
        assert row30['version']==3 and row30['amountMinor']==20000 and row30['contactId']==ct['id'] and row30['title']=='RC30 updated opportunity'
        revenue(a,aid,'company',recordId=co['id'],version=1,title='RC30 company',owner='alpha',status='archived')
        assert next(r for r in req(a,f'/api/spaces/{sid}')['revenue']['companies'] if r['id']==co['id'])['status']=='archived'
        assert revenue(b,bid,'sprint')['skipped']==2 # source-less opportunities cannot break catalog capture
        req(c,'/api/spaces/revenue',dict(id=sid,action='stage',recordId=row30['id'],version=3,stage='Won'),uid=cid,status=403)
        print('PASS: RC30 CRM persistence, links, version conflicts, roles, manual opportunity')
        task=save(b,bid,sid,'task',{'title':'Shared task','status':'todo','projectId':pid,'assignee':'bravo','due':'2026-12-10','priority':'high','startDate':'2026-12-09','estimate':'45'})
        doc=save(b,bid,sid,'document',{'title':'Plan','details':'SHARED_DOCUMENT','url':'https://example.com','projectId':pid})
        fin=save(a,aid,sid,'finance',{'title':'Invoice','direction':'income','currency':'PLN','amountMinor':12345,'date':'2026-12-09','projectId':pid})
        req(b,'/api/spaces/note',{'id':sid,'content':'SHARED_NOTE'},uid=bid)
        d=req(a,f'/api/spaces/{sid}');assert len(d['records'])==4 and 'SHARED_DOCUMENT' in str(d) and 'SHARED_NOTE' in str(d)
        assert 'ALPHA_PRIVATE' not in str(d)
        req(c,f'/api/spaces/{sid}',status=403)
        req(c,'/api/spaces/record',{'id':other,'kind':'task','data':{'title':'Cross-space project','status':'todo','projectId':pid}},uid=cid,status=400)
        req(c,'/api/spaces/record',{'id':other,'kind':'project','recordId':pid,'version':1,'data':{'title':'Hijack','status':'done'}},uid=cid,status=409)
        req(a,'/api/spaces/record/delete',{'id':sid,'recordId':pid,'version':1},uid=aid,status=409)
        changed=save(b,bid,sid,'task',{'title':'Shared task','status':'done','projectId':pid},recordId=task['id'],version=1);assert changed['version']==2
        task30=next(r for r in req(a,f'/api/spaces/{sid}')['records'] if r['id']==task['id'])
        assert task30['priority']=='high' and task30['estimate']==45 and task30['startDate']=='2026-12-09' and task30['status']=='done'
        req(b,'/api/spaces/record',{'id':sid,'kind':'task','data':{'title':'Invalid estimate','status':'todo','estimate':'-1'}},uid=bid,status=400)
        req(a,'/api/spaces/record',{'id':sid,'kind':'task','recordId':task['id'],'version':1,'data':{'title':'Stale','status':'todo'}},uid=aid,status=409)
        req(a,'/api/spaces/record',{'id':sid,'kind':'document','data':{'title':'XSS','url':'javascript:alert(1)'}},uid=aid,status=400)
        req(a,'/api/spaces/record',{'id':sid,'kind':'finance','data':{'title':'Bad amount','direction':'income','currency':'PLN','amountMinor':1.5,'date':'2026-12-09'}},uid=aid,status=400)
        req(a,'/api/spaces/member',{'id':sid,'username':'bravo','role':'admin'},uid=aid)
        req(b,'/api/spaces/member',{'id':sid,'username':'charlie','role':'admin'},uid=bid,status=403)
        req(b,'/api/spaces/rename',{'id':sid,'name':'Renamed company'},uid=bid);assert req(a,f'/api/spaces/{sid}')['space']['name']=='Renamed company'
        req(a,'/api/spaces/member',{'id':sid,'username':'bravo','role':'viewer','mode':'add'},uid=aid,status=409)
        req(b,'/api/spaces/member',{'id':sid,'username':'charlie','role':'viewer'},uid=bid)
        assert req(c,f'/api/spaces/{sid}')['space']['role']=='viewer'
        req(b,'/api/spaces/member/remove',{'id':sid,'username':'alpha'},uid=bid,status=403)
        req(b,'/api/spaces/member/remove',{'id':sid,'username':'charlie'},uid=bid)
        req(c,f'/api/spaces/{sid}',status=403);assert all(x['id']!=sid for x in req(c,'/api/spaces'))
        req(a,'/api/spaces/member',{'id':sid,'username':'bravo','role':'viewer'},uid=aid)
        req(b,'/api/spaces/record/delete',{'id':sid,'recordId':doc['id'],'version':1},uid=bid,status=403)
        req(a,'/api/spaces/member/remove',{'id':sid,'username':'bravo'},uid=aid);req(b,f'/api/spaces/{sid}',status=403)
        assert req(b,'/api/session')['snapshot']=={'revision':0,'entries':{}}
        assert req(a,'/api/session')['snapshot']['entries']==entries
        payload={'messages':[{'role':'user','content':'Hello'}]}
        req(b,'/api/chat',payload,uid=bid,status=403)
        req(a,'/api/chat',payload,uid=bid,status=409)
        assert req(a,'/api/chat',payload,uid=aid)=={'content':'Mock: Hello'}
        assert len(calls)==1 and calls[0]['messages'][1:]==payload['messages']
        assert calls[0]['messages'][0]['role']=='system'
        def context(call):return json.loads(call['messages'][0]['content'].rsplit('\n',1)[1])
        ctx=context(calls[0]);assert ctx['account']['username']=='alpha' and 'ALPHA_CURATED_PROFILE' in str(ctx['profile']) and 'ALPHA_PINNED_IDENTITY_UPDATED' in str(ctx['knowledge']['pinned'])
        assert 'ALPHA_UPDATED_MEMORY' in str(ctx['memory']) and not ctx['live'] and 'ALPHA_ORION_DETAIL' not in str(ctx) and 'BRAVO_PRIVATE_DOC' not in str(ctx)
        assert 'ALPHA_UNRELATED_SECRET' not in str(ctx)
        payload={'messages':[{'role':'user','content':'Plan today and projects for Renamed company and Orion'}]}
        time.sleep(1.3)
        req(b,'/api/chat/stream',payload,uid=bid,status=403)
        req(a,'/api/chat/stream',payload,uid=bid,status=409)
        req(a,'/api/chat/stream',payload,uid=aid,origin=None,status=403)
        req(a,'/api/chat/stream',{'messages':[{'role':'system','content':'not allowed'}]},uid=aid,status=400)
        time.sleep(1.3)
        stream_req=urllib.request.Request(base+'/api/chat/stream',data=json.dumps(payload).encode(),headers={'Origin':base,'Content-Type':'application/json','X-Jarvis-Account':aid})
        with a.open(stream_req,timeout=10) as response:
            assert response.headers['Content-Type'].startswith('text/event-stream')
            frames=[json.loads(line[6:]) for line in response.read().decode().splitlines() if line.startswith('data: ')]
        assert ''.join(f['text'] for f in frames if f['type']=='delta')=='Mock: Plan today and projects for Renamed company and Orion',frames
        assert frames[-1]=={'type':'done'},frames
        assert calls[-1]['stream'] is True
        ctx=context(calls[-1]);assert ctx['date']['today']==today
        assert ctx['live']['tasks']['open']['count']==1 and ctx['live']['tasks']['open']['items'][0]['plannedDates']==[today]
        assert ctx['live']['tasks']['daily'][0]['recurring']['items'][0]['done'] is True
        assert ctx['live']['tasks']['daily'][1]['recurring']['items'][0]['done'] is False
        assert ctx['live']['tasks']['daily'][0]['home']['items'][0]['done'] is False
        assert 'ALPHA_GOAL' in str(ctx['live']['goals']) and 'ALPHA_EVENT' in str(ctx['live']['calendar'])
        assert 'ALPHA_PRIVATE_PROJECT' in str(ctx['live']['privateProjects']) and 'Launch' in str(ctx['live']['sharedProjects'])
        assert 'ALPHA_ORION_DETAIL_UPDATED' in str(ctx['knowledge']['excerpts']) and 'ORION_MIRROR_REFERENCE' in str(ctx['knowledge']['excerpts'])
        for forbidden in ['ALPHA_EXCLUDED_BUSINESS_TASK','ALPHA_UNRELATED_SECRET','BRAVO_PRIVATE_DOC','SHARED_DOCUMENT','SHARED_NOTE','Unrelated company','ALPHA_DONE_TASK']:
            assert forbidden not in str(ctx),forbidden
        print('PASS: account profile, approved memory, relevant Markdown, real snapshot and authorized shared records injected in both chat transports')
        time.sleep(1.3)
        cancel_req=urllib.request.Request(base+'/api/chat/stream',data=json.dumps({'messages':[{'role':'user','content':'Cancel test'}]}).encode(),headers={'Origin':base,'Content-Type':'application/json','X-Jarvis-Account':aid})
        with a.open(cancel_req,timeout=10) as response:
            for line in response:
                if b'"type":"delta"' in line:break
            else:raise AssertionError('No delta before disconnect')
        assert cancelled.wait(5),'Upstream HTTP connection was not closed'
        time.sleep(1.3)
        limited_req=urllib.request.Request(base+'/api/chat/stream',data=json.dumps({'messages':[{'role':'user','content':'Provider limited'}]}).encode(),headers={'Origin':base,'Content-Type':'application/json','X-Jarvis-Account':aid})
        with a.open(limited_req,timeout=10) as response:
            assert 'AI provider limit reached' in response.read().decode()
        time.sleep(1.3);req(a,'/api/chat/stream',payload,uid=aid,status=429)
        print('PASS: client disconnect closes upstream HTTP connection, busy lock released, provider error mapped')
        for question,route in [("What's on my agenda today?",'agenda'),('Show my open tasks','tasks'),('What are your current capabilities?','capabilities')]:
            time.sleep(1.3)
            probe={'question':question,'trace':'a'*36,'messages':[{'role':'user','content':question}]}
            request=urllib.request.Request(base+'/api/chat/stream',data=json.dumps(probe).encode(),headers={'Origin':base,'Content-Type':'application/json','X-Jarvis-Account':aid})
            with a.open(request,timeout=10) as response:
                events=[json.loads(line[6:]) for line in response.read().decode().splitlines() if line.startswith('data: ')]
            assert events[0]['route']==route and events[0]['trace']=='a'*36
            assert events[-1]=={'type':'done'} and 'ALPHA_EXCLUDED_BUSINESS_TASK' not in str(events)
            if route=='tasks':assert 'ALPHA_OPEN_TASK' in str(events)
        print('PASS: authenticated SSE streaming, fragmented events, owner isolation, role validation and daily quota')
        req(a,'/api/logout',{},uid=aid);req(a,'/api/session',status=401)
        print('PASS: login, sessions, origin checks, snapshot persistence, stale revisions, cross-account isolation, workspace membership, Hermes owner isolation, mock chat, daily quota, logout')
    finally:
        server.terminate();server.wait(timeout=5);mock.shutdown();bridge.shutdown();bridge.server_close();print(server.stdout.read().decode().strip())
