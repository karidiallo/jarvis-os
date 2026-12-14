import {createHash,randomUUID} from 'node:crypto';

const minutes=t=>/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)?Number(t.slice(0,2))*60+Number(t.slice(3)):NaN;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,Number(v)||min));
const list=x=>Array.isArray(x)?x.filter(r=>r&&typeof r==='object'):[];
const personal=t=>(t.ws||t.account||t.company||t.workspaceKey||t.workspace||'Personal')==='Personal';
const label=t=>String(t.title||'').slice(0,100);
const parse=x=>{try{return JSON.parse(x)||{}}catch{return {}}};
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0,32);

export function localTime(now,zone){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',
    day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  return {day:`${p.year}-${p.month}-${p.day}`,minute:+p.hour*60 + +p.minute};
}

// Explicit previews are read-only and never consume notification leases.
export function agenda(entries,now,zone){
 const p=parse(entries['jarvis-voice17']);
 let clock;
 try{clock=localTime(now,p.zone||zone||'UTC');}
 catch{throw Object.assign(Error('Check time zone'),{status:400});}
 const {day,minute}=clock;
 const s=parse(entries['human-sargulis-v1']).state||{};
 const tasks=list(s.tasks).filter(personal).filter(t=>!['everyday','weekly'].includes(t.repeat5));
 const done=new Set(tasks.filter(t=>t.status==='done').map(t=>t.id));
 const open=tasks.filter(t=>t.status!=='done').map(t=>({
  title:label(t),due:/^\d{4}-\d\d-\d\d$/.test(t.due)?t.due:'',
  priority:['p1','p2','p3','p4'].includes(t.priority)?t.priority:'p3',
  blocked:!!t.after16&&!done.has(t.after16),
  estimate:clamp(t.estimate||30,1,480)
 }));
 const due=open.filter(t=>t.due&&t.due<=day);
 const ready=open.filter(t=>!t.blocked).sort((a,b)=>
  String(a.due||'9999').localeCompare(b.due||'9999')||a.priority.localeCompare(b.priority));
 const meetings=list(s.events).filter(e=>personal(e)&&e.date===day&&minutes(e.time)>=minute)
  .sort((a,b)=>minutes(a.time)-minutes(b.time)).map(e=>({time:e.time,title:label(e)}));
 const gap=meetings.length?minutes(meetings[0].time)-minute:null;
 const focus=ready.find(t=>gap===null||t.estimate+5<=gap);
 return {day,zone:p.zone||zone||'UTC',open:open.length,due:due.length,
  dueMinutes:due.reduce((sum,t)=>sum+t.estimate,0),blocked:open.length-ready.length,
  ready:ready.slice(0,8),meetings:meetings.slice(0,6),gap,focus:focus||null,
  prepEnabled:p.meetingPrep===true&&+p.initiative>=2&&!p.skipCalendar&&!p.dnd,
  morning:minutes(p.morning)>=0?p.morning:'',evening:minutes(p.evening)>=0?p.evening:''};
}

