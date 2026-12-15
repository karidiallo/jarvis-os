import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {buildContext} from './context.mjs';

// Fixed artificial I/O to isolate scheduling overhead from provider latency.
const elapsed=[];
for(let i=0;i<5;i++){
 const started=performance.now(),calls=[];
 const read=(name,result)=>async id=>{
  if(['spaces','snapshot','memory'].includes(name))assert.equal(id,'synthetic');
  calls.push(name);
  await wait(40);
  return result;
 };
 const result=await buildContext({user:{id:'synthetic',username:'fixture',name:'Fixture'},
  messages:[{role:'user',content:'Review my business projects'}],
  snapshot:read('snapshot',{data:{revision:0,entries:{}}}),memories:read('memory',[]),
  knowledge:read('vault',{documents:[],mirror:{available:false}}),
  driveWrite:true,writeHistory:read('history',{items:[]}),listSpaces:read('spaces',[])});
 assert.deepEqual(calls.sort(),['history','memory','snapshot','spaces','vault']);
 assert.equal(result.at(-1).role,'user');
 elapsed.push(Math.round(performance.now()-started));
}
console.log('Synthetic project context, 40 ms per read, ms', elapsed);
let forbidden=0;
await buildContext({user:{id:'synthetic'},messages:[{role:'user',content:'Hello'}],
 memories:async()=>[],writeHistory:async()=>forbidden++,listSpaces:async()=>forbidden++});
assert.equal(forbidden,0);
