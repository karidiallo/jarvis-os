import {createHmac,createHash,randomUUID,randomBytes} from 'node:crypto';
const key=randomBytes(32);
const sign=x=>createHmac('sha256',key).update(JSON.stringify(x)).digest('hex');
const fail=message=>{throw Object.assign(Error(message),{status:409})};
const fields=['goals','offer','markets'];
const questions={goals:'What outcome would make this project a success?',offer:'What product or service are you offering?',markets:'Who should benefit, and where?'};
const response=(summary,rows=[],draft=null)=>({id:'setup',summary,rows,draft});
export function executive({uid,s,rows,profile,actor,team,p,saved}){
 const versions=rows.map(r=>[r.id,r.version]).sort((a,b)=>a[0].localeCompare(b[0]));
 const scope=[uid,s.id,s.role,s.name,versions,team.map(m=>[m.username,m.role])];
 const q=typeof p.question==='string'?p.question.trim():'';
 const revision=createHash('sha256').update(JSON.stringify(scope)).digest('hex');
 if(p.action==='resume'){
  if(!saved||saved.updated<Date.now()-604800000||saved.revision!==revision)fail('No current setup draft. Start setup again.');
  const d={...saved,expires:Date.now()+900000};
  return response(d.next?questions[d.next]:'Review the resumed plan before approval.',d.lines||Object.entries(d.values).map(([k,v])=>k+' · '+v),{...d,token:sign([scope,d])});
 }
 let d={id:randomUUID(),revision,updated:Date.now(),expires:Date.now()+900000,owner:actor,values:{}};
 if(p.draft){
  const {token,...data}=p.draft;
  if(!saved||JSON.stringify(data)!==JSON.stringify(saved)||data.expires<Date.now()||sign([scope,data])!==token)fail('Plan expired or workspace changed. Start again.');
  d=data;
  if(p.action==='apply'){
   if(!d.plan)fail('Complete the plan first.');
   return d.plan;
  }
  if(/^(cancel|discard|reject|stop)( plan)?[.!]?$/i.test(q))return response('Draft discarded.');
  const assign=q.match(/^(?:actually,? )?(?:assign (?:it|this|the plan)|give that) to (.+?)[.!]?$/i);
  if(assign){
   const matches=team.filter(m=>[m.username,m.name].some(v=>v?.toLowerCase()===assign[1].toLowerCase()));
   if(matches.length!==1)return response('Use a unique workspace username.',[],p.draft);
   d.owner=matches[0].username;
  }else if(d.next){
   if(!q||q.length>140||/^(?:yes|ok|do that|yes, do that|no)[.!]?$/i.test(q)||q.endsWith('?'))return response(questions[d.next]+' Use up to 140 characters.',[],p.draft);
   d.values[d.next]=q;
  }else return response('Use the approval button for the exact plan, reassign it or discard it.',d.lines,p.draft);
 }else{
  if(p.action==='apply')fail('No proposal');
  if(/^(?:i want to|we need to|our goal is|help me (?:finish|launch|acquire)) /i.test(q)&&q.length<=140)d.objective=q;
 }
 const signed=()=>{d.updated=Date.now();return {...d,token:sign([scope,d])}};
 if(d.objective&&!profile?.goals)d.values.goals=d.objective;
 d.next=fields.find(k=>!profile?.[k]&&!d.values[k])||null;
 if(d.next)return response(questions[d.next],Object.entries(d.values).map(([k,v])=>k+' · '+v),signed());
 const info={...profile,...d.values},goal=d.objective||info.goals;
 const title=goal.slice(0,140);
 if(rows.some(r=>r.kind==='project'&&r.title.toLowerCase()===title.toLowerCase()))return response('This project already exists. Review its open tasks before adding another plan.');
 const sales=/client|customer|revenue|prospect|sales|sell|money/i.test(goal);
 const stages=sales?[
  ['Define qualification criteria for '+info.markets,20,'Write down fit and exclusion criteria.'],
  ['Shortlist three prospects for '+info.offer,45,'Use the criteria and record public evidence in CRM.'],
  ['Review the shortlist and draft one offer',30,'Check the evidence. Keep outreach pending approval.']
 ]:[
  ['Define acceptance criteria for '+title,20,'Document what a successful delivery looks like.'],
  ['Prepare a first version of '+info.offer,60,'Check the acceptance criteria and record blockers.'],
  ['Review delivery for '+info.markets,30,'Compare with the objective and decide the next iteration.']
 ];
 let date;try{date=new Intl.DateTimeFormat('sv-SE',{timeZone:p.zone||'UTC'}).format(new Date())}catch{date=new Date().toISOString().slice(0,10)}
 const project={title,status:'planned',details:'Objective: '+goal+'\nOffer: '+info.offer+'\nMarket: '+info.markets};
 const tasks=stages.map(([label,min,detail],i)=>({title:(i+1+'. '+label).slice(0,150),details:(i?'After milestone '+i+'. ':'')+detail+' Estimate '+min+' min.',status:'todo',assignee:d.owner,due:new Date(Date.parse(date)+86400000*i).toISOString().slice(0,10)}));
 d.plan={project,tasks,values:d.values};
 d.lines=[...Object.entries(d.values).map(([k,v])=>'Set '+k+' · '+v),'Project · '+project.title,project.details,...tasks.map(t=>t.due+' · '+t.assignee+' · '+t.title+'\n'+t.details)];
 return response('Review one planned project and three linked tasks. Deadlines are suggestions. Nothing has been saved.',d.lines,signed());
}
