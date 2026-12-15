import {personal,companyQuery,normalize} from './bridge.mjs';
import {workforce} from './workforce.mjs';
import {drain,wake} from './jobs.mjs';
import {catalog} from './catalog.mjs';
import {initiative} from './initiative.mjs';
import {voiceRequest} from './voice.mjs';
import {listMemories,saveMemory} from './memory.mjs';
import {writeConfig,writeAllowed,knowledgeAction} from './knowledge-actions.mjs';
import {knowledgeGET,knowledgePOST,documentsFor,mirrorConfig} from './vault.mjs';
import {buildContext,loadProfile,resolveMode} from './context.mjs';
import {streamChat} from './stream-chat.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {db,authenticate,newSession,sessionUser,hashToken,checkDB,claimAICall,recordAIUsage} from './db.mjs';
import {sharedGET,sharedPOST} from './workspaces.mjs';
const port=Number(process.env.PORT||3000), hosted=!!process.env.PUBLIC_ORIGIN;
const apiOrigin=process.env.PUBLIC_ORIGIN||`http://localhost:${port}`;
const uiOrigin=process.env.FRONTEND_ORIGIN||apiOrigin;
for(const origin of [apiOrigin,uiOrigin]){const u=new URL(origin);if(u.origin!==origin||(hosted&&u.protocol!=='https:'))throw Error('Invalid configured origin');}
if(hosted&&!process.env.DATABASE_URL)throw Error('DATABASE_URL required in hosted mode');
if(hosted&&new URL(apiOrigin).hostname===new URL(uiOrigin).hostname)throw Error('Expected separate API and frontend hosts');
const host=hosted?'0.0.0.0':'127.0.0.1', hosts=new Set([new URL(apiOrigin).host,...(hosted?[]:[`127.0.0.1:${port}`])]);
const origins=new Set([uiOrigin,...(hosted?[]:[`http://127.0.0.1:${port}`])]);
const key='jarvis-sargulis-production-v1';
const agentOwner=(process.env.HERMES_OWNER_USERNAME||'').trim().toLowerCase();
const hermesEnabled=process.env.HERMES_ENABLED==='true';
if(hermesEnabled&&(!agentOwner||!process.env.HERMES_API_URL||!process.env.HERMES_API_KEY))throw Error('Hermes requires an explicit owner, URL and server key');
const privateProfile=loadProfile(),knowledgeMirror=mirrorConfig(),contextTimezone=process.env.JARVIS_CONTEXT_TIMEZONE||'UTC';
const knowledgeWrite=writeConfig(process.env,knowledgeMirror);
new Intl.DateTimeFormat('en',{timeZone:contextTimezone});
const dailyLimit=Number(process.env.JARVIS_AI_DAILY_LIMIT||50);
if(!Number.isInteger(dailyLimit)||dailyLimit<1||dailyLimit>500)throw Error('Invalid daily limit');
await checkDB();
const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const busy=new Set(), rates=new Map();
const error=(status,message)=>Object.assign(new Error(message),{status});
function throttle(key,ms){const now=Date.now();if(now-(rates.get(key)||0)<ms)throw error(429,'Try again shortly');if(rates.size>=10000){for(const [k,v] of rates)if(now-v>600000)rates.delete(k);if(rates.size>=10000)throw error(429,'Too many requests');}rates.set(key,now);}
function reply(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
const cookieName=hosted?'__Host-jarvis_session':'jarvis_session';
const tokenOf=req=>req.headers.cookie?.match(new RegExp('(?:^|;\\s*)'+cookieName+'=([a-f0-9]{64})(?:;|$)'))?.[1];
const cookie=t=>`${cookieName}=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${t?604800:0}${hosted?'; Secure':''}`;
async function body(req){if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))throw error(415,'JSON required');let chunks=[],size=0;for await(const c of req){size+=c.length;if(size>2_500_000)throw error(413,'Payload too large');chunks.push(c)}let p;try{p=JSON.parse(Buffer.concat(chunks).toString())}catch{throw error(400,'Invalid JSON')}if(!p||typeof p!=='object'||Array.isArray(p))throw error(400,'Object required');return p;}
function text(v,n){if(typeof v!=='string'||!v.trim()||v.length>n)throw error(400,'Invalid text');return v.trim();}
async function snapshot(uid){const row=await db.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,key);return {raw:row?.value??null, data:row?JSON.parse(row.value):{revision:0,entries:{}}};}
function validateEntries(entries){if(!entries||typeof entries!=='object'||Array.isArray(entries)||Object.keys(entries).length>100)throw error(400,'Invalid workspace');for(const [k,v] of Object.entries(entries)){if(!/^(?:jarvis|human-sargulis|sargulis)[-\w.]{0,100}$/.test(k)||typeof v!=='string'||v.length>1_800_000)throw error(400,'Invalid storage entry');}if(Buffer.byteLength(JSON.stringify(entries))>2_000_000)throw error(413,'Workspace storage limit reached');return entries;}
function canChat(user){return hermesEnabled&&user.username===agentOwner;}
function validateChat(user,messages){if(!canChat(user))throw error(403,'Assistant is not enabled for this account');if(busy.has(user.id))throw error(429,'A request is already running');throttle('ai:'+user.id,1200);if(!Array.isArray(messages)||!messages.length||messages.length>40||messages.at(-1)?.role!=='user')throw error(400,'Invalid messages');let total=0;const clean=messages.map(m=>{if(!m||!['user','assistant'].includes(m.role))throw error(400,'Invalid role');const content=text(m.content,16000);total+=content.length;return {role:m.role,content};});if(total>80000)throw error(413,'Conversation too long');return clean;}
async function contextFor(user,clean,mode,conversationId,timing){return buildContext({timing,user,conversationId,messages:clean,mode,profile:privateProfile,timezone:contextTimezone,driveWrite:writeAllowed(knowledgeWrite,user),writeHistory:()=>knowledgeAction(knowledgeWrite,user,'/api/knowledge-actions/history',{},1500).catch(()=>null),snapshot,knowledge:u=>documentsFor(u,knowledgeMirror),memories:listMemories,listSpaces:uid=>sharedGET(uid,'/api/spaces'),readSpace:(uid,sid)=>sharedGET(uid,'/api/spaces/'+sid)});}
async function ask(user,messages,mode,conversationId,intent=false){const clean=validateChat(user,messages);busy.add(user.id);try{const day=new Date().toISOString().slice(0,10);if(!await claimAICall(user.id,day,dailyLimit))throw error(429,'Daily assistant limit reached');const contextual=intent?[{role:'system',content:'Interpret a personal scheduling request only. Never call tools, use memory or perform actions. Return JSON only with period (today, tomorrow, week, afternoon or clarify), style (balanced, deep, light, admin, sales), minutes (available minutes or null), start and end (local minutes from midnight or null). Preserve explicit boundaries. If ambiguous, unsupported, or asking for something else, use clarify.'},...clean]:await contextFor(user,clean,mode,conversationId);let r;try{r=await fetch(process.env.HERMES_API_URL.replace(/\/$/,'')+'/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.HERMES_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'hermes-agent',messages:contextual,stream:false}),signal:AbortSignal.timeout(intent?30000:120000)});}catch{throw error(502,'Assistant unavailable');}if(!r.ok)throw error(502,'Assistant unavailable');const result=await r.json();const content=result.choices?.[0]?.message?.content;if(typeof content!=='string'||!content.trim())throw error(502,'Empty assistant response');try{await recordAIUsage(user.id,day,{provider:'hermes',model:'hermes-agent',tier:'owner',inputTokens:Number(result.usage?.prompt_tokens)||0,outputTokens:Number(result.usage?.completion_tokens)||0});}catch{console.error('AI usage recording failed');}return content.slice(0,16000);}finally{busy.delete(user.id);}}
async function askStream(user,messages,res,mode,conversationId,p,received){
 const trace=typeof p.trace==='string'&&/^[a-f0-9-]{36}$/.test(p.trace)?p.trace:undefined;
 const clean=validateChat(user,messages);busy.add(user.id);
 const controller=new AbortController();const timeout=AbortSignal.timeout(900000);const signal=AbortSignal.any([controller.signal,timeout]);
 const close=()=>controller.abort();res.once('close',close);
 try{if(res.destroyed)return;const q=typeof p.question==='string'&&clean.at(-1).content.endsWith(p.question.trim())&&!String(conversationId).startsWith('academy-')?p.question.trim():'';
 const zone=typeof p.zone==='string'&&p.zone.length<=70?p.zone:contextTimezone;
 const direct=q?await personal({user,question:q,snapshot,zone,owner:true,client:p.client===true}):null;
 if(direct){
  const elapsed=Math.round(performance.now()-received);
  const timing={trace,route:direct.id,serviceMs:elapsed};
  console.info('jarvis_bridge_timing',JSON.stringify(timing));
  res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-store','X-Accel-Buffering':'no'});
  res.end([{type:'timing',...timing},{type:'delta',text:direct.summary},{type:'card',id:direct.id,rows:direct.rows},{type:'done'}].map(e=>'data: '+JSON.stringify(e)+'\n\n').join(''));
  return;
 }
 const day=new Date().toISOString().slice(0,10);if(!await claimAICall(user.id,day,dailyLimit))throw error(429,'Daily assistant limit reached');
 if(res.destroyed)return;
 const effective=resolveMode(mode,clean.at(-1)?.content);
 const compact=q&&['auto','instant',undefined].includes(mode)&&/^(?:(?:hi|hey|hello|good morning|good evening|thanks|thank you|cześć|dzień dobry)(?: jarvis)?|how are you(?: today)?|how(?: is|'s) it going|good afternoon|good night|what(?: is|'s) up|nice to meet you|what is the difference between [a-z -]{2,45} and [a-z -]{2,45}|explain (?:a |an |the )?[a-z -]{2,45} in (?:one sentence|simple terms))$/.test(normalize(q));
 const timing={trace,received,route:compact?'compact':'context'};
 const prepare=()=>compact?[{role:'system',content:'You are JARVIS. Reply naturally and briefly in the user’s language. No account data or actions were requested.'},...clean.slice(-3)]:contextFor(user,clean,effective,conversationId,timing);
 await streamChat(res,prepare,{timing,mode:effective,url:process.env.HERMES_API_URL,key:process.env.HERMES_API_KEY,signal,usage:async stats=>{try{await recordAIUsage(user.id,day,{provider:'hermes',model:'hermes-agent',tier:'owner',inputTokens:Number(stats.prompt_tokens)||0,outputTokens:Number(stats.completion_tokens)||0});}catch{console.error('AI usage recording failed');}}});
 }finally{res.off('close',close);busy.delete(user.id);}
}
const server=http.createServer(async(req,res)=>{try{const received=performance.now();
 const path=req.url,origin=req.headers.origin;
 res.setHeader('Vary','Origin');
 if(!hosts.has(req.headers.host))throw error(403,'Invalid host');
 if(origin&&!origins.has(origin))throw error(403,'Invalid origin');
 if(origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Credentials','true');}
 if(req.method==='OPTIONS'){if(!origin||!['GET','POST'].includes(req.headers['access-control-request-method']))throw error(403,'Invalid preflight');res.writeHead(204,{'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Jarvis-Account','Access-Control-Max-Age':'600'});return res.end();}
 if(req.method==='GET'&&path==='/api/voice-sdk.js'){
  const sdk=await readFile(new URL('../node_modules/livekit-client/dist/livekit-client.umd.js',import.meta.url));
  res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'public,max-age=3600','X-Content-Type-Options':'nosniff'});
  return res.end(sdk);
 }
 if(req.method==='GET'&&path==='/health')return reply(res,200,{ok:true});
 if(req.method==='GET'&&path==='/ready'){await checkDB();return reply(res,200,{ok:true});}
 if(req.method==='GET'&&(path==='/'||path==='/index.html')){if(hosted){res.writeHead(302,{Location:uiOrigin,'Cache-Control':'no-store'});return res.end();}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY'});return res.end(html);}
 if(!['GET','POST'].includes(req.method))throw error(405,'Method not allowed');
 if(req.method==='POST'&&!origins.has(origin))throw error(403,'Invalid origin');
 const token=tokenOf(req);
 if(req.method==='POST'&&path==='/api/login'){throttle('login:global',750);const p=await body(req),username=text(p.username,40).toLowerCase();throttle('login:'+username,3000);const u=await authenticate(username,typeof p.password==='string'&&p.password.length<=256?p.password:'');if(!u)throw error(401,'Invalid credentials');if(token)await db.prepare('DELETE FROM sessions WHERE token=?').run(hashToken(token));res.setHeader('Set-Cookie',cookie(await newSession(u.id)));return reply(res,200,{ok:true});}
 const user=await sessionUser(token);if(!user)throw error(401,'Sign in required');const uid=user.id;
 if(req.method==='POST'&&req.headers['x-jarvis-account']!==uid)throw error(409,'Account changed in another tab; reload before continuing');
 if(req.method==='GET'){
  if(path==='/api/session')return reply(res,200,{user,assistantEnabled:canChat(user),bridge27:true,executive28:true,team29:true,knowledgeWriteEnabled:writeAllowed(knowledgeWrite,user),snapshot:(await snapshot(uid)).data});
  if(path==='/api/knowledge'||path.startsWith('/api/knowledge/')){if(req.headers['x-jarvis-account']!==uid)throw error(409,'Account changed in another tab; reload before continuing');return reply(res,200,await knowledgeGET(user,path,knowledgeMirror));}
  if(path==='/api/memories'){if(req.headers['x-jarvis-account']!==uid)throw error(409,'Account changed in another tab; reload before continuing');return reply(res,200,await listMemories(uid));}
  if(path==='/api/spaces'||path.startsWith('/api/spaces/')){if(req.headers['x-jarvis-account']!==uid)throw error(409,'Account changed in another tab; reload before continuing');return reply(res,200,await sharedGET(uid,path));}
  throw error(404,'Not found');
 }
 const p=await body(req);
 if(path==='/api/directory'){
  const key='directory.opt-in.v1';
  if(p.action==='read'){
   const row=await db.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,key);
   return reply(res,200,{discoverable:row?.value==='yes'});
  }
  if(p.action!=='set'||typeof p.discoverable!=='boolean')throw error(400,'Choose a directory preference');
  throttle('directory-setting:'+uid,300);
  await db.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value').run(uid,key,p.discoverable?'yes':'no');
  return reply(res,200,{discoverable:p.discoverable});
 }
 if(path==='/api/spaces/discover')throttle('directory:'+uid,500);
 if(path==='/api/plan-intent'){
  const output=await ask(user,[{role:'user',content:text(p.question,600)}],'auto',undefined,true);
  let o;try{o=JSON.parse(output)}catch{}
  const valid=(v,min,max)=>v===null||Number.isInteger(v)&&v>=min&&v<=max;
  if(!o||!['today','tomorrow','week','afternoon'].includes(o.period)||!['balanced','deep','light','admin','sales'].includes(o.style)||
    !valid(o.minutes,1,1440)||!valid(o.start,0,1439)||!valid(o.end,1,1440)||(o.start??0)>=(o.end??1440))
    return reply(res,200,{period:'clarify'});
  return reply(res,200,{period:o.period,style:o.style,minutes:o.minutes,start:o.start,end:o.end});
 }
 if(path==='/api/team'){
  if(p.space===0&&!canChat(user))throw error(403,'Personal assistant owner only');
  throttle('team:'+uid+':'+(p.action==='start'?'write':'read'),250);
  const answer=await workforce(uid,p);
  if(answer.run)wake(answer);
  console.info('jarvis_team_timing',JSON.stringify({serviceMs:Math.round(performance.now()-received),accepted:!!answer.run}));
  return reply(res,200,answer);
 }
 if(path==='/api/bridge'){
  throttle('bridge:'+uid,1200);
  const answer=await companyQuery(uid,p.space,text(p.question,600),typeof p.zone==='string'&&p.zone.length<=70?p.zone:'UTC');
  const serviceMs=Math.round(performance.now()-received);
  const trace=typeof p.trace==='string'&&/^[a-f0-9-]{36}$/.test(p.trace)?p.trace:undefined;
  console.info('jarvis_bridge_timing',JSON.stringify({trace,route:answer.id,serviceMs}));
  return reply(res,200,{...answer,serviceMs,trace});
 }
 if(path==='/api/owner/catalog'){
  if(!canChat(user))throw error(403,'Owner only');
  throttle('catalog:'+uid,30);
  return reply(res,200,await catalog(process.env.HERMES_API_URL,process.env.HERMES_API_KEY));
 }
 if(path==='/api/initiative'){
  if(p.action==='poll')throttle('initiative:'+uid,1200);
  return reply(res,200,await initiative(db,uid,(await snapshot(uid)).data.entries,p));
 }
 if(path.startsWith('/api/voice/')){
  const op=path.slice('/api/voice/'.length);
  throttle('voice:'+uid+':'+(op==='open'?'open':op==='close'?'close':'audio'),op==='open'?800:80);
  const c=new AbortController();
  res.once('close',()=>c.abort());
  return reply(res,200,await voiceRequest(uid,op,p,c.signal));
 }
 if(path==='/api/logout'){await db.prepare('DELETE FROM sessions WHERE token=?').run(hashToken(token));res.setHeader('Set-Cookie',cookie(''));return reply(res,200,{ok:true});}
 if(path==='/api/snapshot'){const entries=validateEntries(p.entries),old=await snapshot(uid);if(!Number.isSafeInteger(p.revision)||p.revision!==old.data.revision)throw error(409,'Workspace changed in another session');const revision=p.revision+1,raw=JSON.stringify({revision,entries});const changed=old.raw===null?await db.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO NOTHING RETURNING key').get(uid,key,raw):await db.prepare('UPDATE storage SET value=? WHERE user_id=? AND key=? AND value=? RETURNING key').get(raw,uid,key,old.raw);if(!changed)throw error(409,'Workspace changed in another session');return reply(res,200,{revision});}
 if(path==='/api/chat/stream')return await askStream(user,p.messages,res,p.mode,p.conversationId,p,received);
 if(path==='/api/chat')return reply(res,200,{content:await ask(user,p.messages,p.mode,p.conversationId)});
 if(path==='/api/agent'||path==='/api/finance')throw error(501,'Use the dedicated JARVIS chat; automated actions and finance integration are not enabled');
 if(path.startsWith('/api/knowledge-actions/')){throttle('knowledge-action:'+uid+':'+path,300);return reply(res,200,await knowledgeAction(knowledgeWrite,user,path,p));}
 if(path.startsWith('/api/knowledge/'))return reply(res,200,await knowledgePOST(user,path,p));
 if(['/api/memories','/api/memories/update','/api/memories/delete'].includes(path))return reply(res,200,await saveMemory(uid,path,p));
 if(path==='/api/spaces'||path.startsWith('/api/spaces/'))return reply(res,200,await sharedPOST(uid,path,p));
 throw error(404,'Not found');
}catch(e){if(!e.status)console.error('Request failed:',e.code||e.name||'Error');if(!res.headersSent)reply(res,e.status||500,{error:e.status?e.message:'Request failed'});else res.end();}});
if(process.env.JARVIS_REALTIME_URL){
 const {attachRealtime}=await import('./realtime.mjs');
 attachRealtime(server,{origins,authenticate:req=>sessionUser(tokenOf(req)),url:process.env.JARVIS_REALTIME_URL});
}
void drain();
server.requestTimeout=150000;server.headersTimeout=15000;server.listen(port,host,()=>console.log('JARVIS API listening'));
