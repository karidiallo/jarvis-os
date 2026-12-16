import {connected,missionFor,quota,scoutSearch} from './ugc-scout.mjs';
import {randomUUID,randomBytes,createHmac,createHash} from 'node:crypto';
import {db,transaction} from './db.mjs';
import {sharedGET,space} from './workspaces.mjs';
import {discover} from './discovery.mjs';
const definitions={
 marlon:['MARLON','Delivery priorities, ownership and missing next actions','task review'],
 leo:['LEO','Check sales evidence, suppression and follow-up gaps','pipeline review'],
 scout:['SCOUT','Search public titles and DOI metadata for an explicit topic','public research'],
 jackie:['JACKIE','Draft campaign copy from a reviewed topic or pipeline evidence','copy draft'],
 omega:['OMEGA PRIME','Assess recorded website diagnostics and evidence limitations','technical review']
};
const registry=Object.entries(definitions).map(([id,[name,role,tool]])=>({id,name,role,tool,version:1,engine:'bounded service adapter',scope:['leo','omega'].includes(id)?'company':'either',timeoutMs:20000,approval:true,risk:id==='scout'?'external topic search':'internal analysis'}));
const secret=randomBytes(32),controllers=new Map();
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const hash=o=>createHash('sha256').update(JSON.stringify(o)).digest('hex');
const sign=o=>createHmac('sha256',secret).update(JSON.stringify(o)).digest('hex');
const key=s=>'work29-'+s;
const active='{"active":true,%';
const path='/api/spaces/';
const display=(summary,rows=[],extra={})=>({summary,rows,...extra});
async function context(uid,s,status=false){
 if(s){
  const c=await sharedGET(uid,path+s);
  if(c.space.type==='ugc_travel')return transaction(async tx=>{
   const workspace=await space(tx,s,uid);
   if(workspace.type!==c.space.type||workspace.typeVersion!==c.space.typeVersion)fail(409,'Scope changed');
   if(workspace.role==='viewer'&&!status)fail(403,'Workspace writer required');
   const records=await tx.prepare('SELECT id,kind,property_id,version,data,archived FROM ugc_records WHERE space_id=? ORDER BY id').all(s);
   const links=await tx.prepare('SELECT task_id,purpose FROM ugc_task_links WHERE space_id=? ORDER BY task_id').all(s);
   const tasks=await tx.prepare("SELECT id,version,kind,data FROM space_records WHERE space_id=? AND kind IN ('task','project') ORDER BY id").all(s);
   const items=tasks.map(r=>({...JSON.parse(r.data),id:r.id,version:r.version,kind:r.kind})).filter(t=>!t.extension);
   const members=await tx.prepare('SELECT user_id,role FROM members WHERE space_id=? ORDER BY user_id').all(s);
   return {type:workspace.type,name:workspace.name,role:workspace.role,version:workspace.typeVersion,members,links,tasks:items.filter(t=>t.kind==='task'),projects:items.filter(t=>t.kind==='project'),
    revision:hash(records.map(r=>[r.id,r.version])),ugc:records.filter(r=>!Number(r.archived)&&['contact','property','collaboration','proposal'].includes(r.kind)).map(r=>{
     const {title,stage,status,eligibility,nextAction}=JSON.parse(r.data);return {id:r.id,propertyId:r.property_id,kind:r.kind,title,stage,status,eligibility,nextAction};
    })};
  });
  if(c.space.role==='viewer')fail(403,'Workspace writer required');
  return {name:c.space.name,role:c.space.role,tasks:c.records.filter(r=>r.kind==='task'),projects:c.records.filter(r=>r.kind==='project'),profile:c.revenue.profile,leads:c.revenue.leads};
 }
 const entry=await db.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,'jarvis-sargulis-production-v1');
 const snapshot=JSON.parse(entry?.value||'{}');
 const state=JSON.parse(snapshot.entries?.['human-sargulis-v1']||'{}').state||{};
 const tasks=Array.isArray(state.tasks)?state.tasks.filter(t=>t&&(t.ws||t.account||t.company||t.workspaceKey||t.workspace||'Personal')==='Personal'&&!['everyday','weekly'].includes(t.repeat5)):[];
 return {name:'Personal',tasks,projects:[],leads:[]};
}
const load=async(uid,s)=>(await db.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,key(s)))?.value;
const parse=v=>v?JSON.parse(v):{active:false,runs:[]};
async function save(uid,s,old,book,queue=false,denied=false){
 const value=JSON.stringify(book);
 if(Buffer.byteLength(value)>250000)fail(413,'Receipt limit reached');
 await transaction(async tx=>{
  if(s&&!denied&&(await space(tx,s,uid)).role==='viewer')fail(403,'Workspace writer required');
  if(queue){
   const {n}=await tx.prepare('SELECT COUNT(*) AS n FROM storage WHERE key LIKE ? AND value LIKE ?').get('work29-%',active);
   if(Number(n)>=6)fail(429,'Team queue full');
  }
  const changed=old?await tx.prepare('UPDATE storage SET value=? WHERE user_id=? AND key=? AND value=? RETURNING key').get(value,uid,key(s),old):
   await tx.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO NOTHING RETURNING key').get(uid,key(s),value);
  if(!changed)fail(409,'Run changed. Refresh.');
 });
 return value;
}
function interpret(q,s){
 const matches=[...q.split(':')[0].toLowerCase().matchAll(/\b(marlon|leo|scout|jackie|omega)(?: prime)?\b/g)];
 let steps=[...new Set(matches.map(m=>m[1]))];
 if(!steps.length){
  if(/research|discover|find sources/i.test(q))steps.push('scout');
  if(s&&/sales|pipeline|prospect/i.test(q))steps.push('leo');
  if(s&&/technical|feasibility/i.test(q))steps.push('omega');
  if(/copy|draft|campaign/i.test(q))steps.push('jackie');
  if(!steps.length)steps.push('marlon');
 }
 if(!s&&steps.some(id=>['omega','leo'].includes(id)))fail(400,'Select a company for pipeline or technical review.');
 const topic=q.includes(':')?q.slice(q.indexOf(':')+1).trim():q.replace(/^.*?\b(?:research|investigate|search for|find sources (?:about|on)|draft copy for)\s+/i,'').trim();
 if(steps.includes('scout')&&(q===topic||topic.length<3||topic.length>140||/[@<>\/\\]|https?:|[\r\n]/i.test(topic)))fail(400,'Give a short public topic after a colon. Only this topic goes to Wikipedia and Crossref.');
 if(steps.includes('jackie')&&!s&&!steps.includes('scout'))fail(400,'Use SCOUT and JACKIE with a public topic, or select a company for campaign drafts.');
 return {steps,topic:topic.slice(0,160)};
}
const ugcRoles={marlon:'Task review and missing next actions',leo:'Follow-ups, replies and suppression',jackie:'Template draft — review',scout:'Public property discovery (review required)'};
const available=c=>c.ugc?registry.filter(r=>r.id!=='omega').map(r=>({...r,role:ugcRoles[r.id]})):registry.filter(r=>r.scope==='either'||c.role);
const list=j=>[j.run+' · '+j.state+' · '+j.objective,...j.results.flatMap(r=>[r.name+' · '+r.durationMs+' ms',...r.lines,...(r.sources||[]).map(x=>x.title+' · '+x.url+' · '+new Date(x.at).toISOString()+' · '+x.method+' · '+x.status)]),...(j.error?[j.error]:[])];
export async function workforce(uid,p){
 const s=p.space;
 if(!Number.isSafeInteger(s)||s<0)fail(400,'Select a scope');
 const c=await context(uid,s,p.action==='status');
 const old=await load(uid,s),book=parse(old),latest=book.runs[0];
 const q=typeof p.question==='string'?p.question.trim().slice(0,380):'';
 if(p.action==='cancel'||p.action==='review'){
  if(!latest||latest.run!==p.run)fail(409,'Run changed');
  if(p.action==='review'){
   if(latest.state!=='completed')fail(409,'No completed result');
   latest.reviewed=Date.now();
  }else{
   if(!book.active)fail(409,'Already ended');
   book.active=false;latest.state='cancelled';latest.ended=Date.now();
  }
  await save(uid,s,old,book);
  controllers.get(latest.run)?.abort();
  return display(latest.reviewed?'Result marked reviewed.':'Cancelled. Completed steps remain in the receipt.',list(latest));
 }
 if(p.action==='status'){
  const j=p.run?book.runs.find(x=>x.run===p.run):latest;
  return display((j?'Run '+j.run.slice(0,8)+' is '+j.state+'. ':'No runs yet. ')+c.name+' uses tool-based specialists.',[
   ...available(c).map(t=>t.name+' · '+t.role),...(j?list(j):[]),...book.runs.map(r=>r.run+' · '+r.state+(r.reviewed?' · reviewed':''))],
   {runs:book.runs.map(r=>r.run),artifact:j||null,control:c.role!=='viewer'&&j&&j===latest?(book.active?'cancel':j.state==='completed'&&!j.reviewed?'review':null):null});
 }
 if(c.ugc&&p.action==='delegate')fail(400,'Use Discovery');
 if(p.action==='delegate'){
  const ready=c.tasks.filter(t=>t.status!=='done'&&!t.after16);
  const target=ready.find(t=>/^(?:research|investigate|find sources on) .{3,110}$/i.test(t.title)&&!/[<>@:/\\]/.test(t.title));
  if(!target)return display('No clearly scoped research task. I can review priorities internally. Ask MARLON to review tasks.',ready.slice(0,5).map(t=>String(t.title).slice(0,150)+' · human review'));
  return workforce(uid,{space:s,action:'preview',question:'Ask SCOUT for public references: '+target.title.replace(/^(research|investigate|find sources on) /i,'')});
 }
 if(p.action==='preview'&&c.ugc){
  const step=p.mission?'scout':q.toLowerCase().match(/\b(marlon|leo|jackie|scout)\b/)?.[1];
  if(!step||step==='scout'&&!p.mission)fail(400,'Choose MARLON, LEO, JACKIE or use Discovery for SCOUT');
  const extra=p.mission?missionFor(p.mission):{};
  if(p.mission&&!connected())fail(503,'Search not connected');
  if(step==='jackie'){
   const property=c.ugc.find(r=>r.kind==='property'&&r.id===p.propertyId);
   const contact=c.ugc.find(r=>r.kind==='contact'&&r.id===p.contactId&&r.propertyId===property?.id);
   if(!property||!contact||contact.eligibility==='do_not_contact'||![p.offer,p.portfolio].every(v=>typeof v==='string'&&v.trim()&&v.length<=500))fail(400,'Choose an eligible contact, offer and portfolio');
   Object.assign(extra,{property:property.title,contact:contact.title,offer:p.offer,portfolio:p.portfolio});
  }
  const proposal={scope:s,objective:extra.query||q,steps:[step],...extra,revision:hash(c),generation:hash(old||''),expires:Date.now()+900000};
  return display('Review '+step.toUpperCase()+' · '+c.name,[ugcRoles[step],extra.provider||'Internal only',proposal.objective],{proposal:{...proposal,signature:sign([uid,proposal])}});
 }
 if(p.action==='preview'){
  if(!q||/[\u0000-\u001f]/.test(q))fail(400,'Give a short objective.');
  const {steps,topic}=interpret(q,s);
  const proposal={scope:s,objective:q,steps,topic,revision:hash(c),generation:hash(old||''),expires:Date.now()+900000};
  return display('Review the mission for '+c.name+'. Nothing has run yet.',[q,...steps.map(k=>definitions[k][0]+' · '+definitions[k][1]),
   steps.includes('scout')?'Public search sent to Wikipedia and Crossref only after approval: '+topic:'Internal only. No sending.'],{proposal:{...proposal,signature:sign([uid,proposal])}});
 }
 if(p.action!=='start'||!p.proposal)fail(400,'Review a mission first');
 const {signature,...proposal}=p.proposal;
 if(signature!==sign([uid,proposal])||proposal.scope!==s||proposal.expires<Date.now())fail(409,'Invalid or expired mission');
 const previous=book.runs.find(r=>r.signature===signature);
 if(previous)return display('Existing run '+previous.run+'.',[previous.state],{run:previous.run,reused:true});
 if(proposal.revision!==hash(c)||proposal.generation!==hash(old||''))fail(409,'Inputs changed. Request a fresh review.');
 if(book.active||latest&&Date.now()-latest.created<15000)fail(429,'One active mission per scope. Wait at least 15 seconds.');
 if(proposal.mission){if(!connected())fail(503,"Search not connected");await quota(uid,s,false)}
 const job={...proposal,signature,run:randomUUID(),created:Date.now(),state:'queued',results:[],cost:null,attempts:0};
 book.active=true;book.runs=[job,...book.runs.slice(0,7)];
 await save(uid,s,old,book,true);
 return display('Queued '+job.run+'. Ask for team status.',job.steps,{run:job.run});
}

