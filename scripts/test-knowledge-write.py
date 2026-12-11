#!/usr/bin/env python3
"""Pure host-bridge tests. No real Drive, credentials, or remote writes."""
from contextlib import nullcontext
import importlib.util, tempfile, unittest, sqlite3, json, os, sys, socket, socketserver, threading
from pathlib import Path
ROOT=Path(__file__).resolve().parent

def load(name,file):
    s=importlib.util.spec_from_file_location(name,ROOT/file);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
b=load('bridge','knowledge-write-bridge.py');t=load('timeline','knowledge-timeline.py')
P='10-Inbox/RC13-Test.md'
class FakeDrive:
    def __init__(self):self.files={};self.writes=0;self.unknown=False;self.sync_ok=True;self.parent='parent-123'
    def exclusive(self):return nullcontext()
    def read(self,path):
        d=self.files.get(path);return (d[0],d[1],self.parent) if d else (None,None,self.parent)
    def write(self,path,data,create):
        self.writes+=1;self.files[path]=(data,self.files.get(path,(None,'file-123'))[1]);
        if self.unknown:raise RuntimeError('simulated disconnect after write')
    def sync(self,path,expected):return self.sync_ok and b.digest(self.files[path][0])==expected
class Test(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.db=Path(self.tmp.name)/'history.sqlite';self.now=1000;self.drive=FakeDrive();self.e=b.Engine(self.db,self.drive,lambda:self.now)
    def tearDown(self):self.e.db.close();self.tmp.cleanup()
    def propose(self,op,**kw):return self.e.propose({'path':P,'operation':op,**kw})
    def approve(self,p):return self.e.decide({'id':p['id'],'afterHash':p['afterHash']},True)
    def fail(self,code,fn,*args):
        with self.assertRaises(b.Failure) as r:fn(*args)
        self.assertEqual(r.exception.status,code)
    def test_create_review_approval_replay(self):
        p=self.propose('create',content='# New');self.assertEqual(self.drive.writes,0);self.assertEqual(p['before'],'');self.assertEqual(p['after'],'# New')
        self.fail(409,self.e.decide,{'id':p['id'],'afterHash':'fake'},True)
        r=self.approve(p);self.assertEqual(r['state'],'applied');self.assertTrue(r['synced']);self.assertEqual(self.drive.files[P][0],b'# New')
        self.fail(409,self.approve,p);self.assertEqual(self.drive.writes,1)
    def test_reject_expiry(self):
        p=self.propose('create',content='Reject');self.assertEqual(self.e.decide({'id':p['id']},False)['state'],'rejected');self.fail(409,self.approve,p)
        p=self.propose('create',content='Expire');self.now+=601;self.fail(409,self.approve,p);self.assertEqual(self.e.row(p['id'])['state'],'expired');self.assertEqual(self.drive.writes,0)
    def test_conflict_file_identity_parent(self):
        self.drive.files[P]=(b'ALPHA','id-1');p=self.propose('replace',oldText='ALPHA',content='OMEGA');self.drive.files[P]=(b'NEW','id-1');self.fail(409,self.approve,p);self.assertEqual(self.e.row(p['id'])['state'],'conflict')
        p=self.propose('replace',oldText='NEW',content='OMEGA');self.drive.files[P]=(b'NEW','id-2');self.fail(409,self.approve,p)
        p=self.propose('replace',oldText='NEW',content='OMEGA');self.drive.parent='other';self.fail(409,self.approve,p);self.assertEqual(self.drive.writes,0)
    def test_rollback_and_persistence(self):
        self.drive.files[P]=(b'ALPHA','id-1');p=self.propose('replace',oldText='ALPHA',content='OMEGA');self.approve(p)
        self.e.db.close();self.e=b.Engine(self.db,self.drive,lambda:self.now);self.assertEqual(self.e.row(p['id'])['before'],b'ALPHA');r=self.propose('rollback',versionId=p['id']);self.assertEqual(r['after'],'ALPHA');self.approve(r);self.assertEqual(self.drive.files[P][0],b'ALPHA');self.fail(409,self.e.propose,{'path':P,'operation':'rollback','versionId':p['id']})
    def test_uncertain_write_and_crash(self):
        p=self.propose('create',content='New');self.drive.unknown=True;self.fail(502,self.approve,p);self.assertEqual(self.e.row(p['id'])['state'],'unknown');self.fail(409,self.approve,p)
        self.drive.unknown=False;p=self.propose('append',content='After');self.e.db.execute("UPDATE operations SET state='applying' WHERE id=?",(p['id'],));self.e.db.commit();self.e.db.close();self.e=b.Engine(self.db,self.drive,lambda:self.now);self.assertEqual(self.e.row(p['id'])['state'],'unknown');self.fail(409,self.approve,p)
    def test_sync_pending_and_path_limits(self):
        self.drive.sync_ok=False;p=self.propose('create',content='A');self.assertFalse(self.approve(p)['synced']);
        for path in ['../evil.md','/10-Inbox/evil.md','10-Inbox/../evil.md','10-Inbox/.hidden.md','10-Inbox/a:evil.md','10-Inbox/a\\b.md','10-Inbox/a.exe','Other/a.md','10-Inbox/-flag.md']:
            self.fail(400,b.safe_path,path)
        self.fail(400,self.e.propose,{'path':P,'operation':'delete','content':'x'});self.fail(400,self.e.propose,{'path':'10-Inbox/big.md','operation':'create','content':'x'*120001})
        self.drive.files[P]=(b'aaa','id-1');self.fail(409,self.e.propose,{'path':P,'operation':'replace','oldText':'aa','content':'x'})
    def test_real_unix_http_handler(self):
        path=str(Path(self.tmp.name)/'bridge.sock');response=[]
        with socketserver.UnixStreamServer(path,b.Handler) as server:
            server.engine=self.e;server.timeout=5
            def client():
                raw=json.dumps({'path':P,'operation':'create','content':'Socket'}).encode()
                with socket.socket(socket.AF_UNIX,socket.SOCK_STREAM) as conn:
                    conn.settimeout(5);conn.connect(path);conn.sendall(b'POST /preview HTTP/1.1\r\nHost: local\r\nContent-Type: application/json\r\nContent-Length: '+str(len(raw)).encode()+b'\r\n\r\n'+raw)
                    chunks=[]
                    while True:
                        chunk=conn.recv(65536)
                        if not chunk:break
                        chunks.append(chunk)
                    response.append(b''.join(chunks))
            thread=threading.Thread(target=client);thread.start();server.handle_request();thread.join(6)
        self.assertEqual(len(response),1);self.assertIn(b'200 OK',response[0]);self.assertEqual(json.loads(response[0].split(b'\r\n\r\n',1)[1])['state'],'pending');self.assertEqual(self.drive.writes,0)
    def test_timeline_survives_unchanged_sync(self):
        base=Path(self.tmp.name);a=base/'a';z=base/'z';a.mkdir();z.mkdir();(a/'x.md').write_text('ALPHA');t.build(base/'absent',a,1000);(z/'x.md').write_text('OMEGA');t.build(a,z,2000)
        m=json.loads((z/'.timeline.json').read_text())['documents']['x.md'];self.assertEqual(m['lastObservedChangeAt'],2000);self.assertEqual(m['firstObservedAt'],1000);self.assertEqual(m['previousHash'],b.digest(b'ALPHA'))
        (a/'x.md').write_text('OMEGA');t.build(z,a,3000);m=json.loads((a/'.timeline.json').read_text())['documents']['x.md'];self.assertEqual(m['lastObservedChangeAt'],2000);self.assertEqual(m['previousHash'],b.digest(b'ALPHA'))
if __name__=='__main__':unittest.main(verbosity=2)
