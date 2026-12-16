import {connected} from './ugc-scout.mjs';
import {randomUUID,createHash} from 'node:crypto';
import {cleanRecord} from './workspaces.mjs';

const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status})};
const fields={
 property:'title propertyType country region locality address website instagram description tags fitReason status priority assignee notes sources',
 contact:'propertyId title role businessEmail businessPhone instagram preferredChannel eligibility sourceUrl checkedAt notes',
 collaboration:'propertyId contactId title type stage plannedStart plannedEnd confirmedStart confirmedEnd proposedNights amountMinor currency termsStatus terms deliverablesSummary assignee nextAction due priority',
 activity:'propertyId collaborationId contactId direction channel type occurredAt timezone body evidenceUrl nextAction nextActionDue assignee correctedActivityId historical reason',
 proposal:'propertyId collaborationId title kind status templateVersion previousProposalId brief creativeDirection deliverables referenceLinks documentUrl due assignee sharedAt',
 deliverable:'propertyId collaborationId title format quantity platform brief shotList due assignee status outputUrl',
 stay:'propertyId collaborationId title start end status logistics assignee notes'
};
const stages='discovered qualified ready_to_contact contacted awaiting_response interested proposal_preparation proposal_sent negotiation confirmed stay_scheduled production delivered completed on_hold declined no_response cancelled'.split(' ');
const channel='instagram email whatsapp phone other';
const choices={
 propertyType:'villa hotel resort guesthouse other',priority:'normal low high urgent',preferredChannel:channel,channel,
 eligibility:'unknown eligible do_not_contact',currency:'PLN EUR USD GBP LKR IDR THB',termsStatus:'unknown offered agreed',
 direction:'internal inbound outbound',kind:'moodboard proposal media_kit content_plan',format:'reel story photo_set raw_footage other',
 property:'discovered researching qualified not_fit',proposal:'needed draft review approved shared accepted declined superseded',
 stay:'proposed confirmed cancelled',deliverable:'planned in_production review delivered approved',
 collaboration:'hosted_stay paid hybrid other',activity:'draft manual_sent reply follow_up_sent note call status_change proposal_shared correction',
 stage:stages.join(' ')
};
function check(ok,key){if(!ok)fail('Invalid '+key)}
function str(v,max,key){check(typeof v==='string'&&v.length<=max&&!v.includes('\0'),key);return v.trim()}
function url(v){
 let u;try{u=new URL(str(v,2048,'URL'))}catch{fail('Invalid URL')}
 check(u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=2048,'HTTPS URL');return u.href;
}
function instant(v){
 check(typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(v)&&Date.parse(v)<=Date.now()+86400000&&new Date(v).toISOString().slice(0,19)===v.slice(0,19),'UTC timestamp');return v;
}
function validate(kind,input,review){
 const d={};
 for(const [k,v] of Object.entries(input)){
  check(fields[kind].split(' ').includes(k),k);
  if(v===''||v==null)continue;
  const opts=choices[k==='status'||k==='type'?kind:k];
  if(opts){check(opts.split(' ').includes(v),k);d[k]=v}
  else if(['amountMinor','quantity','templateVersion','proposedNights'].includes(k)){
   check(Number.isSafeInteger(v)&&v>=(k==='amountMinor'?0:1),k);d[k]=v;
  }else if(['tags','sources','referenceLinks'].includes(k)){
   check(Array.isArray(v)&&v.length<=12,k);
   d[k]=v.map(x=>{
    if(k==='tags')return str(x,40,k);
    check(x&&typeof x==='object',k);
    if(k==='referenceLinks'){
     check(['unknown','owned','licensed'].includes(x.licensing),k);
     return {url:url(x.url),licensing:x.licensing};
    }
    check(['manual','search_result'].includes(x.method)&&(x.status==='unverified'||review===true&&x.status==='human_verified'),k);
    return {url:url(x.url),title:str(x.title,200,k),checkedAt:instant(x.checkedAt),method:x.method,status:x.status};
   });
  }else if(/Url$|^(website|instagram)$/.test(k))d[k]=url(v);
  else if(/At$/.test(k))d[k]=instant(v);
  else if(/Start$|End$|Due$|^(start|end|due)$/.test(k)){
   check(typeof v==='string'&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().startsWith(v),k);d[k]=v;
  }else if(k==='historical'){check(typeof v==='boolean',k);d[k]=v}
  else d[k]=str(v,k==='title'?150:k==='body'?8000:k==='reason'?500:4000,k);
 }
 if(kind!=='activity')check(d.title,'title');
 if(kind==='property')check(d.country&&d.propertyType,'country or property type');
 if(kind==='collaboration'){check(d.type,'collaboration type');d.stage??='discovered';d.amountMinor??=null;if(d.amountMinor!==null)check(d.currency,'currency')}
 if(kind==='proposal')check(d.kind,'proposal kind');
 if(kind==='stay')check(d.start&&d.end,'stay dates');
 if(kind==='deliverable')check(d.quantity&&d.format,'deliverable');
 if(kind==='activity'){
  check(d.direction&&d.channel&&d.type&&d.occurredAt&&d.timezone&&d.body,'activity');
  try{new Intl.DateTimeFormat('en',{timeZone:d.timezone})}catch{fail('Invalid timezone')}
 }
 for(const [a,b] of [['start','end'],['plannedStart','plannedEnd'],['confirmedStart','confirmedEnd']])check(!d[a]||!d[b]||d[a]<=d[b],b);
 if(['proposal','property','stay','deliverable'].includes(kind))d.status??=choices[kind].split(' ')[0];
 return d;
}
function decode(r){
 return {id:r.id,kind:r.kind,propertyId:r.property_id,collaborationId:r.collaboration_id,version:Number(r.version),created:Number(r.created),updated:Number(r.updated),createdBy:r.created_by,updatedBy:r.updated_by,archived:!!Number(r.archived),data:JSON.parse(r.data)};
}
const closed=['completed','declined','no_response','cancelled'];
export async function ugcView(tx,s,q={}){
 const rows=q.kind?await tx.prepare('SELECT * FROM ugc_records WHERE space_id=? AND kind=? ORDER BY updated DESC,id DESC').all(s.id,q.kind):
  await tx.prepare("SELECT id,kind,data,archived FROM ugc_records WHERE space_id=? AND archived=0 AND kind IN ('proposal','collaboration','stay')").all(s.id);
 if(q.kind){
  check(Object.hasOwn(fields,q.kind),'kind');
  const f=q.filter??{},limit=Math.min(100,q.limit??50);
  check(Number.isInteger(limit)&&limit>0,'limit');
  let items=rows.filter(r=>r.kind===q.kind&&(!q.recordId||r.id===q.recordId)&&(!q.propertyId||q.propertyId===r.property_id)&&(!q.collaborationId||q.collaborationId===r.collaboration_id)).map(decode).filter(r=>{
   if(!q.recordId&&r.archived!==(f.archived===true))return false;
   if(f.subset==='needed'&&!['needed','draft'].includes(r.data.status)||f.subset==='awaiting'&&!['contacted','awaiting_response'].includes(r.data.stage)||f.subset==='future'&&r.data.start<new Date().toISOString().slice(0,10))return false;
   if(f.search&&!JSON.stringify(r.data).toLowerCase().includes(str(f.search,150,'search').toLowerCase()))return false;
   return ['status','assignee','channel','direction','type','propertyType','priority','due','stage'].every(k=>!f[k]||f[k]===(k==='status'?r.data.status??r.data.stage:r.data[k]));
  });
  const total=items.length,c=q.cursor;
  if(c)items=items.filter(r=>r.updated<c.updated||r.updated===c.updated&&r.id<c.id);
  const last=items[limit-1],more=items.length>limit;
  items=items.slice(0,limit);
  if(q.kind==='property'&&items.length){
   const byId=new Map(items.map(r=>[r.id,r]));
   const events=await tx.prepare("SELECT property_id,kind,data FROM ugc_records WHERE space_id=? AND archived=0 AND property_id IS NOT NULL").all(s.id);
   for(const e of events){
    const record=byId.get(e.property_id);if(!record)continue;
    const d=JSON.parse(e.data),due=d.due||d.nextActionDue;
    if(d.occurredAt&&(!record.lastActivity||d.occurredAt>record.lastActivity))record.lastActivity=d.occurredAt;
    if(due&&(!record.nextDue||due<record.nextDue))record.nextDue=due;
   }
  }else if(items.length){
   const names=new Map((await tx.prepare("SELECT id,data FROM ugc_records WHERE space_id=? AND kind='property'").all(s.id)).map(r=>[r.id,JSON.parse(r.data).title]));
   for(const r of items)r.propertyLabel=names.get(r.propertyId);
  }
  if(q.kind==='activity'&&items.length){
   const authors=new Map((await tx.prepare('SELECT id,name FROM users WHERE id IN (SELECT created_by FROM ugc_records WHERE space_id=? AND kind=?)').all(s.id,'activity')).map(x=>[x.id,x.name]));
   for(const r of items)r.actorName=authors.get(r.createdBy)||'Former member';
  }
  return {total,items,nextCursor:more?{updated:last.updated,id:last.id}:null};
 }
 const links=await tx.prepare("SELECT t.id,t.version,t.data,l.record_id,l.purpose FROM ugc_task_links l JOIN space_records t ON t.space_id=l.space_id AND t.id=l.task_id WHERE l.space_id=? AND t.kind='task'").all(s.id);
 const agenda=links.map(t=>({...JSON.parse(t.data),id:t.id,version:t.version,recordId:t.record_id,purpose:t.purpose})).filter(t=>t.status!=='done').sort((a,b)=>(a.due||'z').localeCompare(b.due||'z'));
 const today=new Date().toISOString().slice(0,10),counts={followups:agenda.filter(t=>t.purpose==='follow_up'&&t.due&&t.due<=today).length,proposals:0,awaiting:0,stays:0};
 const upcoming=[];
 for(const r of rows){
  if(Number(r.archived))continue;
  const d=JSON.parse(r.data);
  if(r.kind==='proposal'&&['needed','draft'].includes(d.status))counts.proposals++;
  if(r.kind==='collaboration'&&['contacted','awaiting_response'].includes(d.stage))counts.awaiting++;
  if(r.kind==='stay'&&d.status==='confirmed'&&d.start>=today){counts.stays++;upcoming.push({id:r.id,title:d.title,start:d.start})}
 }
 return {type:s.type,readOnly:s.type!=='ugc_travel'||s.role==='viewer',counts,agenda,upcoming:upcoming.sort((a,b)=>a.start.localeCompare(b.start)).slice(0,5),linkedTaskCount:links.length,provider:{search:connected()?'available':'not_configured'}};
}

