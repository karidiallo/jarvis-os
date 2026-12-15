/* Canonical server-side business spaces. Private snapshots are never copied. */
import {executive} from './executive.mjs';
import {jobViews,jobAction,wake} from './jobs.mjs';
import {plan} from './mission.mjs';
import {inspectSource} from './source-check.mjs';
import {revenueView,revenueAction} from './revenue.mjs';
import {randomUUID} from 'node:crypto';
import {db,transaction,postgres} from './db.mjs';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const validRoles=['admin','editor','viewer'], writers=['owner','admin','editor'];
const kinds=['project','task','document','finance'];
function string(v,max,required=false){if(v===undefined||v===null)v='';if(typeof v!=='string'||v.length>max||required&&!v.trim())fail(400,'Invalid text field');return v.trim();}
function choice(v,values){if(!values.includes(v))fail(400,'Invalid selection');return v;}
function sid(v){if(!Number.isSafeInteger(v)||v<1||v>2147483647)fail(400,'Invalid space');return v;}
function recordId(v){if(typeof v!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v))fail(400,'Invalid record');return v;}
function version(v){if(!Number.isSafeInteger(v)||v<1||v>=2147483647)fail(400,'Invalid record version');return v;}
function date(v,required=false){v=string(v,10,required);if(!v)return '';if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)fail(400,'Invalid date');return v;}
function link(v){v=string(v,2048);if(v){let u;try{u=new URL(v);}catch{fail(400,'Invalid document link');}if(u.protocol!=='https:'||u.username||u.password)fail(400,'Use an HTTPS document link');}return v;}
export async function space(tx,id,uid){
  // Every space operation acquires the same lock, including reads and role changes.
  // A concurrent revocation cannot race a subsequent authorized mutation.
  const row=await tx.prepare('SELECT id,name,owner_id FROM spaces WHERE id=?'+(postgres?' FOR UPDATE':'')).get(id);
  if(!row)fail(403,'Workspace access denied');
  const member=await tx.prepare('SELECT role FROM members WHERE space_id=? AND user_id=?').get(id,uid);
  const role=row.owner_id===uid?'owner':member?.role;
  if(!['owner',...validRoles].includes(role))fail(403,'Workspace access denied');
  return {...row,role};
}
function publicSpace(s){return {id:Number(s.id),name:s.name,role:s.role};}
function record(r){return {id:r.id,kind:r.kind,projectId:r.project_id||'',version:Number(r.version),created:Number(r.created),updated:Number(r.updated),...JSON.parse(r.data)};}
async function members(tx,s){return (await tx.prepare('SELECT users.username,users.name,users.id,members.role FROM users JOIN members ON users.id=members.user_id WHERE members.space_id=? ORDER BY users.username').all(s.id)).map(u=>({username:u.username,name:u.name,role:u.id===s.owner_id?'owner':u.role}));}
async function cleanRecord(tx,s,kind,p,editing){
  if(!p||typeof p!=='object'||Array.isArray(p))fail(400,'Invalid record');
  const title=string(p.title,150,true),details=string(p.details,kind==='document'?12000:4000);
  let projectId=p.projectId?recordId(p.projectId):null;
  if(kind==='project'&&projectId)fail(400,'Projects cannot have a parent project');
  if(projectId&&!await tx.prepare("SELECT id FROM space_records WHERE space_id=? AND id=? AND kind='project'").get(s.id,projectId))fail(400,'Project is not in this workspace');
  const data={title,details};
  if(kind==='project')data.status=choice(p.status,['planned','active','done','archived']);
  if(kind==='task'){
    data.status=choice(p.status,['todo','doing','done']);data.due=date(p.due);data.assignee=string(p.assignee,40).toLowerCase();
    if(data.assignee&&!await tx.prepare('SELECT users.id FROM users JOIN members ON members.user_id=users.id WHERE members.space_id=? AND users.username=?').get(s.id,data.assignee))fail(400,'Assignee is not a workspace member');
  }
  if(kind==='document')data.url=link(p.url);
  if(kind==='finance'){
    data.direction=choice(p.direction,['income','expense']);data.currency=choice(p.currency,['PLN','EUR','USD','GBP']);
    if(!Number.isSafeInteger(p.amountMinor)||p.amountMinor<=0||p.amountMinor>100000000000)fail(400,'Invalid amount');
    data.amountMinor=p.amountMinor;data.date=date(p.date,true);data.category=string(p.category,100);
  }
  if(kind==='finance'||kind==='task'){
    const old=editing?await tx.prepare('SELECT data FROM space_records WHERE space_id=? AND id=? AND kind=?').get(s.id,recordId(editing),kind):null;
    const previous=old?JSON.parse(old.data):{};
    if(kind==='task'){
      data.priority=choice(p.priority??previous.priority??'normal',['low','normal','high','urgent']);
      data.startDate=date(p.startDate??previous.startDate);
      if(data.startDate&&data.due&&data.startDate>data.due)fail(400,'Start date must not follow deadline');
      const estimate=Object.hasOwn(p,'estimate')?p.estimate:previous.estimate;
      if(estimate==null||estimate==='')data.estimate=null;
      else{
        if(!['number','string'].includes(typeof estimate)||!/^\d+$/.test(String(estimate))||!Number.isSafeInteger(Number(estimate))||Number(estimate)<1||Number(estimate)>10080)fail(400,'Estimate must be 1–10080 minutes');
        data.estimate=Number(estimate);
      }
    }
    const target=p.opportunityId===undefined?previous.opportunityId:p.opportunityId;
    if(target){
      const id=recordId(target);
      const row=await tx.prepare("SELECT data FROM space_records WHERE space_id=? AND id=? AND kind='document'").get(s.id,id);
      const lead=row&&JSON.parse(row.data);
      if(lead?.extension!=='revenue20'||lead.type!=='lead')fail(400,'Opportunity unavailable in this workspace');
      data.opportunityId=id;
      const others=(await tx.prepare('SELECT id,data FROM space_records WHERE space_id=? AND kind=?').all(s.id,kind))
        .filter(r=>r.id!==editing).map(r=>JSON.parse(r.data));
      if(kind==='task'){
        if(others.some(t=>t.opportunityId===id||(!t.opportunityId&&t.details?.split('\n').includes('Opportunity · '+id))))
          fail(409,'This lead already has a handoff. Refresh and open the linked task.');
      }else{
        data.receipt=string(p.receipt??previous.receipt,80,true);
        if(others.some(f=>f.receipt?.toLowerCase()===data.receipt.toLowerCase()))
          fail(409,'Reference already recorded in this company');
      }
    }
  }
  return {data:JSON.stringify(data),projectId};
}
export async function sharedGET(uid,path){
  if(path==='/api/spaces'){
    const rows=await db.prepare('SELECT spaces.id,spaces.name,spaces.owner_id,members.role FROM spaces LEFT JOIN members ON members.space_id=spaces.id AND members.user_id=? WHERE spaces.owner_id=? OR members.user_id=? ORDER BY spaces.id').all(uid,uid,uid);
    return rows.map(s=>publicSpace({...s,role:s.owner_id===uid?'owner':s.role}));
  }
  const match=path.match(/^\/api\/spaces\/(\d+)$/);if(!match)fail(404,'Not found');
  return transaction(async tx=>{const s=await space(tx,sid(Number(match[1])),uid);const rows=(await tx.prepare('SELECT * FROM space_records WHERE space_id=? ORDER BY created DESC,id').all(s.id)).map(record);return {space:publicSpace(s),revenue:{...revenueView(rows),linksEnabled:true,jobs:jobViews(rows)},members:await members(tx,s),records:rows.filter(r=>!r.extension),notes:await tx.prepare('SELECT notes.id,content,created,users.name AS author FROM notes JOIN users ON users.id=notes.author_id WHERE space_id=? ORDER BY notes.id DESC LIMIT 100').all(s.id)};});
}
export async function sharedPOST(uid,path,p){
  if(path==='/api/spaces/revenue'&&['enqueue','cancelRun'].includes(p.action)){
    const result=await transaction(async tx=>{
      const s=await space(tx,sid(p.id),uid);
      if(!writers.includes(s.role))fail(403,'Read-only workspace');
      const rows=(await tx.prepare('SELECT * FROM space_records WHERE space_id=?').all(s.id)).map(r=>({...record(r),size:Array.from(r.data).length}));
      return jobAction(tx,s,uid,p,rows,revenueView(rows).sources);
    });
    wake(result);
    return result;
  }
  let observation,mission;
  if(path==='/api/spaces/revenue'&&['check','mission'].includes(p.action)){
    // Release the database lock during I/O. Recheck role and version on commit.
    const input=await transaction(async tx=>{
      const s=await space(tx,sid(p.id),uid);
      if(!writers.includes(s.role))fail(403,'Read-only workspace');
      const row=await tx.prepare('SELECT data FROM space_records WHERE space_id=? AND id=? AND version=?').get(s.id,recordId(p.recordId),version(p.version));
      const item=row&&JSON.parse(row.data);
      if(item?.extension!=='revenue20'||item.type!=='lead')fail(409,'Refresh opportunity');
      return item;
    });
    if(p.action==='check')observation=await inspectSource(input.url);
    else mission=await plan(input);
  }
  if(path==='/api/spaces')return transaction(async tx=>{
    const name=string(p.name,80,true);
    await tx.prepare('SELECT id FROM users WHERE id=?'+(postgres?' FOR UPDATE':'')).get(uid);
    const owned=await tx.prepare('SELECT COUNT(*) AS count FROM spaces WHERE owner_id=?').get(uid);if(Number(owned.count)>=100)fail(409,'Workspace limit reached');
    const row=await tx.prepare('INSERT INTO spaces(name,owner_id) VALUES(?,?) RETURNING id').get(name,uid);
    await tx.prepare("INSERT INTO members(space_id,user_id,role) VALUES(?,?,'admin')").run(row.id,uid);
    return {id:Number(row.id)};
  });
  return transaction(async tx=>{
    const s=await space(tx,sid(p.id),uid),role=s.role;
    // A personal navigation link never grants a membership or copies brand data to the space.
    if(path==='/api/spaces/brand'){
      if(role!=='owner')fail(403,'Only the workspace owner can link a private brand');
      const key='brand-link.v1.'+s.id;
      const read=async k=>(await tx.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,k))?.value;
      const snapshot=JSON.parse(await read('jarvis-sargulis-production-v1')||'null');
      let source;
      try{source=JSON.parse(snapshot?.entries?.['human-sargulis-v1']||'null')}catch{fail(409,'Private workspace unavailable')}
      const brands=source?.schema===1?source.state?.life?.Brands:null;
      const options=(Array.isArray(brands)?brands:[]).filter(b=>typeof b?.id==='string'&&b.id&&b.id.length<=100&&typeof b.title==='string'&&b.title.trim()).map(b=>({id:b.id,title:b.title.slice(0,160)}));
      const previous=await read(key)||'';
      if(p.action==='read')return {options,linked:previous,revision:snapshot?.revision??0};
      if(p.action!=='set'||typeof p.brand!=='string')fail(400,'Invalid brand link');
      if(p.previous!==previous||p.revision!==(snapshot?.revision??0))fail(409,'Reload brands before changing the link');
      if(p.brand&&options.filter(b=>b.id===p.brand).length!==1)fail(400,'Select an existing private brand');
      await tx.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value').run(uid,key,p.brand);
      return {linked:p.brand};
    }
    if(path==='/api/spaces/discover'){
      if(!['owner','admin'].includes(role))fail(403,'Membership management requires Owner or Admin');
      const prefix=string(p.prefix,40,true).toLowerCase();
      if(!/^[a-z0-9._-]{3,40}$/.test(prefix))fail(400,'Enter at least three username characters');
      const rows=await tx.prepare(`SELECT u.username FROM users u JOIN storage d ON d.user_id=u.id
        WHERE d.key=? AND d.value=? AND u.id<>? AND substr(u.username,1,?)=?
        AND NOT EXISTS (SELECT 1 FROM members m WHERE m.space_id=? AND m.user_id=u.id)
        ORDER BY u.username LIMIT 5`).all('directory.opt-in.v1','yes',uid,prefix.length,prefix,s.id);
      return {usernames:rows.map(r=>r.username)};
    }
    if(path==='/api/spaces/rename'){if(!['owner','admin'].includes(role))fail(403,'Only Owner or Admin can rename a space');await tx.prepare('UPDATE spaces SET name=? WHERE id=?').run(string(p.name,80,true),s.id);return {ok:true};}
    if(path==='/api/spaces/member'||path==='/api/spaces/member/remove'){
      if(!['owner','admin'].includes(role))fail(403,'Membership management requires Owner or Admin');
      const target=await tx.prepare('SELECT id FROM users WHERE username=?').get(string(p.username,40,true).toLowerCase());
      if(!target)fail(404,'Account not found');if(target.id===s.owner_id||target.id===uid)fail(403,'Owner and own membership cannot be changed');
      const old=await tx.prepare('SELECT role FROM members WHERE space_id=? AND user_id=?').get(s.id,target.id);
      if(role==='admin'&&old?.role==='admin')fail(403,'Only Owner can manage Admins');
      if(path.endsWith('/remove')){await tx.prepare('DELETE FROM members WHERE space_id=? AND user_id=?').run(s.id,target.id);return {ok:true};}
      if(p.mode!==undefined){choice(p.mode,['add','change']);if(p.mode==='add'&&old)fail(409,'Account is already a member. Edit its role below.');if(p.mode==='change'&&!old)fail(409,'Membership no longer exists. Refresh and retry.');}
      const next=choice(p.role,validRoles);if(role==='admin'&&next==='admin')fail(403,'Only Owner can grant Admin');
      if(!old){const count=await tx.prepare('SELECT COUNT(*) AS count FROM members WHERE space_id=?').get(s.id);if(Number(count.count)>=100)fail(409,'Member limit reached');}
      await tx.prepare('INSERT INTO members(space_id,user_id,role) VALUES(?,?,?) ON CONFLICT(space_id,user_id) DO UPDATE SET role=excluded.role').run(s.id,target.id,next);return {ok:true};
    }
    if(!writers.includes(role))fail(403,'Read-only workspace');
    if(path==='/api/spaces/executive'){
      if(!['owner','admin'].includes(role))fail(403,'Manager required');
      const rows=(await tx.prepare('SELECT * FROM space_records WHERE space_id=?').all(s.id)).map(r=>({...record(r),size:Array.from(r.data).length}));
      const {profile}=revenueView(rows),team=await members(tx,s);
      const actor=(await tx.prepare('SELECT username FROM users WHERE id=?').get(uid)).username;
      const draftKey='setup29-'+s.id;
      const saved=JSON.parse((await tx.prepare('SELECT value FROM storage WHERE user_id=? AND key=?').get(uid,draftKey))?.value||'null');
      const proposal=executive({uid,s,rows,profile,actor,team,p,saved});
      if(proposal.draft){
        const {token,...draft}=proposal.draft;
        await tx.prepare('INSERT INTO storage(user_id,key,value) VALUES(?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value').run(uid,draftKey,JSON.stringify(draft));
      }else await tx.prepare('DELETE FROM storage WHERE user_id=? AND key=?').run(uid,draftKey);
      if(p.action!=='apply')return proposal;
      const {project,tasks,values}=proposal;
      const receipt={proposal:p.draft.token,tasks:[]};
      if(Object.keys(values).length)receipt.profile=await revenueAction(tx,s,uid,{...profile,...values,version:profile?.version||0,action:'profile'},rows,{date});
      const usage=await tx.prepare('SELECT COUNT(*) AS n,COALESCE(SUM(length(data)),0) AS size FROM space_records WHERE space_id=?').get(s.id);
      if(Number(usage.n)+1+tasks.length>500)fail(409,'Workspace record limit reached');
      let size=Number(usage.size);
      async function insert(kind,input){
        const {data,projectId}=await cleanRecord(tx,s,kind,input),id=randomUUID(),now=Date.now();
        size+=Array.from(data).length;
        if(size>1500000)fail(413,'Workspace storage limit reached');
        await tx.prepare('INSERT INTO space_records(space_id,id,kind,project_id,data,version,created,updated) VALUES(?,?,?,?,?,1,?,?)').run(s.id,id,kind,projectId,data,now,now);
        return id;
      }
      receipt.project=await insert('project',project);
      for(const task of tasks)receipt.tasks.push(await insert('task',{...task,projectId:receipt.project}));
      return receipt;
    }
    if(path==='/api/spaces/revenue'){
      const rows=await tx.prepare('SELECT * FROM space_records WHERE space_id=?').all(s.id);
      return revenueAction(tx,s,uid,p,rows.map(r=>({...record(r),size:Array.from(r.data).length})),{date,observation,mission});
    }
    if(path==='/api/spaces/note'){
      await tx.prepare('INSERT INTO notes(space_id,author_id,content,created) VALUES(?,?,?,?)').run(s.id,uid,string(p.content,4000,true),Date.now());return {ok:true};
    }
    if(path==='/api/spaces/record'){
      const kind=choice(p.kind,kinds),{data,projectId}=await cleanRecord(tx,s,kind,p.data,p.recordId),now=Date.now();
      const usage=await tx.prepare('SELECT COALESCE(SUM(length(data)),0) AS size FROM space_records WHERE space_id=?').get(s.id);
      if(p.recordId){const id=recordId(p.recordId),v=version(p.version);
        const existing=await tx.prepare('SELECT data FROM space_records WHERE space_id=? AND id=? AND kind=? AND version=?').get(s.id,id,kind,v);if(!existing||JSON.parse(existing.data).extension)fail(409,'Record changed or no longer exists. Refresh and retry.');
        if(Number(usage.size)-[...existing.data].length+[...data].length>1500000)fail(413,'Workspace text storage limit reached');
        const changed=await tx.prepare('UPDATE space_records SET data=?,project_id=?,version=version+1,updated=? WHERE space_id=? AND id=? AND kind=? AND version=? RETURNING id,version').get(data,projectId,now,s.id,id,kind,v);
        if(!changed)fail(409,'Record changed or no longer exists. Refresh and retry.');return changed;
      }
      if(Number(usage.size)+[...data].length>1500000)fail(413,'Workspace text storage limit reached');
      const count=await tx.prepare('SELECT COUNT(*) AS count FROM space_records WHERE space_id=?').get(s.id);if(Number(count.count)>=500)fail(409,'Workspace record limit reached');
      const id=randomUUID();await tx.prepare('INSERT INTO space_records(space_id,id,kind,project_id,data,version,created,updated) VALUES(?,?,?,?,?,1,?,?)').run(s.id,id,kind,projectId,data,now,now);return {id,version:1};
    }
    if(path==='/api/spaces/record/delete'){
      const id=recordId(p.recordId),v=version(p.version);
      if(await tx.prepare('SELECT id FROM space_records WHERE space_id=? AND project_id=? LIMIT 1').get(s.id,id))fail(409,'Move or delete linked records first');
      const row=await tx.prepare('SELECT data FROM space_records WHERE space_id=? AND id=?').get(s.id,id);
      if(row&&JSON.parse(row.data).extension)fail(403,'Protected workspace record');
      const deleted=await tx.prepare('DELETE FROM space_records WHERE space_id=? AND id=? AND version=? RETURNING id').get(s.id,id,v);if(!deleted)fail(409,'Record changed or no longer exists. Refresh and retry.');return {ok:true};
    }
    fail(404,'Not found');
  });
}
