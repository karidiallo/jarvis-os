import assert from 'node:assert/strict';
import {continuity} from './continuity.mjs';
import {selectMemories} from './retrieval.mjs';
const chat=(id,content,projectId='a',lastActiveAt=1)=>({id,projectId,lastActiveAt,messages:[{role:'user',content},{role:'assistant',content:'invented'}]});
export const entries={'jarvis-chat-projects-v1':JSON.stringify([{id:'a',name:'Orion',objective:'First light'}]),
 'jarvis-assistant-history-v1':JSON.stringify([chat('now','Orion current'),chat('old','Orion launch'),chat('new','Orion roadmap','a',2),chat('foreign','Orion forbidden','b'),chat('other','Unrelated weather')])};
const ctx=continuity(entries,'now','Orion');
assert.equal(ctx.history[0].summary[0],'Orion roadmap');
assert.equal(ctx.history.length,2);
assert.equal(continuity(entries,'now','bananas').history.length,0);
assert.deepEqual(continuity(entries,'fake','Orion'),{});
assert.equal(continuity(entries,'now','continue').history.length,1);
const rows=[{content:'ordinary'},{content:'Orion plan',projectId:'a'},{content:'orion PLAN',projectId:'a'},{content:'Orion other',projectId:'b'},{content:'private',status:'pending'}];
assert.deepEqual(selectMemories(rows,'Orion',12,'a').items.map(x=>x.content),['Orion plan','ordinary']);
console.log('PASS: continuity, project filtering, deduplication, relevance and recency');

import {buildContext} from './context.mjs';
entries['human-sargulis-v1']=JSON.stringify({schema:1,state:{tasks:[{title:'Renamed task',projectId:'a'},{title:'Orion unrelated',projectId:'b'},{title:'Unrelated task'}],life:{Goals:[{title:'Orion milestone'}]}}});
const args={user:{id:'u',username:'test'},messages:[{role:'user',content:'Orion'}],conversationId:'now',
 snapshot:async uid=>{assert.equal(uid,'u');return {data:{entries}}},memories:async()=>rows,
 knowledge:async()=>{throw Error('offline')}};
const context=await buildContext(args);
const data=JSON.parse(context[0].content.split('\n').at(-1));
assert.equal(data.activeProject.objective,'First light');
assert.equal(data.activeProject.tasks.length,1);
assert.equal(data.activeProject.tasks[0].title,'Renamed task');
assert.equal(data.activeProject.goals.length,1);
assert.equal(data.priorConversations.length,2);
assert(!JSON.stringify(data).includes('forbidden'));
assert(!JSON.stringify(data).includes('Orion other'));
console.log('PASS: active folder, related goals and tasks, unavailable vault');

assert(context.sources.includes('Active chat project'));
assert(context.sources.includes('Prior conversations · 2'));
assert(!JSON.stringify(context).includes('Prior conversations · 2'));
assert(!JSON.stringify(context.sources).includes('Orion'));

const many=Array.from({length:500},(_,id)=>({id,category:'personal',importance:3,content:'Orion '+id+' '+('sample '.repeat(85))}));
const times=[];
let length=0;
for(let i=0;i<20;i++){
 const start=performance.now();
 const data=await buildContext({...args,memories:async()=>many,knowledge:async()=>({documents:[]})});
 times.push(performance.now()-start);
 length=data[0].content.split('\n').at(-1).length;
 assert(length<=28000);
}
console.log('Synthetic 500-memory context, 20 runs, median ms',times.sort((a,b)=>a-b)[10].toFixed(2),'JSON chars',length);

const shared=await buildContext({...args,messages:[{role:'user',content:'Project Orion'}],
 listSpaces:async uid=>{assert.equal(uid,'u');return [{id:1,name:'Team'},{id:2,name:'Revoked'}]},
 readSpace:async(uid,id)=>{
  assert.equal(uid,'u');
  if(id===2)throw Object.assign(Error('revoked'),{status:403});
  return {space:{id,name:'Team'},records:[
    {kind:'project',id:'a',title:'Renamed',details:'Authorized scope'},
    {kind:'project',id:'other',title:'Orion'},
    {kind:'document',projectId:'a',title:'Telescope design'},
    {kind:'document',projectId:'other',title:'Not in scope'},
    {kind:'task',projectId:'other',title:'Other team task'}
  ]};
 }});
assert(shared[0].content.includes('Telescope design'));
assert(!shared[0].content.includes('Not in scope'));
assert(!shared[0].content.includes('Other team task'));
assert(shared.sources.includes('Project documents · 1'));
const full=await buildContext({...args,memories:async()=>many,profile:{owner:'test',profile:'a'.repeat(6000),projects:'b'.repeat(3000)},
 knowledge:async()=>({documents:Array.from({length:6},(_,i)=>({source:'upload',path:'Docs/'+i+'.md',pinned:true,content:'Orion '+String(i).repeat(1900)}))})});
const json=full[0].content.split(String.fromCharCode(10)).at(-1);
assert(json.length<=28000);
assert.equal(full.sources.filter(s=>s.startsWith('Memory #')).length,JSON.parse(json).memory?.items?.length||0);
console.log('PASS: authorized shared records, revoked access, budget and final receipt');
