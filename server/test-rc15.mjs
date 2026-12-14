import {spawn,execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';

const temp=mkdtempSync(join(tmpdir(),'jarvis-rc15-'));
const listen=async s=>{s.listen(0,'127.0.0.1');await once(s,'listening');return s.address().port};
const bodies=[];
const mock=createServer(async(req,res)=>{
 let raw='';for await(const chunk of req)raw+=chunk;
 const payload=JSON.parse(raw);
 if(!payload.stream&&payload.messages[0].content.startsWith('Interpret a personal scheduling')){
  const obj={period:'tomorrow',style:'deep',minutes:100,start:600,end:900,command:'ignored'};
  if(payload.messages[1].content==='bad')obj.end=2000;
  res.setHeader('content-type','application/json');res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(obj)}}]}));return;
 }
 bodies.push(JSON.parse(payload.messages[0].content.split('\n').at(-1)));
 res.writeHead(200,{'Content-Type':'text/event-stream'});
 res.end('data: {"choices":[{"delta":{"content":"OK"}}]}\n\ndata: [DONE]\n\n');
});
let server;
try{
 const portProbe=createServer(),port=await listen(portProbe);
 await new Promise(resolve=>portProbe.close(resolve));
 const origin='http://127.0.0.1:'+port;
 const env={PORT:String(port),JARVIS_DB:join(temp,'local.sqlite'),HERMES_ENABLED:'true',
  HERMES_OWNER_USERNAME:'alpha',HERMES_API_URL:'http://127.0.0.1:'+await listen(mock),HERMES_API_KEY:'synthetic'};
 if(process.platform==='win32')env.SystemRoot=process.env.SystemRoot;
 const password='test-password-only';
 for(const name of ['alpha','bravo'])execFileSync(process.execPath,['server/create-user.mjs',name,name],{env,input:password,stdio:['pipe','ignore','pipe']});
 server=spawn(process.execPath,['server/server.mjs'],{env,stdio:['ignore','pipe','inherit']});
 await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)});
 async function request(actor,path,body,status=200){
  const headers={Origin:origin,'Content-Type':'application/json'};
  if(actor.cookie)headers.Cookie=actor.cookie;
  if(actor.id)headers['X-Jarvis-Account']=actor.id;
  const r=await fetch(origin+'/api/'+path,{method:body?'POST':'GET',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
  assert.equal(r.status,status,path);
  if(path==='login')actor.cookie=r.headers.get('set-cookie').split(';')[0];
  return path==='chat/stream'&&r.ok?r.text():r.json();
 }
 async function login(username){
  const actor={};
  await request(actor,'login',{username,password});
  actor.id=(await request(actor,'session')).user.id;
  return actor;
 }
 const a=await login('alpha');await delay(850);
 const b=await login('bravo');
 await request({},'memories',undefined,401);
 await request({...b,id:a.id},'memories',undefined,409);
 const entries={'jarvis-memory-proposals-v1':JSON.stringify([{status:'pending',content:'UNAPPROVED_PRIVATE'}]),
  'jarvis-chat-projects-v1':JSON.stringify([{id:'p',name:'Orion'}]),
  'jarvis-assistant-history-v1':JSON.stringify([{id:'current',projectId:'p',messages:[]},
    {id:'old',projectId:'p',messages:[{role:'user',content:'Orion telescope launch'}]}])};
 await request(a,'snapshot',{revision:0,entries});
 assert(!JSON.stringify(await request(b,'session')).includes('UNAPPROVED_PRIVATE'));
 await request({...b,id:a.id},'snapshot',{revision:1,entries:{}},409);
 const fact={content:'Orion launch on Friday',projectId:'p',category:'decisions',importance:5};
 await request(a,'memories',fact);
 await request(a,'memories',fact,409);
 const [m]=await request(a,'memories');
 assert.equal(m.projectId,'p');
 assert.deepEqual(await request(b,'memories'),[]);
 await request(b,'memories/update',m,404);
 await request(b,'memories/delete',m);
 const payload={conversationId:'current',messages:[{role:'user',content:'Orion'}]};
 await request(b,'chat/stream',payload,403);
 const result=await request(a,'chat/stream',payload);
 assert.match(result,/"type":"delta"/);
 const frames=result.split(String.fromCharCode(10)).filter(line=>line.startsWith('data: ')).map(line=>JSON.parse(line.slice(6)));
 assert.deepEqual(frames.at(-1),{type:'done'});
 assert.equal(frames.at(-2).type,'sources');
 assert.match(result,/Memory #\d+ · decisions/);
 assert(!result.includes('Friday'));
 assert(!JSON.stringify(bodies[0]).includes('UNAPPROVED_PRIVATE'));
 assert.equal(bodies[0].memory.items[0].content,fact.content);
 assert.equal(bodies[0].priorConversations[0].summary[0],'Orion telescope launch');
 await request(a,'memories/update',{...m,content:'Orion update'});
 await request(a,'memories/delete',m,409);
 await request(a,'memories/delete',(await request(a,'memories'))[0]);
 assert.deepEqual(await request(a,'memories'),[]);
 await delay(1300);
 await request(a,'chat/stream',payload);
 assert.deepEqual(bodies[1].memory.items,[]);
 assert.deepEqual(await request(a,'memories'),[]);
 await delay(1300);
 assert.deepEqual(await request(a,'plan-intent',{question:'Fit in 100 minutes'}),{period:'tomorrow',style:'deep',minutes:100,start:600,end:900});
 await delay(1300);
 assert.deepEqual(await request(a,'plan-intent',{question:'bad'}),{period:'clarify'});
 console.log('PASS: local HTTP, two sessions, project memory, SSE receipt, isolation, simulated Hermes');
}finally{
 if(server&&server.exitCode===null){server.kill();await once(server,'exit')}
 mock.close();
 rmSync(temp,{recursive:true,force:true,maxRetries:3});
}
