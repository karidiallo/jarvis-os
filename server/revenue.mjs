// Scoped document extensions. Only the workspace transaction may call these handlers.
import {randomUUID,createHash} from 'node:crypto';

const sources=[
 {title:'Community Landscape Services',url:'https://community-landscape.com/',
  observation:'The page shows a construction notice and asks visitors to call for landscaping service.',
  suggestion:'replace the notice with a short service introduction and a prominent tap-to-call link'},
 {title:'Happy Green Services',url:'https://www.happygreenservices.com/hum',
  observation:'The page displays a construction notice above a contact form.',
  suggestion:'replace the temporary message with a short invitation to request a landscaping quote'},
 {title:'e-LectricianS.com',url:'https://www.e-lectricians.com/',segment:'Electrical',
  observation:'Your homepage asks visitors to call during construction. The captured HTML contained no telephone link.',
  suggestion:'add a tap-to-call link beside the existing service information'}
].map(v=>({...v,checked:'2026-12-14',method:'Public page text review · indexed snapshot, recheck before use',confidence:'Page text only'}));
const stages=['Discovered','Qualified','Contacted','Replied','Negotiation','Won','Lost'];
const profileFields=['description','industry','markets','customer','offer','price','currency','language','sales','brand','goals'];
function fail(status,message){throw Object.assign(Error(message),{status});}
function text(value,max=250,required=false){
 if(value==null)value='';
 if(typeof value!=='string'||value.length>max||value.includes('\0')||required&&!value.trim())fail(400,'Check the required fields and lengths');
 return value.trim();
}
function sourceURL(raw){
 let u;
 try{u=new URL(text(raw,500,true));}catch{fail(400,'Enter a public HTTPS page');}
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(u.hostname))fail(400,'Use an HTTPS domain without credentials, query or fragment');
 return u.href;
}
const domain=url=>new URL(url).hostname.replace(/^www\./,'');
const digest=r=>createHash('sha256').update(JSON.stringify([r.id,r.version,r.title,r.url,r.draft,r.contact])).digest('hex');
export function revenueView(rows){
 const items=rows.filter(r=>r.extension==='revenue20');
 return {missionEnabled:!!process.env.JARVIS_MISSION_SOCKET,sources,stages,profileFields,profile:items.find(r=>r.type==='profile')||null,
  leads:items.filter(r=>r.type==='lead').map(r=>({...r,digest:digest(r)}))};
}
export async function revenueAction(tx,s,uid,p,rows,{date,observation,mission}){
 const manager=['owner','admin'].includes(s.role),now=Date.now();
 const {profile,leads}=revenueView(rows);
 const actor=(await tx.prepare('SELECT username FROM users WHERE id=?').get(uid)).username;
 const action=p.action,run=randomUUID();
 let size=rows.reduce((n,r)=>n+r.size,0),count=rows.length;
 async function save(old,values){
  const id=old?.id||randomUUID();
  const receipt={run,action,actor,at:now,...(action==='review'?{decision:values.review.decision,digest:values.review.digest}:{}),version:(old?.version||0)+1};
  const data=JSON.stringify({...values,extension:'revenue20',history:[...(old?.history||[]).slice(-29),receipt]});
  size+=Array.from(data).length-(old?.size||0);
  if(size>1500000||(!old&&++count>500))fail(413,'Workspace storage limit reached');
  if(old){
   if(old.version!==p.version)fail(409,'Record changed. Refresh and retry.');
   await tx.prepare('UPDATE space_records SET data=?,version=version+1,updated=? WHERE space_id=? AND id=? AND version=?').run(data,now,s.id,id,old.version);
  }else await tx.prepare("INSERT INTO space_records(space_id,id,kind,project_id,data,version,created,updated) VALUES(?,?,'document',NULL,?,1,?,?)").run(s.id,id,data,now,now);
  return {id,...receipt};
 }
 if(action==='profile'){
  if(!manager)fail(403,'Manager required');
  if((profile?.version||0)!==p.version)fail(409,'Refresh company profile');
  const fields=Object.fromEntries(profileFields.map(k=>[k,text(p[k],300)]));
  return save(profile,{type:'profile',title:'Company profile',details:'',...fields});
 }
 if(['sprint','capture','catalog'].includes(action)){
  const batch=action==='catalog'?sources.filter(s=>s.url===p.url):action==='sprint'?sources.filter(s=>!s.segment):[{title:text(p.title,120,true),url:sourceURL(p.url),
   observation:text(p.observation,700,true),suggestion:text(p.suggestion,300,true),checked:new Date(now).toISOString(),
   method:'Recorded by @'+actor,confidence:'User supplied · unverified'}];
  if(!batch.length)fail(400,'Unknown catalog source');
  const created=[];
  for(const item of batch){
   if(leads.some(l=>domain(l.url)===domain(item.url)))continue;
   const offer=profile?.offer||'Website Quick Fix';
   const price=profile?.price?[profile.currency,profile.price].filter(Boolean).join(' '):profile?.offer?'':'USD 50';
   const draft='Hello '+item.title+' team,\n\n'+item.observation+' Could we help you '+item.suggestion+'? Our '+offer+(price?' ('+price+', subject to scope)':'')+' could cover this change. Would a short outline be useful?\n\n'+s.name;
   created.push(await save(null,{type:'lead',...item,details:'',offer,price,draft,stage:'Discovered',owner:actor,contact:'',due:'',eligibility:'Unchecked',next:'Recheck source and confirm fit',review:null}));
  }
  return {created,skipped:batch.length-created.length};
 }
 const old=leads.find(l=>l.id===p.recordId);
 if(!old||old.version!==p.version)fail(409,'Refresh opportunity');
 const {id,version,created,updated,kind,projectId,size:bytes,digest:hash,...lead}=old;
 if(action==='mission'&&mission){
  return save(old,{...lead,mission:{...mission,actor,run,revision:version+1}});
 }
 if(action==='check'&&observation){
  const checks=[...(lead.checks||[]).slice(-4),{...observation,run}];
  return save(old,{...lead,checks,review:null});
 }
 if(action==='review'){
  if(!manager)fail(403,'Manager required');
  if(p.digest!==hash||!['Accepted','Rejected'].includes(p.decision)||lead.review?.expires>now)fail(409,'Review changed or already decided');
  return save(old,{...lead,review:{decision:p.decision,actor,at:now,digest:hash,version,expires:now+7*86400000}});
 }
 if(action!=='update'||!stages.includes(p.stage)||!['Unchecked','Do not contact','Needs review'].includes(p.eligibility))fail(400,'Invalid pipeline selection');
 const owner=text(p.owner,40,true);
 if(!await tx.prepare('SELECT users.id FROM users JOIN members ON users.id=members.user_id WHERE members.space_id=? AND users.username=?').get(s.id,owner))fail(400,'Choose a member');
 return save(old,{...lead,stage:p.stage,owner,due:date(p.due),next:text(p.next),contact:text(p.contact),eligibility:p.eligibility,
  details:text(p.details,1500),draft:text(p.draft,2500,true),review:null});
}
