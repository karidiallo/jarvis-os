/* SARGULIS: pure domain operations. No DOM, network, or mutable UI globals. */
(function(root){'use strict';
const api=root.Sargulis || (typeof require==='function'?require('./schema.js'):null);
const dayKey=d=>{d=new Date(d);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
function pauseTimer(timer,now=Date.now()){if(timer.start!=null){const start=Number(timer.start),end=Math.max(start,now);if(Number.isFinite(start)&&Number.isFinite(end)&&end>start){(timer.segments ||= []).push({start,end});timer.acc=(Number(timer.acc)||0)+(end-start)/1000;}timer.start=null;}return timer;}
function completeTimer(timer,now=Date.now()){
  if(!timer)return [];let t=api.clone(timer);pauseTimer(t,now);let map=new Map(),sessionId=t.id||api.uuid(),known=0;
  const add=(date,sec,segment)=>{if(!(sec>0))return;let row=map.get(date);if(!row){row={id:api.uuid(),sessionId,title:t.title||'Focus',ws:t.ws||'Personal',taskId:t.taskId||null,projectId:t.projectId||null,goalId:t.goalId||null,dealId:t.dealId||null,sec:0,date,source:'timer',segments:[]};map.set(date,row);}row.sec+=sec;if(segment){row.segments.push(segment);row.startedAt=row.segments[0].start;row.endedAt=segment.end;}};
  const segments=(t.segments||[]).filter(s=>Number.isFinite(s.start)&&Number.isFinite(s.end)&&s.end>s.start).sort((a,b)=>a.start-b.start);let last=-Infinity;
  for(const s of segments){let cur=Math.max(s.start,last);while(cur<s.end){const d=new Date(cur),boundary=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1).getTime(),end=Math.min(s.end,boundary);if(!(end>cur))break;const sec=(end-cur)/1000;add(dayKey(cur),sec,{start:new Date(cur).toISOString(),end:new Date(end).toISOString()});known+=sec;cur=end;}last=Math.max(last,s.end);}
  // Pre-SARGULIS timers did not retain paused intervals. Preserve their duration without fabricating historical timestamps.
  const unknown=Math.max(0,(Number(t.acc)||0)-known);if(unknown>0.001){const key=dayKey(now);add(key,unknown);map.get(key).legacyApproximate=true;}
  return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
function linkOptions(s,ws,kind){const key=api.canonicalKey(ws);if(kind==='projectId')return key==='Personal'?[]:(s.companyRecords116?.[key]?.Projects||[]).filter(x=>!x.archived);if(kind==='goalId')return key==='Personal'?(s.life?.Goals||[]):[];if(kind==='dealId')return (s.crm103||[]).filter(x=>api.matchesWorkspace(x,key)&&!x.archived);return [];}
function validLinks(s,ws,values){const out={};for(const k of ['projectId','goalId','dealId']){const id=values[k];out[k]=id&&linkOptions(s,ws,k).some(x=>String(x.id)===String(id))?String(id):null;}return out;}
function signals(s,scope,date){let out=[];for(const t of s.tasks||[])if(scope(t)&&t.status!=='done'&&t.due&&t.due<date)out.push({kind:'task',id:t.id,title:t.title,reason:'Overdue · '+t.due,urgency:'high'});
  for(const d of s.crm103||[])if(scope(d)&&!d.archived&&!['Won','Lost'].includes(d.stage)&&(d.followUp||d.followup)&&String(d.followUp||d.followup)<date)out.push({kind:'deal',id:d.id,title:d.name||d.title||'Lead',reason:'Follow-up overdue · '+(d.followUp||d.followup),urgency:'high'});
  const events=(s.events||[]).filter(e=>scope(e)&&e.date>=date&&e.time&&e.endTime&&e.endTime>e.time).sort((a,b)=>`${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));
  for(let i=0;i<events.length;i++){const a=events[i];for(let j=i+1;j<events.length;j++){const b=events[j];if(a.date!==b.date||b.time>=a.endTime)break;out.push({kind:'event',id:a.id,otherId:b.id,title:a.title+' / '+b.title,reason:'Calendar conflict · '+a.date+' '+b.time,urgency:'normal'});}}
  return out;}
Object.assign(api,{dayKey,pauseTimer,completeTimer,linkOptions,validLinks,signals});if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
