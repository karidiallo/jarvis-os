import http from 'node:http';
const fail=(status,message)=>Object.assign(new Error(message),{status});
export function writeConfig(env,mirror){
 const socket=env.JARVIS_KNOWLEDGE_WRITE_SOCKET||'';
 if(!socket)return null;
 if(!mirror||!socket.startsWith('/')||socket.includes('..'))throw Error('Knowledge write requires an owner-scoped mirror and absolute socket');
 return {owner:mirror.owner,socket};
}
export function writeAllowed(config,user){return !!config&&config.owner===user.username;}
export async function knowledgeAction(config,user,path,p,timeout=140000){
 if(!writeAllowed(config,user))throw fail(403,'Private Drive writes are not enabled for this account');
 const action=path.slice('/api/knowledge-actions'.length);
 if(!['/preview','/approve','/reject','/history','/detail'].includes(action))throw fail(404,'Unknown knowledge action');
 const body=JSON.stringify(p);
 if(Buffer.byteLength(body)>1400000)throw fail(413,'Knowledge action too large');
 return new Promise((resolve,reject)=>{
  const req=http.request({socketPath:config.socket,path:action,method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}},res=>{
   let size=0;const chunks=[];
   res.on('data',c=>{size+=c.length;if(size>2000000){res.destroy();reject(fail(502,'Invalid bridge response'));}else chunks.push(c);});
   res.on('error',()=>reject(fail(502,'Knowledge bridge connection interrupted')));
   res.on('end',()=>{let out;try{out=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return reject(fail(502,'Invalid bridge response'));}if(res.statusCode!==200)return reject(fail(res.statusCode>=400&&res.statusCode<=599?res.statusCode:502,typeof out.error==='string'?out.error:'Knowledge action failed'));resolve(out);});
  });
  req.setTimeout(timeout,()=>req.destroy());req.on('error',()=>reject(fail(503,'Knowledge bridge unavailable; check history before retrying an approval')));req.end(body);
 });
}
