/* SARGULIS: versioned domain metadata, legacy compatibility, import validation. */
(function(root){'use strict';
const api=root.Sargulis ||= {};
const clone=x=>JSON.parse(JSON.stringify(x));
const uuid=()=>root.crypto?.randomUUID?.()||'r-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const forbidden=new Set(['__proto__','prototype','constructor']);
const personalAliases=new Set(['Personal','Career & Finance','']);
const canonicalKey=name=>personalAliases.has(String(name||''))?'Personal':String(name);
function owner(x){return String(x?.recordType==='transaction'?(x.account||'Personal'):x?.recordType==='deal'?(x.company||x.ws||'Personal'):(x?.ws||x?.account||x?.company||x?.workspaceKey||'Personal'));}
const rows=(v,k)=>{if(!Array.isArray(v)||v.some(x=>!obj(x)))throw Error('Invalid records: '+k);};
function validate(s,{full=false}={}){if(!obj(s))throw Error('Invalid state');
  // Refuse rather than mutate unsafe dictionary keys in an imported legacy file.
  const checkKeys=x=>{if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){if(forbidden.has(k))throw Error('Unsupported dictionary key: '+k);checkKeys(v);}};checkKeys(s);
  for(const k of ['tasks','events','sessions','books','crm103','archive93','statuses','priorities'])if(s[k]!==undefined||(full&&['tasks','events','sessions','books'].includes(k)))rows(s[k],k);
  for(const k of ['interests','companyRegistry106'])if(s[k]!==undefined&&(!Array.isArray(s[k])||s[k].some(x=>typeof x!=='string')))throw Error('Invalid '+k);
  for(const k of ['life','companyRecords116','companyChats114','companyProfiles112','companyVisibility106','localTeams111'])if(s[k]!==undefined&&!obj(s[k]))throw Error('Invalid '+k);
  for(const [k,v] of Object.entries(s.life||{}))rows(v,'life/'+k);
  for(const [c,modules] of Object.entries(s.companyRecords116||{})){if(!obj(modules))throw Error('Invalid company modules');for(const [k,v] of Object.entries(modules))rows(v,c+'/'+k);}
  for(const [c,v] of Object.entries(s.companyChats114||{}))rows(v,c+'/chat');
  if(s.timer!=null&&!obj(s.timer))throw Error('Invalid timer');return s;
}
function normalize(s){validate(s);const meta=s.sargulis ||= {schema:1,workspaces:[]};if(!obj(meta)||meta.schema!==1||!Array.isArray(meta.workspaces))throw Error('Unsupported schema');
  const names=new Set(),ids=new Set();for(const w of meta.workspaces){if(!obj(w)||typeof w.legacyKey!=='string'||typeof w.id!=='string'||!w.id||names.has(w.legacyKey)||ids.has(w.id)||forbidden.has(w.legacyKey))throw Error('Invalid workspace registry');names.add(w.legacyKey);ids.add(w.id);}
  const registry=s.companyRegistry106 ||= [];
  function workspace(name){name=canonicalKey(name);if(forbidden.has(name))throw Error('Unsupported workspace name');let w=meta.workspaces.find(w=>w.legacyKey===name);if(!w){let id=name==='Personal'&&!ids.has('personal-local')?'personal-local':uuid();w={id,legacyKey:name,type:name==='Personal'?'personal':'business'};meta.workspaces.push(w);ids.add(id);}if(name!=='Personal'&&!registry.includes(name))registry.push(name);return w;}
  workspace('Personal');for(const n of [...registry,...Object.keys(s.companyProfiles112||{}),...Object.keys(s.companyVisibility106||{}),...Object.keys(s.companyRecords116||{}),...Object.keys(s.companyChats114||{}),...Object.keys(s.localTeams111||{}),...(s.life?.Brands||[]).map(x=>x.title).filter(Boolean)])workspace(String(n));
  function record(x,kind,forced){if(!x.id)x.id=uuid();let w=workspace(forced||owner({...x,recordType:kind}));x.workspaceId=w.id;x.workspaceKey=w.legacyKey;x.recordType=kind;}
  function collection(items,kind,forced){const seen=new Set();for(const x of items||[]){record(x,kind,forced);if(seen.has(String(x.id)))throw Error('Duplicate '+kind+' ID: '+x.id);seen.add(String(x.id));}}
  for(const [k,type] of Object.entries({tasks:'task',events:'event',sessions:'timeEntry',books:'book',crm103:'deal'}))collection(s[k],type,k==='books'?'Personal':undefined);
  for(const [k,items] of Object.entries(s.life||{}))collection(items,k==='Money'?'transaction':k,k==='Money'?undefined:'Personal');
  for(const [company,modules] of Object.entries(s.companyRecords116||{}))for(const [kind,items] of Object.entries(modules))collection(items,kind,company);
  for(const [company,items] of Object.entries(s.companyChats114||{}))collection(items,'message',company);
  for(const [company,team] of Object.entries(s.localTeams111||{})){if(!obj(team))throw Error('Invalid team '+company);for(const [key,kind] of [['members','membership'],['invites','invitation']]){if(team[key]!==undefined){rows(team[key],company+'/'+key);collection(team[key],kind,company);}}}
  for(const a of s.archive93||[])if(obj(a.record)){const types={Tasks:'task',Calendar:'event',Reading:'book',Money:'transaction'};record(a.record,types[a.kind]||a.kind||'archived',!['Tasks','Calendar','Money'].includes(a.kind)?'Personal':undefined);}
  if(s.timer){record(s.timer,'activeTimer');s.timer.acc=Math.max(0,Number(s.timer.acc)||0);}
  return s;
}
function parseBackup(raw){const parsed=typeof raw==='string'?JSON.parse(raw):clone(raw);const state=parsed?.schema===1&&obj(parsed.state)?parsed.state:parsed;validate(state,{full:true});return normalize(state);}
const matchesWorkspace=(x,key)=>canonicalKey(owner(x))===canonicalKey(key);
Object.assign(api,{clone,uuid,canonicalKey,owner,validate,normalize,parseBackup,matchesWorkspace});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
