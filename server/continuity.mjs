const text=(v,n)=>typeof v==='string'?v.slice(0,n).trim():'';
const stop=new Set('what about with this that from have your tell more last time please could would should previous conversation continue discuss project projects status plan today tasks next again chat dalej projekt projekty teraz jakie jest tego temat nasza nasze nasz mój moja ostatnio rozmowa kontynuuj proszę gdzie'.split(' '));
function terms(value){
 return [...new Set(value.toLowerCase().match(/[\p{L}\d]{4,}/gu))].filter(t=>!stop.has(t)).slice(0,20);
}
function records(entries,key,limit){
 try{
  const a=JSON.parse(entries?.[key]);
  return Array.isArray(a)?a.slice(0,limit).filter(v=>typeof v?.id==='string'&&v.id.length<=100):[];
 }catch{return []}
}
export function continuity(entries,id,query){
 if(typeof id!=='string'||!id)return {};
 const chats=records(entries,'jarvis-assistant-history-v1',20);
 const current=chats.find(c=>c.id===id);
 if(!current)return {};
 const folder=records(entries,'jarvis-chat-projects-v1',30).find(p=>p.id===current.projectId);
 if(current.projectId&&!folder)return {};
 const project=folder?{id:folder.id,name:text(folder.name,80),description:text(folder.description,800),objective:text(folder.objective,400),status:text(folder.status,180)}:null;
 const words=terms(query),resume=/^(continue|resume|pick up|where (were|did)|kontynuuj|wróćmy|wrocmy|gdzie sko)/i.test(query);
 const ranked=[];
 for(const chat of chats){
  if(chat.id.startsWith('academy-')||chat.id===id||(chat.projectId||null)!==(current.projectId||null)||!Array.isArray(chat.messages))continue;
  const title=text(chat.title,90);
  const lines=chat.messages.slice(-40).filter(m=>m?.role==='user'&&!m.state)
   .map(m=>text(m.content,360)).filter(t=>t&&!/password|hasło|secret|token|api.key|@|[0-9]{8}/i.test(t));
  const score=t=>words.filter(w=>terms(t).includes(w)).length;
  const selected=[...new Set(lines.reverse())].map(t=>({t,weight:score(t)})).sort((a,b)=>b.weight-a.weight);
  if(!selected.length)continue;
  const match=selected[0].weight+(selected[0].weight?score(title):0);
  if(!match&&!(resume&&!words.length))continue;
  const summary=selected.filter(x=>x.weight||!match).slice(0,2).map(x=>x.t);
  if(!summary.length)continue;
  ranked.push({id:chat.id,summary,match,at:Number.isSafeInteger(chat.lastActiveAt)?chat.lastActiveAt:0});
 }
 ranked.sort((a,b)=>b.match-a.match||b.at-a.at);
 const seen=new Set(),history=[];
 for(const row of ranked.slice(0,resume&&!words.length?1:3)){
  const summary=row.summary.filter(t=>!seen.has(t)&&seen.add(t));
  if(summary.length)history.push({conversationId:row.id,summary,lastActiveAt:row.at});
 }
 return {project,history};
}