async function perform(id,c,j,signal,research){
 const today=new Date().toISOString().slice(0,10),lines=[];
 const text=t=>String(t||'').replace(/\s+/g,' ').slice(0,180);
 const prior=k=>j.results.find(r=>r.id===k);
 if(c.ugc){
  if(id==='scout'&&j.mission){
   const candidates=await scoutSearch(j.mission,signal);
   return {candidates,lines:candidates.map(x=>x.title+' · '+x.url+' · Unverified')};
  }
  if(id==='jackie')return {lines:['Template draft — review','Hello '+j.contact+',','I would like to propose a collaboration with '+j.property+'. '+j.offer,'Portfolio · '+j.portfolio]};
  if(id==='marlon')return {lines:[...c.tasks.filter(t=>t.status!=='done').map(t=>text(t.title)+' · '+(t.assignee||'Unassigned')),...c.ugc.filter(x=>x.kind==='collaboration'&&!x.nextAction).map(x=>text(x.title)+' · Missing next action')].slice(0,30)};
  if(id==='leo')return {lines:[...c.tasks.filter(t=>t.status!=='done'&&t.due&&t.due<=today&&c.links.some(l=>l.task_id===t.id&&l.purpose==='follow_up')).map(t=>text(t.title)+' · '+t.due),...c.ugc.filter(x=>x.eligibility==='do_not_contact'||['awaiting_response','contacted'].includes(x.stage)).map(x=>text(x.title)+' · '+(x.stage||x.eligibility))].slice(0,30)};
  throw Error('Missing input');
 }
 const leads=c.leads.filter(l=>l.eligibility!=='Do not contact'&&!['Lost','Won'].includes(l.stage)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 if(id==='scout'){
  const {sources,failed}=await research(j.topic,signal);
  return {sources,lines:[sources.length+' metadata matches for '+j.topic+'. Verify relevance and claims at the sources.',...failed.map(x=>x+' unavailable')]};
 }
 if(id==='marlon'){
  const tasks=c.tasks.filter(t=>t.status!=='done'),done=new Set(c.tasks.filter(t=>t.status==='done').map(t=>t.id));
  const ready=tasks.filter(t=>!t.after16||done.has(t.after16)).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||String(a.priority||'p3').localeCompare(b.priority||'p3'));
  const empty=c.projects.filter(p=>!['done','archived'].includes(p.status)&&!tasks.some(t=>t.projectId===p.id));
  lines.push(c.name+' · '+tasks.length+' open, '+(tasks.length-ready.length)+' blocked, '+tasks.filter(t=>t.due&&t.due<today).length+' overdue.');
  if(c.profile?.goals)lines.push('Goal · '+text(c.profile.goals));
  for(const t of ready.slice(0,4))lines.push(text(t.next16||t.title)+' · '+(t.due||'set deadline')+' · '+(t.assignee|| (c.role?'assign owner':'personal'))+' · '+(Number(t.estimate)||30)+' min estimated');
  for(const p of empty.slice(0,3))lines.push('Define next deliverable · '+text(p.title));
  if(!ready.length)lines.push('No unblocked one-off tasks. '+(tasks.length?'Resolve dependencies.':'Define the next measurable outcome.'));
  if(prior('leo'))lines.push('Sales review · '+prior('leo').lines[0]);
 }
 if(id==='leo'){
  const selected=leads.slice(0,6);
  lines.push(leads.length+' open opportunities after suppression filters. '+leads.filter(l=>l.due&&l.due<=today).length+' due for review. No sending authorization.');
  for(const l of selected){
   const check=l.checks?.at(-1);
   lines.push([text(l.title),l.stage,l.due||'No follow-up',text(l.next)||'Define next step',check?.scanned?l.url+' · HTTP '+check.status+' · '+new Date(check.at).toISOString():'Needs verification'].join(' · '));
  }
  return {lines,selected:selected.map(l=>l.id)};
 }
 if(id==='omega'){
  for(const l of leads.slice(0,6)){
   const check=l.checks?.at(-1);
   lines.push(text(l.title)+' · '+(check?.scanned?l.url+' · '+new Date(check.at).toISOString()+' · HTTP '+check.status+' · '+check.size+' bytes · '+(check.notice?'Recorded notice. Reproduce in a browser before estimating.':'No verified defect from this scan.'):'No inspected HTML. Feasibility unknown.'));
  }
  if(!lines.length)lines.push('No eligible website records to assess.');
 }
 if(id==='jackie'){
  const evidence=prior('scout')?.sources,ids=prior('leo')?.selected;
  const offer=text(c.profile?.offer),brand=text(c.profile?.brand);
  if(brand)lines.push('Brand guidance · '+brand);
  if(evidence?.length){
   const titles=evidence.slice(0,3).map(e=>'• '+e.title+' — '+e.url).join('\n');
   lines.push('Draft for review · Reading list\nExploring '+j.topic+'? Here are starting points for comparing the evidence.\n'+titles+'\nWhich question should '+c.name+' explore next?');
  }else if(c.role){
   const selected=leads.filter(l=>!ids||ids.includes(l.id)).slice(0,3);
   for(const l of selected)lines.push('Unsent · '+text(l.title)+'\nHello '+text(l.title)+' team,\nWould a short conversation about '+(offer||text(l.offer)||'your current priorities')+' be useful? We can share a scoped proposal first, with no commitment.\n'+c.name);
   if(!selected.length&&offer)lines.push('Draft · '+offer+'\nFor '+text(c.profile.customer||c.profile.markets||'interested teams')+' — ask '+c.name+' for a walkthrough and a scoped proposal.');
   if(!selected.length&&!offer)throw Error('Missing input');
  }else throw Error('Missing research');
 }
 return {lines};
}
// Called serially by the existing queue drain. Interrupted work is never replayed.
export async function nextTeam(research=discover){
 const row=await db.prepare('SELECT user_id,key,value FROM storage WHERE key LIKE ? AND value LIKE ? ORDER BY key,user_id LIMIT 1').get('work29-%',active);
 if(!row)return false;
 const uid=row.user_id,book=parse(row.value),job=book.runs[0],s=job.scope;
 let old=row.value;
 const control=new AbortController(),signal=AbortSignal.any([control.signal,AbortSignal.timeout(25000)]);
 controllers.set(job.run,control);
 const checkpoint=async()=>{old=await save(uid,s,old,book)};
 try{
  if(job.state!=='queued')throw Error('Interrupted');
  if(!s&&process.env.HERMES_OWNER_USERNAME){
   const account=await db.prepare('SELECT username FROM users WHERE id=?').get(uid);
   if(account?.username!==process.env.HERMES_OWNER_USERNAME.trim().toLowerCase()||process.env.HERMES_ENABLED!=='true')throw Error('Access changed');
  }
  job.state='running';job.attempts++;await checkpoint();
  for(const id of job.steps){
   const c=await context(uid,s);
   if(hash(c)!==job.revision)throw Error('Inputs changed');
   if(await load(uid,s)!==old)return true;
   signal.throwIfAborted();
   if(id==='scout'&&c.ugc){if(!connected())throw Error('Search not connected');await quota(uid,s,true);signal.throwIfAborted()}
   const start=Date.now(),result=await perform(id,c,job,signal,research);
   signal.throwIfAborted();
   if(hash(await context(uid,s))!==job.revision)throw Error('Inputs changed');
   job.results.push({id,name:definitions[id][0],version:1,tool:c.ugc?ugcRoles[id]:definitions[id][2],at:start,durationMs:Date.now()-start,...result});
   await checkpoint();
  }
  job.state='completed';job.ended=Date.now();book.active=false;await checkpoint();
 }catch(e){
  if(await load(uid,s)!==old)return true;
  book.active=false;job.state='failed';job.ended=Date.now();
  job.error=['Search not connected','provider_unavailable','Daily search limit','Interrupted','Inputs changed','No usable sources','Missing input','Missing research'].includes(e.message)?e.message:'Step unavailable or access changed';
  await save(uid,s,old,book,false,true);
 }finally{controllers.delete(job.run)}
 return true;
}
