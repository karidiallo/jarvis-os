import {randomUUID} from 'node:crypto';
import {db,transaction,postgres} from './db.mjs';
import {inspectSource} from './source-check.mjs';
import {plan} from './mission.mjs';

const active=j=>['queued','checking','planning'].includes(j.state);
const pending='{"queue24":true,%';
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const controllers=new Map();
const limit=8192;

export function jobViews(rows){
 return rows.filter(r=>r.extension==='job24').map(({principal,queue24,extension,kind,projectId,...r})=>r);
}
function encode(job){
 const {queue24,extension,...fields}=job;
 const data=JSON.stringify({queue24:active(job),extension:'job24',...fields});
 if(data.length>limit)fail(413,'Run report too large');
 // Reserve space on admission, so finishing a job cannot exceed workspace quota.
 return data.padEnd(limit);
}
async function put(tx,sid,id,job){
 await tx.prepare('UPDATE space_records SET data=?,version=version+1,updated=? WHERE space_id=? AND id=?').run(encode(job),Date.now(),sid,id);
}
export async function jobAction(tx,s,uid,p,rows,sources){
 const lead=rows.find(r=>r.id===p.recordId&&r.extension==='revenue20'&&r.type==='lead');
 if(!lead||lead.version!==p.version)fail(409,'Refresh opportunity');
 const jobs=rows.filter(r=>r.extension==='job24');
 const prev=jobs.find(j=>j.lead===lead.id);
 const actor=(await tx.prepare('SELECT username FROM users WHERE id=?').get(uid)).username;
 if(p.action==='cancelRun'){
  if(!prev||prev.run!==p.run||!active(prev))fail(409,'Run has changed');
  if(prev.principal!==uid&&!['owner','admin'].includes(s.role))fail(403,'Only requester or manager can cancel');
  const stored=await tx.prepare('SELECT data FROM space_records WHERE space_id=? AND id=?').get(s.id,prev.id);
  await put(tx,s.id,prev.id,{...JSON.parse(stored.data),state:'cancelled',cancelledBy:actor,ended:Date.now()});
  return {cancelled:prev.run};
 }
 if(!process.env.JARVIS_MISSION_SOCKET||!sources.some(item=>item.url===lead.url))fail(400,'Only catalog opportunities support background checks');
 if(prev&&active(prev))return {run:prev.run,reused:true};
 if(prev?.state==='completed'&&prev.revision===lead.version)return {run:prev.run,reused:true};
 if((prev?.run||'')!==(p.previous||''))fail(409,'Refresh run history');
 if(prev&&Date.now()-prev.started<60000)fail(429,'Wait a minute between runs');
 if(jobs.filter(active).length>=2)fail(429,'Workspace run limit reached');
 const job={run:randomUUID(),lead:lead.id,revision:lead.version,actor,principal:uid,
  started:Date.now(),state:'queued',url:lead.url,history:prev?[...(prev.history||[]).slice(-9),{
   run:prev.run,state:prev.state,actor:prev.actor,ended:prev.ended}]:[]};
 if(prev)await put(tx,s.id,prev.id,job);
 else{
  if(rows.length>=500||rows.reduce((n,r)=>n+r.size,0)+limit>1500000)fail(413,'Workspace storage limit reached');
  await tx.prepare("INSERT INTO space_records(space_id,id,kind,project_id,data,version,created,updated) VALUES(?,?,'document',NULL,?,1,?,?)").run(s.id,randomUUID(),encode(job),job.started,job.started);
 }
 return {run:job.run};
}

async function checkpoint(row,expected,changes){
 return transaction(async tx=>{
  const sid=row.space_id;
  const s=await tx.prepare('SELECT owner_id FROM spaces WHERE id=?'+(postgres?' FOR UPDATE':'')).get(sid);
  if(!s)return;
  const record=await tx.prepare('SELECT data FROM space_records WHERE space_id=? AND id=?').get(sid,row.id);
  if(!record)return;
  const job=JSON.parse(record.data);
  if(job.run!==row.run||job.state!==expected||job.extension!=='job24')return;
  const member=await tx.prepare('SELECT role FROM members WHERE space_id=? AND user_id=?').get(sid,job.principal);
  const rec=await tx.prepare('SELECT data,version FROM space_records WHERE space_id=? AND id=?').get(sid,job.lead);
  if((s.owner_id!==job.principal&&!['admin','editor'].includes(member?.role))||
    rec?.version!==job.revision||Date.now()-job.started>120000){
   await put(tx,sid,row.id,{...job,state:'failed',error:'Access, revision or time limit changed',ended:Date.now()});
   return;
  }
  await put(tx,sid,row.id,{...job,...changes});
  return JSON.parse(rec.data);
 });
}

// One API worker. Startup marks interrupted requests failed instead of replaying I/O.
export async function execute(row,check=inspectSource,compile=plan){
 const controller=new AbortController();
 controllers.set(row.run,controller);
 let state='queued';
 try{
  const lead=await checkpoint(row,state,{state:'checking'});
  if(!lead)return;
  state='checking';
  if(controller.signal.aborted)return;
  const observation=await check(lead.url,controller.signal);
  if(!observation.scanned){
   await checkpoint(row,state,{state:'failed',observation,error:'No scannable HTML',ended:Date.now()});return;
  }
  if(!await checkpoint(row,state,{state:'planning',observation}))return;
  state='planning';
  if(controller.signal.aborted)return;
  const result=await compile({...lead,checks:[observation]});
  await checkpoint(row,state,{state:'completed',result,ended:Date.now()});
 }catch(e){
  await checkpoint(row,state,{state:'failed',error:e.status===429?'Tool busy or cooling down':'Tool unavailable',ended:Date.now()});
 }finally{controllers.delete(row.run);}
}
let draining=false,again=false;
export function wake(result){
 if(result?.cancelled)controllers.get(result.cancelled)?.abort();
 if(!result?.run||result.reused)return;
 again=true;
 if(!draining)setImmediate(()=>drain());
}
export async function drain(){
 if(draining)return;
 draining=true;
 try{
  do{
   again=false;
   const rows=await db.prepare("SELECT space_id,id,data FROM space_records WHERE kind='document' AND data LIKE ? ORDER BY created LIMIT 12").all(pending);
   if(rows.length===12)again=true;
   for(const row of rows){
    const job=JSON.parse(row.data);
    row.run=job.run;
    if(job.state==='queued')await execute(row);
    else await checkpoint(row,job.state,{state:'failed',error:'Interrupted before completion',ended:Date.now()});
   }
   if(await (await import('./workforce.mjs')).nextTeam())again=true;
  }while(again);
 }catch{
  console.error('Mission queue unavailable');
  setTimeout(()=>drain(),60000).unref();
 }finally{draining=false;}
}
