import {transaction,postgres} from './db.mjs';
import {space} from './workspaces.mjs';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
export const connected=()=>process.env.JARVIS_UGC_SEARCH_ENABLED==='true'&&!!process.env.JARVIS_BRAVE_SEARCH_API_KEY?.trim();
export function missionFor(m){
 if(m?.kind!=='ugc_discovery'||!['villa','hotel','resort','guesthouse'].includes(m.propertyType))fail(400,'Invalid mission');
 const place=v=>{
  if(typeof v!=='string'||!/^\p{L}[\p{L}\p{M} '\u2019-]{1,79}$/u.test(v)||v.trim().length<2)fail(400,'Use a place name only');
  return v.trim();
 };
 const country=place(m.country),destination=place(m.destination),propertyType=m.propertyType;
 return {mission:{kind:m.kind,country,destination,propertyType},query:propertyType+' accommodation '+destination+' '+country+' official website',provider:'Brave Search'};
}
export async function quota(uid,id,consume){
 const day=new Date().toISOString().slice(0,10),key='ugc-scout-day-'+day;
 await transaction(async tx=>{
  const s=await space(tx,id,uid);
  if(s.type!=='ugc_travel'||s.role==='viewer')fail(403,'Access changed');
  await tx.prepare('SELECT id FROM users WHERE id=?'+(postgres?' FOR UPDATE':'')).get(uid);
  const n=Number((await tx.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,key))?.value??0);
  if(!Number.isInteger(n)||n>=10)fail(429,'Daily search limit');
  if(!consume)return;
  await tx.prepare('DELETE FROM storage WHERE user_id=? AND key LIKE ? AND key<?').run(uid,'ugc-scout-day-%',key);
  await tx.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value').run(uid,key,String(n+1));
 });
}
export async function scoutSearch(mission,signal){
 if(!connected())fail(503,'Search not connected');
 const {query,provider}=missionFor(mission);
 const url=new URL('https://api.search.brave.com/res/v1/web/search');
 url.search=new URLSearchParams({q:query,count:'10',country:'ALL',search_lang:'en',safesearch:'strict'});
 try{
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(10000)]),headers:{Accept:'application/json','X-Subscription-Token':process.env.JARVIS_BRAVE_SEARCH_API_KEY.trim()}});
  if(!response.ok)throw Error();
  const chunks=[];let size=0;
  for await(const part of response.body){size+=part.byteLength;if(size>262144)throw Error();chunks.push(part)}
  const hits=JSON.parse(Buffer.concat(chunks).toString('utf8')).web?.results;
  if(!Array.isArray(hits))throw Error();
  const candidates=[];
  for(const hit of hits.slice(0,10)){
   if(typeof hit?.title!=='string'||!hit.title.trim()||typeof hit.url!=='string'||hit.url.length>2048)continue;
   let u;try{u=new URL(hit.url)}catch{continue}
   if(u.protocol!=='https:'||u.username||u.password||u.href.length>2048)continue;
   candidates.push({title:hit.title.trim().slice(0,200),url:u.href,provider,at:Date.now(),method:'search_result',status:'unverified'});
  }
  return candidates;
 }catch{fail(503,'provider_unavailable')}
}