export function evaluate(uid,entries,now){
  const p=parse(entries['jarvis-voice17']);
  const level=clamp(p.initiative,0,4);
  const s=parse(entries['human-sargulis-v1']).state||{},daily=s.dailyOS4||{};
  if(!level||p.dnd||daily.focus16)return [];
  let day,minute;
  try{({day,minute}=localTime(now,p.zone))}catch{return []}
  const from=minutes(p.quiet),to=minutes(p.wake);
  if(!Number.isFinite(from+to)||from!==to&&(from<to?minute>=from&&minute<to:minute>=from||minute<to))return [];
  const events=[];
  function add(type,record,priority,minLevel,text,ttl=30){
    if(level<minLevel||p['skip'+type]||ttl<=0)return;
    const id=digest([uid,type,record,day]);
    events.push({id,type,record,day,priority,text:text.slice(0,260),timestamp:now,expires:now+ttl*60000});
  }
  function scheduled(name,time,level,text){
    const age=minute-minutes(time);
    if(age>=0&&age<60)add(name,time,60,level,text,60-age);
  }
  const tasks=list(s.tasks).filter(personal).filter(t=>!['everyday','weekly'].includes(t.repeat5));
  const open=tasks.filter(t=>t.status!=='done').sort((a,b)=>String(a.due||'9999').localeCompare(b.due||'9999'));
  const pending=new Set(open.map(t=>t.id));
  const agenda=list(s.events).filter(e=>personal(e)&&e.date===day).sort((a,b)=>minutes(a.time)-minutes(b.time));
  const goals=list(s.life?.Goals).filter(personal);
  for(const e of agenda){
    const wait=minutes(e.time)-minute;
    if(p.meetingPrep===true&&!p.skipCalendar&&wait>30&&wait<=45)
      add('Preparation',[e.id,e.time],74,2,`Prepare for ${e.time} · ${label(e)}. Check the objective, materials and decision needed.`,wait-30);
    if(wait>=0&&wait<=15)add('Calendar',e.id,wait<=5?95:80,wait<=5?1:2,`${e.time} · ${label(e)}`,wait+1);
  }
  for(const t of open){
    const wait=minutes(t.blocks16?.[day])-minute;
    if(wait>=0&&wait<=10)add('Focus',t.id,85,2,`Focus · ${label(t)} · ${t.blocks16[day]}`,wait+1);
    if(t.due&&t.due<=day)add('Tasks',t.id,t.due<day?78:65,2,`${t.due} · ${label(t)}`);
    else if(pending.has(t.after16))add('Blocked',t.id,35,3,`Blocked · ${label(t)}`);
  }
  for(const g of goals)if(g.progress<100&&(g.due===day||list(g.steps4).some(x=>!x.done&&x.due===day)))
    add('Goals',g.id,69,2,`Goal · ${label(g)}`);
  const last=list(daily.focusHistory16).at(-1);
  if(last?.end<=now&&now-last.end<600000)add('Focus',last.id,70,2,`Focus complete · ${label(last)}`,10-(now-last.end)/60000);
  const next=open.find(t=>!t.after16||tasks.some(b=>b.id===t.after16&&b.status==='done'));
  const intervals=agenda.map(e=>{
    const start=minutes(e.time),end=minutes(e.endTime);
    return {start,end:end>start?end:start+30};
  });
  for(const t of open){
    const start=minutes(t.blocks16?.[day]);
    if(Number.isFinite(start))intervals.push({start,end:start+(Number(t.estimate)||30)});
  }
  const slots=intervals.filter(s=>Number.isFinite(s.start)).sort((a,b)=>a.start-b.start);
  const conflict=slots.some((s,i)=>s.end>1440||i>0&&slots[i-1].end>s.start);
  const warning=conflict?'Check overlapping commitments in Today. ':open.some(t=>t.due&&t.due<=day)&&!open.some(t=>t.blocks16?.[day])?'Due work has no task blocks today. ':'';
  scheduled('Morning',p.morning,2,`${warning}${day} · ${agenda.length} events. ${agenda.slice(0,2).map(e=>e.time+' '+label(e)).join('. ')}. ${open.filter(t=>t.due&&t.due<day).length} overdue. ${next?'Next: '+label(next):''}`);
  const plan=tasks.filter(t=>t.due===day||listIds(daily.plans?.[day]).includes(t.id));
  scheduled('Evening',p.evening,2,`${day} · ${plan.filter(t=>t.status==='done').length} of ${plan.length} planned tasks complete. ${goals.length} goals, ${goals.filter(g=>g.progress>=100).length} reached. ${next?'Prepare: '+label(next):''}`);
  if(p.reminder)scheduled('Reminder',p.remindAt,1,String(p.reminder));
  if(p.immersion){
    scheduled('Lesson',p.lesson,2,`${p.target} · ${p.minutes} min · ${p.mode}`);
    const due=list(p.cards).filter(x=>x.lang===p.target&&x.next<=now);
    if(due.length)add('Review',p.target,35,3,`${due.length} reviews · ${due[0].word}`);
    if(level===4)scheduled('Challenge',p.morning,4,p.target==='fr-FR'?'Bonjour ! Quel est votre programme ?':'¡Buenos días! ¿Qué planes tienes?');
  }
  return events.sort((a,b)=>b.priority-a.priority);
}
function listIds(x){return Array.isArray(x)?x:[]}

// Compare-and-swap is shared by SQLite and PostgreSQL. Never store audio or notification bodies.
export async function initiative(db,uid,entries,p,now=Date.now()){
  if(p.action==='agenda')return agenda(entries,now,typeof p.zone==='string'&&p.zone.length<=70?p.zone:'UTC');
  const key='initiative17',settings=parse(entries['jarvis-voice17']);
  const old=await db.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,key);
  const log=parse(old?.value);
  let result={};
  if(p.action==='history')return {history:Object.values(log).slice(-40).reverse().map(({type,status,at})=>({type,status,at}))};
  if(p.action==='poll'||p.action==='clear'){
    const events=evaluate(uid,entries,now);
    if(!events.length)return {};
    if(p.action==='clear'){
      for(const e of events.slice(0,100))log[e.id]={type:e.type,status:'DISMISSED',at:now,day:e.day};
    }else{
      const history=Object.values(log);
      if(history.some(x=>x.lease>now||x.sent>now-clamp(settings.cooldown,1,240)*60000)||
          history.filter(x=>x.sent&&x.day===events[0].day).length>=clamp(settings.limit,1,24))return {};
      const e=events.find(e=>!log[e.id]||log[e.id].retry<=now);
      if(!e)return {};
      const lease=randomUUID();
      log[e.id]={type:e.type,day:e.day,status:'QUEUED',at:now,lease:now+90000,retry:now+90000,token:lease,expires:e.expires};
      result={event:e,lease};
    }
  }else{
    const x=log[p.id];
    if(!x||!x.token||x.token!==p.lease)return {};
    if(p.action==='delivered'&&x.status==='QUEUED'&&x.lease>now&&x.expires>now){
      delete x.retry;delete x.lease;x.sent=now;x.status='DELIVERED';x.medium=p.spoken?'audio':'text';
    }else if(['ack','dismiss','snooze'].includes(p.action)&&['QUEUED','DELIVERED'].includes(x.status)){
      delete x.token;delete x.lease;delete x.retry;
      x.status={ack:'ACKNOWLEDGED',dismiss:'DISMISSED',snooze:'DEFERRED'}[p.action];
      if(p.action==='snooze')x.retry=now+600000;
    }else return {};
    result={ok:true};
  }
  const raw=JSON.stringify(Object.fromEntries(Object.entries(log).filter(([,x])=>now-x.at<8*86400000).slice(-512)));
  const changed=old?await db.prepare('UPDATE storage SET value=? WHERE user_id=? AND key=? AND value=? RETURNING key')
    .get(raw,uid,key,old.value):await db.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO NOTHING RETURNING key').get(uid,key,raw);
  return changed?result:{};
}
