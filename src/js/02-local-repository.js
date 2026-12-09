/* SARGULIS: versioned local snapshot repository. A future remote adapter can replace this boundary. */
(function(root){'use strict';
const api=root.Sargulis || (typeof require==='function'?require('./schema.js'):null);
const KEY='human-sargulis-v1', LEGACY='jarvis-v04', BACKUP='human-sargulis-osiris-original', PREVIOUS='human-sargulis-previous';
function repository(storage){let raw=null,revision=0,blocked=false,warning='',origin='empty';
  function load(){try{raw=storage.getItem(KEY);if(raw!==null){let e=JSON.parse(raw);if(e.schema!==1||!Number.isSafeInteger(e.revision)||e.revision<1)throw Error('Unsupported snapshot');revision=e.revision;origin='sargulis';return api.normalize(e.state);}let old=storage.getItem(LEGACY);if(old!==null){let s=api.parseBackup(old);if(storage.getItem(BACKUP)===null)storage.setItem(BACKUP,old);origin='osiris';return s;}return null;}catch(e){blocked=true;warning=e.message;return null;}}
  function checkFresh(){if(storage.getItem(KEY)!==raw){blocked=true;warning='Another tab changed the workspace. Export your unsaved work and reload.';throw Error(warning);}}
  function commit(s,{replace=false}={}){if(blocked&&!replace)throw Error('Storage locked: '+warning);checkFresh();api.normalize(s);let next=JSON.stringify({schema:1,revision:revision+1,savedAt:new Date().toISOString(),state:s});if(raw!==null)storage.setItem(PREVIOUS,raw);storage.setItem(KEY,next);raw=next;revision++;blocked=false;warning='';origin='sargulis';return revision;}
  function save(s){return commit(s);}
  function restore(input){const s=api.parseBackup(input);return commit(s,{replace:true});}
  function getBackup(kind){const key={previous:PREVIOUS,original:BACKUP,legacy:LEGACY,current:KEY}[kind];return key?storage.getItem(key):null;}
  return {load,save,restore,getBackup,status:()=>({revision,blocked,warning,origin}),keys:{KEY,LEGACY,BACKUP,PREVIOUS}};
}
Object.assign(api,{repository});if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
