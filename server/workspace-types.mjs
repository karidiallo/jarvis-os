export const workspaceTypes=Object.freeze(['personal','business','ugc_travel']);
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
export function sharedType(type='business'){
  if(!workspaceTypes.includes(type)||type==='personal')fail(400,'Invalid workspace type');
  return type;
}
export async function configuration(tx,id){
  const row=await tx.prepare('SELECT type,version FROM workspace_config WHERE space_id=?').get(id);
  return {type:row?.type??'business',typeVersion:Number(row?.version??0)};
}
// Caller holds the workspace lock or just created the workspace.
export async function setType(tx,s,uid,p){
  if(s.role!=='owner')fail(403,'Only Owner can change workspace type');
  if(p.typeVersion!==s.typeVersion)fail(409,'Workspace type changed');
  if(!p.type)fail(400,'Missing workspace type');
  const type=sharedType(p.type), now=Date.now();
  if(s.typeVersion===0)await tx.prepare('INSERT INTO workspace_config(space_id,type,updated,updated_by) VALUES(?,?,?,?)').run(s.id,type,now,uid);
  else if(!await tx.prepare('UPDATE workspace_config SET type=?,updated=?,updated_by=?,version=version+1 WHERE space_id=? AND version=? RETURNING version').get(type,now,uid,s.id,s.typeVersion))fail(409,'Workspace type changed');
  return {id:Number(s.id),type,typeVersion:s.typeVersion+1};
}
