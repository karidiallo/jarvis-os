// Private Markdown knowledge store and optional administrator-configured read-only folder.
// This is data retrieval, not execution of uploaded instructions.
import {createHash} from 'node:crypto';
import {readdir,lstat,open,readFile} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {db,transaction,postgres} from './db.mjs';
const KEY='jarvis-knowledge-v1';
export const LIMITS=Object.freeze({documents:100,fileBytes:120000,totalBytes:2000000,pinnedChars:8000,batch:100});
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const sha=s=>createHash('sha256').update(s).digest('hex');
const bytes=s=>Buffer.byteLength(s,'utf8');
const docId=(source,path)=>source+'-'+sha(path.toLocaleLowerCase('en-US')).slice(0,32);
const empty=()=>({revision:0,documents:[]});
const meta=d=>({id:d.id,path:d.path,source:d.source,pinned:!!d.pinned,bytes:bytes(d.content),updated:d.updated,...(d.timeline?{timeline:d.timeline}:{})});
export function cleanPath(input){
 if(typeof input!=='string')fail(400,'Invalid document path');
 const path=input.normalize('NFC').replace(/\\/g,'/').trim();
 const parts=path.split('/');
 if(path.length>240||parts.length>10||parts.some(s=>!s||s.startsWith('.')||s!==s.trim()||/[\u0000-\u001f\u007f:<>"|?*]/.test(s))||! /\.(md|txt)$/i.test(path))fail(400,'Use a relative .md or .txt path without hidden folders');
 return path;
}
function cleanContent(value){
 if(typeof value!=='string'||!value.trim()||value.includes('\0')||bytes(value)>LIMITS.fileBytes)fail(400,'Document must be nonempty UTF-8 text, at most 120 KB');
 return value.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
}
function checkLimits(docs){
 if(docs.length>LIMITS.documents||docs.reduce((n,d)=>n+bytes(d.content),0)>LIMITS.totalBytes)fail(413,'Private vault limit: 100 documents or 2 MB');
 if(docs.filter(d=>d.pinned).reduce((n,d)=>n+d.content.length,0)>LIMITS.pinnedChars)fail(413,'Pinned core limit: 8,000 characters; unpin a document first');
}
async function read(uid,tx=db){const row=await tx.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,KEY);if(!row)return empty();const data=JSON.parse(row.value);if(!Number.isSafeInteger(data.revision)||!Array.isArray(data.documents))throw Error('Invalid stored knowledge');return data;}
async function mutate(uid,p,fn){
 if(!Number.isSafeInteger(p.revision)||p.revision<0)fail(400,'Knowledge revision required');
 return transaction(async tx=>{
  // Serialize mutations per account, including first creation of a vault row.
  await tx.prepare('SELECT id FROM users WHERE id=?'+(postgres?' FOR UPDATE':'')).get(uid);
  const data=await read(uid,tx);if(data.revision!==p.revision)fail(409,'Knowledge changed; refresh before saving');
  const docs=fn(data.documents);checkLimits(docs);
  const next={revision:data.revision+1,documents:docs};
  await tx.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value').run(uid,KEY,JSON.stringify(next));
  return {revision:next.revision,items:docs.map(meta)};
 });
}
export function mirrorConfig(env=process.env){
 const dir=env.JARVIS_KNOWLEDGE_MIRROR_DIR||'',owner=(env.JARVIS_KNOWLEDGE_MIRROR_OWNER||'').trim().toLowerCase();
 if(!dir&&!owner)return null;
 if(!dir||!isAbsolute(dir)||dir==='/'||!owner||owner!==(env.HERMES_OWNER_USERNAME||'').trim().toLowerCase())throw Error('Invalid knowledge mirror owner or path');
 return {dir,owner,pinCore:env.JARVIS_KNOWLEDGE_MIRROR_PIN_CORE==='true'};
}
function corePath(path){return /(?:^|\/)00-core\//i.test(path);}
// Folder is provisioned by the administrator, mounted read-only and never chosen
// by a web client. Do not follow symlinks or read hidden/unsupported files.
export async function scanMirror(config,user){
 if(!config||config.owner!==user.username)return {documents:[],status:{enabled:false}};
 const result={documents:[],status:{enabled:true,available:true,skipped:0,truncated:false}};let visited=0,total=0,pinned=0;
 try{const st=await lstat(config.dir);if(!st.isDirectory()||st.isSymbolicLink())throw Error('Not a directory');}catch{return {documents:[],status:{enabled:true,available:false,skipped:0,truncated:false}};}
 let timeline={};try{const file=join(config.dir,'.timeline.json'),st=await lstat(file);if(st.isFile()&&!st.isSymbolicLink()&&st.size<=150000){const parsed=JSON.parse(await readFile(file,'utf8'));timeline=parsed.documents||{};result.status.observedAt=parsed.observedAt;}}catch{}
 async function walk(base,rel='',depth=0){
  if(depth>9){result.status.truncated=true;return;}
  let entries;try{entries=await readdir(base,{withFileTypes:true});}catch{result.status.skipped++;return;}
  for(const entry of entries.sort((a,b)=>a.name.localeCompare(b.name,'en'))){
   if(++visited>2000||result.documents.length>=LIMITS.documents||total>=LIMITS.totalBytes){result.status.truncated=true;return;}
   if(entry.name.startsWith('.')||entry.isSymbolicLink())continue;
   const path=rel?rel+'/'+entry.name:entry.name,full=join(base,entry.name);
   if(entry.isDirectory()){await walk(full,path,depth+1);continue;}
   if(!entry.isFile()||! /\.(md|txt)$/i.test(entry.name))continue;
   let handle;
   try{
    const safe=cleanPath(path);handle=await open(full,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);const stat=await handle.stat();
    if(!stat.isFile()||stat.size>LIMITS.fileBytes)throw Error('Invalid size');
    const buf=Buffer.alloc(LIMITS.fileBytes+1);let offset=0;while(offset<buf.length){const {bytesRead}=await handle.read(buf,offset,buf.length-offset,null);if(!bytesRead)break;offset+=bytesRead;}
    if(offset>LIMITS.fileBytes)throw Error('File too large');
    const content=cleanContent(new TextDecoder('utf-8',{fatal:true}).decode(buf.subarray(0,offset)));
    if(total+bytes(content)>LIMITS.totalBytes){result.status.truncated=true;continue;}
    const id=docId('folder',safe);if(result.documents.some(d=>d.id===id)){result.status.skipped++;continue;}
    const pin=config.pinCore&&corePath(safe)&&pinned+content.length<=LIMITS.pinnedChars;
    if(config.pinCore&&corePath(safe)&&!pin)result.status.truncated=true;
    if(pin)pinned+=content.length;total+=bytes(content);
    const rawHash=sha(buf.subarray(0,offset)),entry=Object.hasOwn(timeline,safe)?timeline[safe]:null;const observed=entry?.hash===rawHash?{sourceModifiedAt:entry.sourceModifiedAt,firstObservedAt:entry.firstObservedAt,lastObservedChangeAt:entry.lastObservedChangeAt,previousHash:entry.previousHash,previousSourceModifiedAt:entry.previousSourceModifiedAt}:null;
    result.documents.push({id,path:safe,source:'folder',content,pinned:pin,updated:Math.floor(stat.mtimeMs),...(observed?{timeline:observed}:{})});
   }catch{result.status.skipped++;}finally{await handle?.close().catch(()=>{});}
  }
 }
 await walk(config.dir);return result;
}
export async function documentsFor(user,config){const [data,mirror]=await Promise.all([read(user.id),scanMirror(config,user)]);return {revision:data.revision,documents:[...data.documents,...mirror.documents],mirror:mirror.status};}
export async function knowledgeGET(user,path,config){const all=await documentsFor(user,config);
 if(path==='/api/knowledge')return {revision:all.revision,items:all.documents.map(meta),mirror:all.mirror,limits:LIMITS};
 const m=/^\/api\/knowledge\/((?:upload|folder)-[0-9a-f]{32})$/.exec(path);if(!m)fail(404,'Not found');const d=all.documents.find(x=>x.id===m[1]);if(!d)fail(404,'Document not found');return {...meta(d),content:d.content};
}
export async function knowledgePOST(user,path,p){
 if(path==='/api/knowledge/import'){
  if(!Array.isArray(p.documents)||!p.documents.length||p.documents.length>LIMITS.batch)fail(400,'Select 1–100 documents');
  const incoming=p.documents.map(d=>{const path=cleanPath(d?.path),content=cleanContent(d?.content);return {id:docId('upload',path),path,content,source:'upload',pinned:d.pinned===true||p.pinCore===true&&corePath(path),updated:Date.now()};});
  if(new Set(incoming.map(d=>d.id)).size!==incoming.length)fail(400,'Duplicate document paths in import');
  return mutate(user.id,p,docs=>{const byId=new Map(docs.map(d=>[d.id,d]));for(const d of incoming){const old=byId.get(d.id);if(old&&p.replace!==true)fail(409,'Document already exists; enable replacement or choose a different path');byId.set(d.id,{...d,pinned:d.pinned||!!old?.pinned});}return [...byId.values()];});
 }
 if(path==='/api/knowledge/update'){
  if(typeof p.id!=='string'||!/^upload-[0-9a-f]{32}$/.test(p.id)||typeof p.pinned!=='boolean')fail(400,'Only uploaded documents can be edited');
  const content=cleanContent(p.content);
  return mutate(user.id,p,docs=>{if(!docs.some(d=>d.id===p.id))fail(404,'Document not found');return docs.map(d=>d.id===p.id?{...d,content,pinned:p.pinned,updated:Date.now()}:d);});
 }
 if(path==='/api/knowledge/delete'){
  if(typeof p.id!=='string'||!/^upload-[0-9a-f]{32}$/.test(p.id))fail(400,'Only uploaded documents can be deleted here');
  return mutate(user.id,p,docs=>{if(!docs.some(d=>d.id===p.id))fail(404,'Document not found');return docs.filter(d=>d.id!==p.id);});
 }
 fail(404,'Not found');
}
