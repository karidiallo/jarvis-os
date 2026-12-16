(()=>{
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

const views={ugc_properties:'property',ugc_collaborations:'collaboration',ugc_outreach:'activity',ugc_proposals:'proposal',ugc_content:'deliverable',ugc_travel:'stay'};
let ctx,root,controller,generation=0;
function resize41(){if(root)root.style.setProperty('--viewport41',(window.visualViewport?.height||innerHeight)+'px')}
function unmount(){window.visualViewport?.removeEventListener('resize',resize41);controller?.abort();generation++;ctx=null;root=null}
function el(tag,parent,text){
 const n=document.createElement(tag);if(text!=null)n.textContent=text;parent.append(n);return n;
}
function button(parent,label,fn){
 const b=el('button',parent,label);b.type='button';b.onclick=()=>run(fn);return b;
}
async function run(fn){
 const token=generation,c=ctx;
 try{const pending=fn(),started=generation;try{await pending}catch(e){throw Object.assign(e,{viewGeneration:e.viewGeneration??started})}}catch(e){
  if((e.viewGeneration??token)!==generation||c!==ctx||!ctx?.isCurrent()||e.name==='AbortError')return;
  root.querySelectorAll('p').forEach(n=>{if(n.textContent==='Loading…')n.remove()});
  const alert=el('div',root,e.message);alert.setAttribute('role','alert');
  if(e.status===409){
   button(alert,'Copy draft',()=>navigator.clipboard.writeText(JSON.stringify(root.querySelector('form')?.draft41?.()??{})));
   button(alert,'Reload',refresh);
  }
  if(e.status!==409)button(alert,'Retry',refresh);
  alert.scrollIntoView({block:'nearest'});
 }
}
function begin(title){
 controller?.abort();controller=new AbortController();generation++;root.replaceChildren();delete root.dataset.listKind;
 const h=el('div',root);h.className='ugc41-toolbar';el('h2',h,title);
 if(ctx.space.type!=='ugc_travel')for(const k of Object.keys(fields))button(h,k,()=>list(k));
 return h;
}
async function api(path,p){
 const token=generation,c=ctx;
 let r;try{r=await c.api('/api/spaces/'+path,p,controller.signal)}catch(e){throw Object.assign(e,{viewGeneration:token})}
 if(token!==generation||!c.isCurrent())throw Object.assign(Error('Workspace changed'),{viewGeneration:token});
 return r;
}
const query=(kind,params={})=>api('ugc/query',{id:ctx.space.id,kind,...params});
const readOnly=()=>ctx.space.type!=='ugc_travel'||ctx.space.role==='viewer';
async function all(kind,params={}){
 let cursor,out=[];do{const r=await query(kind,{...params,limit:100,cursor});out.push(...r.items);cursor=r.nextCursor}while(cursor);return out;
}
const title=r=>r.data.title||[r.data.occurredAt,r.data.channel,r.data.type,r.data.body?.slice(0,100)].join(' · ');
function row(parent,r){
 const n=el('article',parent),d=r.data;
 button(n,title(r),()=>openRecord(r.kind,r.id));
 el('small',n,[r.lastActivity,r.nextDue,r.propertyLabel,d.propertyType,d.country,d.region,d.locality,d.type,d.stage||d.status,d.assignee,d.nextAction,d.due,d.start,d.end,r.kind==='activity'?r.actorName:''].filter(Boolean).join(' · '));
}
async function overview(){
 begin('Workspace overview');
 const loading=el('p',root,'Loading…'),r=await api(ctx.space.id+'/ugc');loading.remove();
 const nav=el('nav',root);
 button(nav,'Follow-ups due · '+r.counts.followups,due);
 button(nav,'Proposals needed · '+r.counts.proposals,()=>list('proposal',{subset:'needed'}));
 button(nav,'Awaiting reply · '+r.counts.awaiting,()=>list('collaboration',{subset:'awaiting'}));
 button(nav,'Confirmed stays · '+r.counts.stays,()=>list('stay',{status:'confirmed',subset:'future'}));
 el('h3',root,'Due next');for(const t of r.agenda.slice(0,5))button(root,t.title+' '+(t.due||''),()=>ctx.onTask(t.id));
 el('h3',root,'Upcoming stays');for(const t of r.upcoming)button(root,t.start+' '+t.title,()=>openRecord('stay',t.id));
}
async function due(){
 button(begin('Follow-ups due'),'All',()=>list('activity'));
 const r=await api(ctx.space.id+'/ugc');
 for(const t of r.agenda)if(t.purpose==='follow_up'&&t.due&&t.due<=new Date().toISOString().slice(0,10))button(root,t.due+' '+t.title,()=>ctx.onTask(t.id));
}
async function csv(params){
 const rows=await all('activity',params);
 const columns=['id','createdBy',...fields.activity.split(' ')];
 const quote=v=>'"'+String(v??'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/^(\s*[=+@-])/,"'$1").replaceAll('"','""')+'"';
 const file=new Blob([[columns,...rows.map(r=>columns.map(k=>r[k]??r.data[k]))].map(line=>line.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const a=el('a',root);a.download='activities.csv';a.href=URL.createObjectURL(file);a.click();URL.revokeObjectURL(a.href);a.remove();
}
function control(f,k,options,v='',type='text'){
 const l=el('label',f,k.replace(/[A-Z]/g,m=>' '+m.toLowerCase()));
 const n=el(options?'select':type==='textarea'?'textarea':'input',l);
 if(options)for(const option of [['','—'],...options]){
  const [id,name]=Array.isArray(option)?option:[option,option];el('option',n,name).value=id;
 }
 else if(type!=='textarea')n.type=type;
 n.name=k;n.value=v??'';return n;
}
const opts=(kind,k)=>choices[k==='status'||k==='type'?kind:k]?.split(' ');
const board={Discovery:stages.slice(0,3),Contacted:stages.slice(3,5),Proposal:stages.slice(5,8),Negotiation:['negotiation'],Confirmed:stages.slice(9,11),Delivery:stages.slice(11,14),Closed:stages.slice(14)};
async function list(kind,filter={},cursor=null,where={}){
 const h=begin(kind);
 root.dataset.listKind=kind;
 if(!readOnly())button(h,'New '+kind,()=>openNew(kind,where));
 const params={filter,cursor,...where};
 if(kind==='activity'){
  button(h,'All',()=>list(kind));button(h,'Follow-ups due',due);button(h,'Awaiting reply',()=>list('collaboration',{subset:'awaiting'}));
  button(h,'Export CSV',()=>csv(params));
 }
 const f=el('form',root);f.className='filters41';
 const keys={property:['propertyType','status','priority','assignee'],activity:['channel','direction','type','assignee'],collaboration:['stage','assignee'],proposal:['status','assignee'],deliverable:['due','assignee'],stay:['status']};
 for(const k of ['search',...keys[kind]||[]])control(f,k,opts(kind,k),filter[k]);
 if(kind==='activity')control(f,'propertyId',(await all('property')).map(r=>[r.id,title(r)]),where.propertyId);
 el('button',f,'Filter');button(f,filter.archived?'Active':'Archived',()=>list(kind,{...filter,archived:!filter.archived},null,where));
 f.onsubmit=e=>{e.preventDefault();const {propertyId,...values}=Object.fromEntries(new FormData(f));run(()=>list(kind,{...filter,...values},null,{...where,...(kind==='activity'?{propertyId}: {})}))};
 const loading=el('p',root,'Loading…');
 let r,ordered;
 if(kind==='activity'||kind==='stay'){
  ordered=await all(kind,{filter,...where});
  ordered.sort(kind==='activity'?(a,b)=>Date.parse(b.data.occurredAt)-Date.parse(a.data.occurredAt):(a,b)=>a.data.start.localeCompare(b.data.start));
  const offset=cursor||0;
  r={items:ordered.slice(offset,offset+50),total:ordered.length,nextCursor:ordered.length>offset+50?offset+50:null};
 }else r=await query(kind,params);
 loading.remove();
 if(!r.total)el('p',root,kind==='property'&&!readOnly()?'Add your first property':'No matching records');
 if(kind==='stay'){
  const deadlines=(await Promise.all(['proposal','deliverable','collaboration'].map(k=>all(k)))).flat().filter(x=>x.data.due).sort((a,b)=>a.data.due.localeCompare(b.data.due));
  r.items.sort((a,b)=>a.data.start.localeCompare(b.data.start));
  const calendarItems=ordered;
  const month=control(root,'month',null,new Date().toISOString().slice(0,7),'month'),grid=el('div',root);grid.className='month41';
  (month.onchange=()=>{
   grid.replaceChildren();if(!month.value)return;
   for(let i=1;i<=31;i++){
    const date=month.value+'-'+String(i).padStart(2,'0');
    if(new Date(date).getUTCDate()!==i)break;
    const day=el('div',grid,i);day.dataset.date=date;if(i===1)day.style.gridColumnStart=1+(new Date(date).getUTCDay()+6)%7;
    for(const x of deadlines)if(x.data.due===date)button(day,title(x),()=>openRecord(x.kind,x.id));
    for(const x of calendarItems)if(x.data.start<=date&&date<=x.data.end)button(day,x.data.status+' '+title(x),()=>openRecord(kind,x.id));
   }
  })();
  el("h3",root,"Deadlines");for(const x of deadlines)row(root,x);el("h3",root,"Stays");
 }
 if(['collaboration','proposal'].includes(kind)){
  const columns=el('div',root);columns.className='board41';
  for(const [name,values] of Object.entries(kind==='collaboration'?board:Object.fromEntries(choices.proposal.split(' ').map(k=>[k,[k]])))){
   const col=el('section',columns);el('h3',col,name);
   for(const item of r.items)if(values.includes(item.data.stage||item.data.status))row(col,item);
  }
 }else for(const item of r.items)row(root,item);
 if(cursor)button(root,'First page',()=>list(kind,filter,null,where));
 if(r.nextCursor)button(root,'Next page',()=>list(kind,filter,r.nextCursor,where));
}
function mutation(kind,r,action,data,extra={},requestId=crypto.randomUUID()){
 return api('ugc',{id:ctx.space.id,kind,action,requestId,recordId:r?.id,version:r?.version,data,...extra});
}
async function openRecord(kind,id){
 const retain=root.dataset.listKind===kind&&innerWidth>960;
 const previous=retain?[...root.children].filter(n=>!n.classList.contains('rail41')):[];
 const h=begin(kind);button(h,'Back',()=>list(kind));
 if(retain){
  const rail=el('aside',root);rail.className='rail41';rail.append(...previous);
  root.prepend(rail);
 }
 const r=(await query(kind,{recordId:id})).items[0];if(!r)throw Error('Record unavailable');
 const d=r.data,drawer=el('section',root);drawer.className='drawer41';el('h3',drawer,title(r));
 for(const [k,v] of Object.entries(d)){
  if(v==null)continue;
  if(['website','instagram','documentUrl','outputUrl','sourceUrl','evidenceUrl'].includes(k)){
   const link=el('a',drawer,k);link.href=v;link.target='_blank';link.rel='noopener noreferrer';
  }else el('p',drawer,k+' · '+(Array.isArray(v)?JSON.stringify(v,null,2):v));
 }
 if(kind==='proposal'){
  const versions=await all('proposal',{collaborationId:r.collaborationId});
  const chain=new Set([id]);let parent=d.previousProposalId;
  while(parent&&!chain.has(parent)){chain.add(parent);parent=versions.find(v=>v.id===parent)?.data.previousProposalId}
  for(const v of [...versions].reverse())if(chain.has(v.data.previousProposalId))chain.add(v.id);
  el('h3',drawer,'Versions');
  for(const v of versions.filter(x=>chain.has(x.id)))button(drawer,title(v)+' · '+v.data.status+' · '+new Date(v.created).toLocaleDateString(),()=>openRecord(kind,v.id));
 }
 if(r.propertyId)button(drawer,'Property',()=>openRecord('property',r.propertyId));
 if(r.collaborationId)button(drawer,'Collaboration',()=>openRecord('collaboration',r.collaborationId));
 const preset={propertyId:kind==='property'?id:r.propertyId,collaborationId:kind==='collaboration'?id:r.collaborationId};
 async function act(a,data={}){
  await mutation(kind,r,a,data);await openRecord(kind,id);
 }
 if(!readOnly()){
  if(kind!=='activity')button(drawer,r.archived?'Restore':'Archive',()=>act(r.archived?'restore':'archive'));
  if(!r.archived){
   if(kind==='activity')button(drawer,'Add correction',()=>editor(kind,{...preset,type:'correction'},r));
   else if(kind!=='proposal'||!['approved','shared','accepted','declined','superseded'].includes(d.status))button(drawer,'Edit',()=>editor(kind,d,r));
   if(kind==='property'||kind==='collaboration')button(drawer,'Log outreach',()=>openNew('activity',preset));
   if(kind==='collaboration'){
    const stage=control(drawer,'stage',stages,d.stage),reason=control(drawer,'reason');
    button(drawer,'Change stage',()=>act('advance_stage',{stage:stage.value,reason:reason.value,override:stage.value==='completed'&&d.stage!=='delivered'&&confirm('Complete without delivery?')}));
   }
   if(kind==='proposal'){
    button(drawer,'Copy draft',()=>navigator.clipboard.writeText([d.brief,d.creativeDirection,d.deliverables].join('\n')));
    button(drawer,'New revision',()=>openNew(kind,{...d,status:'draft',sharedAt:undefined,previousProposalId:id,templateVersion:(d.templateVersion||1)+1}));
    
    if(d.status==='approved')button(drawer,'Mark shared',()=>confirm('I have shared this proposal')&&act('mark_proposal_shared',{confirmed:true,sharedAt:new Date().toISOString()}));
    if(d.status==='shared'){button(drawer,'Accepted',()=>act('save',{status:'accepted'}));button(drawer,'Declined',()=>act('save',{status:'declined'}))}
   }
   if(d.eligibility!=='do_not_contact')button(drawer,'Add follow-up task',()=>followup(r));
   if(ctx.tasks.length){
    const select=control(drawer,'task',ctx.tasks.map(t=>[t.id,t.title])),purpose=control(drawer,'purpose',['follow_up','proposal','deliverable','stay','other'],'other');
    button(drawer,'Link existing task',()=>act('link_task',{taskId:select.value,purpose:purpose.value}));
   }
  }
 }
 if(kind==='property'||kind==='collaboration'){
  const where=kind==='property'?{propertyId:id}:{collaborationId:id};
  for(const k of kind==='property'?['contact','collaboration','activity','proposal']:['activity','proposal','deliverable','stay']){
   const section=el('section',root);button(section,k+' →',()=>list(k,{},null,where));
   if(!readOnly()&&!r.archived)button(section,'New '+k,()=>openNew(k,preset));
   for(const x of (await query(k,{...where,limit:5})).items)row(section,x);
  }
 }
}
function followup(r){
 button(begin('Follow-up'),'Back',()=>openRecord(r.kind,r.id));
 const f=el('form',root);control(f,'title',null,r.data.nextAction||'');control(f,'due',null,r.data.nextActionDue||r.data.due,'date');
 control(f,'assignee',ctx.members.map(m=>m.username),r.data.assignee);control(f,'priority',choices.priority.split(' '),'normal');
 el('button',f,'Add task');f.onsubmit=e=>{e.preventDefault();run(async()=>{
  const data={...Object.fromEntries(new FormData(f)),purpose:'follow_up'};
  let t=await mutation(r.kind,r,'create_followup',data);
  if(t.data?.status==='done'&&confirm('Reopen existing task?'))t=await mutation(r.kind,r,'create_followup',{...data,reopen:true,taskVersion:t.version});
  ctx.onTask(t.id);
 })};
}

function collection(form,k,values){
 const section=el('fieldset',form);el('legend',section,k==='referenceLinks'?'References':k==='sources'?'Sources':'Tags');
 const rows=el('div',section),entries=[];
 const add=initial=>{
  if(entries.length>=12)return;
  const row=el('section',rows),controls={};
  const field=(name,v,options,type)=>{const n=control(row,name,options,v,type);n.removeAttribute('name');controls[name]=n;return n};
  if(k==='tags')field('tag',initial||'').maxLength=40;
  else{
   field('url',initial?.url||'',null,'url').required=true;
   if(k==='sources'){
    field('title',initial?.title||'').maxLength=200;
    field('method',initial?.method||'manual',['manual','search_result']);
    field('checkedAt',initial?.checkedAt||new Date().toISOString());
    field('status',initial?.status||'unverified',['unverified','human_verified']);
   }else field('licensing',initial?.licensing||'unknown',['unknown','owned','licensed']);
  }
  entries.push(controls);
  button(row,'Remove',()=>{entries.splice(entries.indexOf(controls),1);row.remove()});
 };
 values.forEach(add);button(section,'Add '+({sources:'source',referenceLinks:'reference',tags:'tag'})[k],()=>add());
 return ()=>entries.map(item=>k==='tags'?item.tag.value:Object.fromEntries(Object.entries(item).map(([field,n])=>[field,n.value])));
}
async function editor(kind,preset={},r){
 const h=begin((r?'Edit ':'New ')+kind);button(h,'Back',()=>r?openRecord(kind,r.id):list(kind));
 const form=el('form',root);form.className='drawer41';
 const defaults={timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,occurredAt:new Date().toISOString(),templateVersion:1,quantity:1,priority:'normal',eligibility:'unknown',...preset};
 const relations={propertyId:'property',contactId:'contact',collaborationId:'collaboration'};
 const collections={},arrays=['sources','referenceLinks','tags'],numbers=['quantity','amountMinor','templateVersion','proposedNights'];
 for(const key of fields[kind].split(' ')){
  if(['stage','sharedAt','correctedActivityId','previousProposalId','historical'].includes(key))continue;
  let options=opts(kind,key),value=defaults[key];
  if(key==='assignee')options=ctx.members.map(m=>m.username);
  if(relations[key])options=(await all(relations[key])).map(x=>[x.id,title(x)+(x.data.eligibility==='do_not_contact'?' · Do not contact':'')]);
  if(kind==='activity'&&key==='type')options=r?['correction']:options.slice(0,6);
  if(kind==='proposal'&&key==='status')options=r?({needed:['needed','draft'],draft:['draft','review'],review:['review','draft','approved']}[r.data.status]||[]):['needed','draft'];
  const type=arrays.includes(key)||'description notes terms body shotList brief logistics creativeDirection deliverables'.split(' ').includes(key)?'textarea':numbers.includes(key)?'number':/Start$|End$|Due$|^(start|end|due)$/.test(key)?'date':/Url$|^(website|instagram)$/.test(key)?'url':'text';
  if(arrays.includes(key)){collections[key]=collection(form,key,value||[]);continue}
  const input=control(form,key,options,value,type);
  if(key==='title')input.maxLength=150;
  if((['country','title','occurredAt','timezone','body','propertyId'].includes(key)||kind==='collaboration'&&key==='type'||kind==='proposal'&&['kind','collaborationId','status'].includes(key)||kind==='property'&&key==='propertyType'))input.required=true;
  if(key==='contactId')input.onchange=()=>{
   const suppressed=input.selectedOptions[0]?.textContent.includes('Do not contact');
   if(suppressed)el('p',form,'Do not contact. Record historical facts only and give a reason.').setAttribute('role','alert');
  };
 }
 const checks={};
 function check(k,label){const l=el('label',form,label);checks[k]=el('input',l);checks[k].type='checkbox'}
 if(kind==='property')check('reviewed','I reviewed sources marked human verified');
 if(kind==='activity'){
  check('sentConfirmed','I have actually sent this message');check('historical','Historical fact only — reason required for suppressed contacts');check('confirmRecent','Confirm recent message log');
 }
 if(kind==='stay')check('confirmConflict','Confirm overlapping dates');
 const save=el('button',form,'Save');save.className='save41';
 let key,last;
 form.draft41=()=>({...Object.fromEntries(new FormData(form)),...Object.fromEntries(Object.entries(collections).map(([k,read])=>[k,read()]))});
 form.onsubmit=e=>{e.preventDefault();run(async()=>{
  const data=Object.fromEntries(new FormData(form)),extra=Object.fromEntries(Object.entries(checks).map(([k,n])=>[k,n.checked]));
  for(const [k,read] of Object.entries(collections))data[k]=read();
  for(const k of numbers)if(data[k])data[k]=Number(data[k]);
  if(preset.previousProposalId)data.previousProposalId=preset.previousProposalId;
  if(extra.historical)data.historical=true;
  const signature=JSON.stringify([data,extra]);if(last!==signature){key=crypto.randomUUID();last=signature}
  save.disabled=true;
  try{
   const result=await mutation(kind,r,kind==='activity'?r?'correct_activity':'activity':'save',data,extra,key);
   if(result.warning)alert(result.warning);
   await openRecord(kind,result.id);
  }finally{save.disabled=false}
 })};
}
function openNew(kind,preset={}){if(!readOnly())return run(()=>editor(kind,preset))}
async function team(search){
 const c=ctx,token=generation,valid=()=>token===generation&&c.isCurrent();
 if(!window.JarvisTeam29||!window.JarvisSession.team29){el('p',root,'Team unavailable');return}
 const form=el('form',root),out=el('section',root);
 async function request(p){
  const r=await JarvisTeam29.request(c.space.id,p);if(!valid())return;
  out.replaceChildren();c.teamPanel(out,r,c.space.id,valid);
 }
 if(!readOnly()){
  if(search){
   control(form,'country');control(form,'destination');control(form,'propertyType',['villa','hotel','resort','guesthouse']);
  }else{
   control(form,'specialist',['MARLON','LEO','JACKIE'],'MARLON');control(form,'objective');
   control(form,'propertyId',(await all('property')).map(r=>[r.id,title(r)]));
   control(form,'contactId',(await all('contact')).filter(r=>r.data.eligibility!=='do_not_contact').map(r=>[r.id,title(r)]));
   control(form,'offer');control(form,'portfolio');
  }
  el('button',form,search?'Preview SCOUT search':'Preview mission');
  form.onsubmit=e=>{e.preventDefault();const p=Object.fromEntries(new FormData(form));
   run(()=>request(search?{action:'preview',mission:{...p,kind:'ugc_discovery'}}:{action:'preview',...p,question:p.specialist+' '+p.objective}))};
 }
 await request({action:'status'});
}
async function discovery(){
 begin('Discovery');
 const r=await api(ctx.space.id+'/ugc');
 if(!r.readOnly){
  const f=el('form',root);for(const k of ['title','country','website'])control(f,k,null,'',k==='website'?'url':'text');
  el('button',f,'Add to properties');f.onsubmit=e=>{e.preventDefault();const p=Object.fromEntries(new FormData(f));openNew('property',{...p,sources:p.website?[{title:p.title,url:p.website,method:'manual',status:'unverified',checkedAt:new Date().toISOString()}]:[]})};
 }
 if(r.provider.search==='not_configured')el('p',root,'Search not connected · Connect search provider later');else await team(true);
}
function refresh(){return run(async()=>{
 if(ctx.tab==='ugc_discovery')return discovery();
 if(ctx.tab==='ugc_team'){begin('AI Workforce');return team(false)}
 if(views[ctx.tab])return list(views[ctx.tab]);return overview();
})}
function mount(container,context){unmount();root=container;ctx=context;resize41();window.visualViewport?.addEventListener('resize',resize41);refresh()}
window.JarvisUGC41={mount,unmount,refresh,openRecord:(k,id)=>run(()=>openRecord(k,id)),openNew};
})();
