import {db,transaction,postgres} from './db.mjs';
import {randomUUID} from 'node:crypto';

const categories=['profile','personal preferences','communication','goals','projects','decisions','business','personal','summaries','instructions'];
const sources=['manual','conversation','assistant draft','legacy'];
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const normalize=s=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
const prefix='memory-v15:';

export async function listMemories(uid,conn=db){
 const rows=await conn.prepare("SELECT m.id,m.content,m.created,s.value FROM memories m LEFT JOIN storage s ON s.user_id=m.user_id AND s.key='memory-v15:' || CAST(m.id AS TEXT) WHERE m.user_id=? ORDER BY m.created DESC,m.id DESC LIMIT 500").all(uid);
 return rows.map(({id,content,created,value})=>{
  const meta=value?JSON.parse(value):{};
  return {id,content,created:Number(meta.created??created),updated:Number(created),category:meta.category||'personal',
   importance:meta.importance??3,projectId:meta.projectId||null,source:meta.source||'legacy',
   version:meta.version||String(created),status:'confirmed'};
 });
}

export async function saveMemory(uid,path,p){
 const create=path==='/api/memories',remove=path==='/api/memories/delete';
 if(!create&&(!Number.isSafeInteger(p.id)||p.id<1))fail(400,'Invalid memory');
 return transaction(async conn=>{
  if(postgres)await conn.prepare('SELECT id FROM users WHERE id=? FOR UPDATE').get(uid);
  const rows=await listMemories(uid,conn);
  const old=create?null:rows.find(m=>m.id===p.id);
  if(!old&&!create){
   if(remove)return {ok:true};
   fail(404,'Memory not found');
  }
  if(old&&((p.version!==undefined&&p.version!==old.version)||(p.version===undefined&&old.source!=='legacy')))
   fail(409,'Memory changed. Refresh before editing.');
  if(remove){
   await conn.prepare('DELETE FROM memories WHERE user_id=? AND id=?').run(uid,old.id);
   await conn.prepare('DELETE FROM storage WHERE user_id=? AND key=?').run(uid,prefix+old.id);
   return {ok:true};
  }
  const content=typeof p.content==='string'?p.content.trim():'';
  const category=p.category??old?.category??'personal',importance=p.importance??old?.importance??3;
  const projectId=p.projectId===undefined?old?.projectId??null:p.projectId;
  const source=old?.source??p.source??(p.category?'manual':'legacy');
  if(!content||content.length>2000||content.includes('\0')||!categories.includes(category)||!sources.includes(source)||
    !Number.isInteger(importance)||importance<1||importance>5||p.status!==undefined&&p.status!=='confirmed')
   fail(400,'Invalid memory fields');
  if(projectId!==null&&projectId!==old?.projectId){
   const row=await conn.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,'jarvis-sargulis-production-v1');
   let projects;
   try{projects=JSON.parse(JSON.parse(row?.value).entries['jarvis-chat-projects-v1'])}catch{}
   if(typeof projectId!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(projectId)||!Array.isArray(projects)||!projects.some(x=>x?.id===projectId))
    fail(400,'Unknown project. Sync your workspace first.');
  }
  if(rows.some(m=>m.id!==old?.id&&normalize(m.content)===normalize(content)))fail(409,'Memory already exists');
  if(create&&rows.length>=500)fail(409,'Memory limit reached');
  const now=Date.now();
  const id=old?.id??(await conn.prepare('INSERT INTO memories(user_id,content,created) VALUES(?,?,?) RETURNING id').get(uid,content,now)).id;
  if(old)await conn.prepare('UPDATE memories SET content=?,created=? WHERE user_id=? AND id=?').run(content,now,uid,id);
  const meta={created:old?.created??now,category,source,importance,projectId,version:randomUUID()};
  await conn.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value').run(uid,prefix+id,JSON.stringify(meta));
  return {ok:true,id};
 });
}