const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
async function task(tx,s,p,r){
 const d=p.data,create=p.action==='create_followup',purpose=d.purpose;
 check(['follow_up','proposal','deliverable','stay','other'].includes(purpose)&&(!create||purpose==='follow_up'),'purpose');
 const link=await tx.prepare('SELECT task_id FROM ugc_task_links WHERE space_id=? AND record_id=? AND purpose=?').get(s.id,r.id,purpose);
 const id=link?.task_id??(create?randomUUID():d.taskId);
 check(typeof id==='string','task');
 if(link&&!create&&id!==d.taskId)fail('Purpose already linked',409);
 const old=await tx.prepare("SELECT data,version FROM space_records WHERE space_id=? AND id=? AND kind='task'").get(s.id,id);
 if(!create&&!old)fail('Task not found');
 const before=old&&JSON.parse(old.data);
 if(before?.extension)fail('Invalid task');
 if(link&&!(create&&before.status==='done'&&d.reopen===true))return {id,version:old.version,data:before};
 let version=old?.version??1;
 if(create){
  if(old&&d.taskVersion!==version)fail('Task changed',409);
  const {data}=await cleanRecord(tx,s,'task',old?{...before,...Object.fromEntries(['title','due','priority','assignee'].filter(k=>Object.hasOwn(d,k)).map(k=>[k,d[k]])),status:'todo'}:{title:d.title,due:d.due,priority:d.priority,assignee:d.assignee,status:'todo'},old?id:undefined);
  const usage=await tx.prepare('SELECT COUNT(*) AS n,COALESCE(SUM(length(data)),0) AS size FROM space_records WHERE space_id=?').get(s.id);
  if(!old&&Number(usage.n)>=500)fail('Task limit',409);
  if(Number(usage.size)-[...(old?.data??'')].length+[...data].length>1500000)fail('Storage limit',413);
  const now=Date.now();
  if(old){
   if(!await tx.prepare('UPDATE space_records SET data=?,version=version+1,updated=? WHERE space_id=? AND id=? AND version=? RETURNING id').get(data,now,s.id,id,version))fail('Task changed',409);
   version++;
  }else await tx.prepare("INSERT INTO space_records(space_id,id,kind,data,version,created,updated) VALUES(?,?,'task',?,1,?,?)").run(s.id,id,data,now,now);
 }
 if(!link){
  if(await tx.prepare('SELECT task_id FROM ugc_task_links WHERE space_id=? AND task_id=?').get(s.id,id))fail('Task already linked',409);
  await tx.prepare('INSERT INTO ugc_task_links(space_id,task_id,record_id,purpose) VALUES(?,?,?,?)').run(s.id,id,r.id,purpose);
 }
 return {id,version};
}
export async function ugcAction(tx,s,uid,p){
 if(s.type!=='ugc_travel'||!['owner','admin','editor'].includes(s.role))fail('Read-only workspace',403);
 const {requestId,actor,...payload}=p;
 check(typeof requestId==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(requestId),'requestId');
 const hash=createHash('sha256').update(JSON.stringify(canonical(payload))).digest('hex');
 const prior=await tx.prepare('SELECT request_hash,response FROM ugc_receipts WHERE space_id=? AND actor_id=? AND request_id=?').get(s.id,uid,requestId);
 if(prior){
  if(hash!==prior.request_hash)fail('Request ID reused',409);
  return JSON.parse(prior.response);
 }
 const now=Date.now();
 if(Number((await tx.prepare('SELECT COUNT(*) AS n FROM ugc_receipts WHERE space_id=?').get(s.id)).n)>=10000){
  const stale=await tx.prepare('SELECT actor_id,request_id FROM ugc_receipts WHERE space_id=? AND created<? ORDER BY created LIMIT 100').all(s.id,now-30*86400000);
  if(!stale.length)fail('Receipt limit',409);
  for(const x of stale)await tx.prepare('DELETE FROM ugc_receipts WHERE space_id=? AND actor_id=? AND request_id=?').run(s.id,x.actor_id,x.request_id);
 }
 const result=await mutate(tx,s,uid,p,now);
 await tx.prepare('INSERT INTO ugc_receipts(space_id,actor_id,request_id,request_hash,response,created) VALUES(?,?,?,?,?,?)').run(s.id,uid,requestId,hash,JSON.stringify(result),now);
 return result;
}
async function mutate(tx,s,uid,p,now){
 const rows=await tx.prepare('SELECT * FROM ugc_records WHERE space_id=?').all(s.id);
 let size=rows.reduce((n,r)=>n+Buffer.byteLength(r.data),0),count=rows.length;
 const records=new Map(rows.map(r=>[r.id,decode(r)]));
 const {kind,action:a,recordId}=p,old=records.get(recordId),input=p.data??{};
 if(recordId!==undefined)check(typeof recordId==='string'&&recordId.length===36,'record ID');
 check(Object.hasOwn(fields,kind)&&typeof input==='object'&&!Array.isArray(input),'record');
 if(recordId)check(old?.kind===kind,'record ID');
 if(['link_task','create_followup'].includes(a)){
  check(old&&!old.archived,'link target');
  const contact=old.kind==='contact'?old:records.get(old.data.contactId||records.get(old.collaborationId)?.data.contactId);
  if(a==='create_followup'||input.purpose==='follow_up'){
   if(contact?.data.eligibility==='do_not_contact')fail('Do not contact',409);
   const contacts=[...records.values()].filter(x=>x.kind==='contact'&&!x.archived&&x.propertyId===(old.kind==='property'?old.id:old.propertyId));
   if(!contact&&contacts.some(x=>x.data.eligibility==='do_not_contact'))fail('Select an eligible contact before creating a follow-up',409);
  }
  return task(tx,s,p,old);
 }
 if(old&&p.version!==old.version)fail('Record changed',409);
 const active=[...records.values()].filter(r=>!r.archived);
 async function write(k,d,previous,archive=false){
  const data=JSON.stringify(d),id=previous?.id??randomUUID();
  if(!previous&&++count>5000)fail('Record limit',409);
  size+=Buffer.byteLength(data)-(previous?Buffer.byteLength(rows.find(r=>r.id===id).data):0);
  if(size>20000000||Buffer.byteLength(data)>16384)fail('Storage limit',413);
  if(previous){
   const result=await tx.prepare('UPDATE ugc_records SET data=?,updated=?,updated_by=?,archived=?,version=version+1 WHERE space_id=? AND id=? AND version=? RETURNING id,version').get(data,now,uid,+archive,s.id,id,previous.version);
   if(!result)fail('Record changed',409);
   return result;
  }
  await tx.prepare('INSERT INTO ugc_records(space_id,id,kind,property_id,collaboration_id,data,created,updated,created_by,updated_by) VALUES(?,?,?,?,?,?,?,?,?,?)').run(s.id,id,k,d.propertyId??null,d.collaborationId??null,data,now,now,uid,uid);
  return {id,version:1};
 }
 if(a==='archive'||a==='restore'){
  check(old&&kind!=='activity'&&old.archived===(a==='restore'),'archive');
  if(kind==='property'&&a==='archive'&&active.some(r=>r.kind==='collaboration'&&r.propertyId===recordId&&!closed.includes(r.data.stage)))fail('Close or archive collaborations first',409);
  if(a==='archive')return write(kind,old.data,old,true);
 }
 const restore=a==='restore',correction=a==='correct_activity',advance=a==='advance_stage',share=a==='mark_proposal_shared';
 check(restore||!old?.archived,'archived record');
 let raw=input,log;
 const timestamp=new Date(now).toISOString();
 if(restore)raw=old.data;
 else if(advance){
  check(old&&kind==='collaboration'&&input.stage!==old.data.stage,'stage change');
  const from=stages.indexOf(old.data.stage),to=stages.indexOf(input.stage);
  if(!(from<13&&to===from+1||!closed.includes(old.data.stage)&&to>=14))check(str(input.reason,500,'reason').length>=3,'reason');
  if(input.stage==='completed'&&old.data.stage!=='delivered')check(input.override===true&&str(input.reason,500,'reason').length>=3,'completion override');
  raw={...old.data,stage:input.stage};
  log={type:'status_change',body:old.data.stage+' → '+input.stage+' '+str(input.reason??'',500,'reason')};
 }else if(share){
  check(old&&kind==='proposal'&&old.data.status==='approved'&&input.confirmed===true,'sharing confirmation');
  raw={...old.data,status:'shared',sharedAt:instant(input.sharedAt)};
  log={type:'proposal_shared',body:old.data.title+' ('+old.id+')'};
 }else if(kind==='activity'){
  if(correction){
   check(old,'original activity');
   raw={...input,propertyId:old.propertyId,collaborationId:old.collaborationId,type:'correction',correctedActivityId:old.id};
  }else check(a==='activity'&&!old&&!input.correctedActivityId&&!['status_change','proposal_shared','correction'].includes(input.type),'manual activity');
 }else{
  check(a==='save','action');
  if(kind==='collaboration'){
   const stage=old?.data.stage??'discovered';
   check(!input.stage||input.stage===stage,'use advance_stage');raw={...input,stage};
  }
  if(kind==='proposal'){
   const from=old?.data.status,to=input.status??from??'needed';
   const transitions={needed:['needed','draft'],draft:['draft','review'],review:['review','draft','approved'],shared:['accepted','declined']};
   check(!input.sharedAt&&(!old?['needed','draft'].includes(to):(transitions[from]??[]).includes(to)),'proposal status');
   if(!input.status)raw={...input,status:to};
   if(old?.data.status==='declined')fail('Create a revision',409);
   if(['approved','shared','accepted'].includes(old?.data.status)){
    check(old.data.status==='shared'&&['accepted','declined'].includes(input.status)&&Object.keys(input).every(k=>k==='status'),'create a revision');
    raw={...old.data,status:input.status};
   }
  }
 }
 const d=validate(kind,raw,restore||p.reviewed);
 if(old)check((d.propertyId??null)===old.propertyId&&(d.collaborationId??null)===old.collaborationId,'parent change');
 function parent(id,k){
  const r=records.get(id);
  check(r?.kind===k&&!r.archived&&(k==='property'||r.propertyId===d.propertyId),k+' link');return r;
 }
 if(kind!=='property')parent(d.propertyId,'property');
 if(d.collaborationId||['proposal','stay','deliverable'].includes(kind))parent(d.collaborationId,'collaboration');
 const contactId=d.contactId||records.get(d.collaborationId)?.data.contactId;
 const contact=contactId&&parent(contactId,'contact');
 if(d.type==='draft'&&contact?.data.eligibility==='do_not_contact')fail('Do not contact',409);
 if(d.previousProposalId){
  const prev=parent(d.previousProposalId,'proposal');
  check(prev.collaborationId===d.collaborationId&&(!old||old.data.previousProposalId===prev.id),'revision');
 }
 if(d.assignee&&!await tx.prepare('SELECT users.id FROM users JOIN members ON users.id=members.user_id WHERE members.space_id=? AND users.username=?').get(s.id,d.assignee))fail('Unknown member');
 if(['confirmed','stay_scheduled'].includes(d.stage))check(d.termsStatus==='agreed'&&d.terms&&d.confirmedStart&&d.confirmedEnd,'confirmed dates and terms');
 if(kind==='stay'&&d.status==='confirmed'){
  const agreement=records.get(d.collaborationId).data;
  check(agreement.termsStatus==='agreed'&&agreement.terms,'agreed terms');
 }
 if(kind==='stay'&&d.status==='confirmed'&&p.confirmConflict!==true&&active.some(r=>r.kind==='stay'&&r.id!==recordId&&r.data.status==='confirmed'&&d.start<=r.data.end&&d.end>=r.data.start))fail('Confirm overlapping stay',409);
 if(['manual_sent','follow_up_sent'].includes(d.type)){
  check(p.sentConfirmed===true&&d.direction==='outbound','sent confirmation');
  if(contact?.data.eligibility==='do_not_contact')check(d.historical===true&&d.reason?.length>=3,'do_not_contact — historical reason required');
  if(p.confirmRecent!==true&&active.some(r=>r.kind==='activity'&&r.propertyId===d.propertyId&&['manual_sent','follow_up_sent'].includes(r.data.type)&&Math.abs(Date.parse(r.data.occurredAt)-Date.parse(d.occurredAt))<86400000))fail('Confirm recent message log',409);
 }
 const result=await write(kind,d,correction?null:old);
 if(kind==='property'){
  const key=v=>{if(!v)return '';const u=new URL(v);u.hash='';for(const k of [...u.searchParams.keys()])if(/^(utm_|fbclid|gclid)/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.href};
  const normalize=v=>String(v||'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const match=active.find(x=>x.kind==='property'&&x.id!==result.id&&
   (d.website&&key(d.website)===key(x.data.website)||normalize(d.country)===normalize(x.data.country)&&normalize(d.locality)===normalize(x.data.locality)&&normalize(d.title).slice(0,12)===normalize(x.data.title).slice(0,12)));
  if(match)result.warning='Possible duplicate · '+match.data.title;
 }
 if(log)result.activity=await write('activity',{...log,propertyId:d.propertyId,collaborationId:advance?old.id:d.collaborationId,occurredAt:d.sharedAt??timestamp,timezone:'UTC',direction:advance?'internal':'outbound',channel:'other'});
 return result;
}
