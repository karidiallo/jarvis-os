import {createConnection} from 'node:net';
import {randomUUID} from 'node:crypto';

export function flags(lead,now){
 const check=lead.checks?.at(-1);
 return [!!(check?.scanned&&check.notice&&now-check.at<7*86400000),
  ['Qualified','Contacted','Replied','Negotiation','Won'].includes(lead.stage),
  !!lead.draft?.trim(),lead.review?.decision==='Accepted'&&lead.review.expires>now];
}
let busy=false;
export async function plan(lead){
 const path=process.env.JARVIS_MISSION_SOCKET;
 if(!path)throw Object.assign(Error('Hermes checklist unavailable'),{status:503});
 if(busy)throw Object.assign(Error('Another checklist is running'),{status:429});
 busy=true;
 const started=Date.now(),state=flags(lead,started);
 try{
  const result=await new Promise((resolve,reject)=>{
   const socket=createConnection({path});
   const timer=setTimeout(()=>socket.destroy(Error()),1800);
   let buf='';
   socket.setEncoding('utf8');
   socket.once('connect',()=>socket.write(JSON.stringify(state)+'\n'));
   socket.on('data',chunk=>{
    buf+=chunk;
    if(buf.length>4096)socket.destroy(Error());
   });
   socket.once('error',reject);
   socket.once('close',()=>{clearTimeout(timer);resolve(buf);});
  });
  const {todos,summary}=JSON.parse(result);
  if(todos.length!==4||summary.total!==4||summary.completed!==state.filter(Boolean).length||
     !todos.every((t,i)=>t.id===String(i+1)&&t.status===(state[i]?'completed':'pending')&&typeof t.content==='string'&&t.content.length<100))throw Error();
  return {id:lead.mission?.id||randomUUID(),at:started,durationMs:Date.now()-started,
   engine:'Hermes todo',todos,completed:summary.completed};
 }catch{throw Object.assign(Error('Hermes checklist failed. No changes were saved.'),{status:503});}
 finally{busy=false;}
}
