/* Authenticated snapshot adapter. No private workspace data is put in localStorage. */
(()=>{'use strict';
 const session=window.JarvisSession, data=new Map(Object.entries(session.snapshot.entries));
 let revision=session.snapshot.revision, generation=0, saved=0, timer=null, running=null, conflict=false;
 const status=document.createElement('div');status.id='snapshotStatus001';status.className='glass';status.hidden=true;status.setAttribute('role','status');
 const message=document.createElement('span'),retry=document.createElement('button'),exportBtn=document.createElement('button');retry.type=exportBtn.type='button';retry.textContent='Retry';exportBtn.textContent='Export backup';status.append(message,retry,exportBtn);document.body.append(status);
 function report(text,blocked=false){message.textContent=text;retry.hidden=blocked;status.hidden=false;}
 function schedule(){generation++;clearTimeout(timer);timer=setTimeout(()=>flush().catch(()=>{}),450);}
 function flush(){clearTimeout(timer);if(conflict)return Promise.reject(Error('Workspace conflict'));if(running)return running.then(()=>generation!==saved?flush():undefined);if(generation===saved)return Promise.resolve();
  const g=generation, entries=Object.fromEntries(data);running=(async()=>{try{const r=await session.fetch('/api/snapshot',{method:'POST',body:JSON.stringify({revision,entries})});const result=await r.json();if(r.status===409){conflict=true;report('Workspace or account changed. Export backup before reloading.',true);throw Error('Conflict');}if(!r.ok)throw Error(result.error||'Save failed');revision=result.revision;saved=g;status.hidden=true;}catch(e){if(!conflict)report('Changes not saved. Retry or export a backup.');throw e;}finally{running=null;}})();return running.then(()=>generation!==saved?flush():undefined);}
 retry.onclick=()=>flush().catch(()=>{});exportBtn.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({revision,entries:Object.fromEntries(data)},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='jarvis-workspace-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
 window.addEventListener('beforeunload',e=>{if(generation!==saved){e.preventDefault();e.returnValue='';}});
 window.JarvisPreviewStorage={getItem:k=>data.has(String(k))?data.get(String(k)):null,setItem(k,v){k=String(k);v=String(v);if(data.get(k)!==v){data.set(k,v);schedule();}},removeItem(k){if(data.delete(String(k)))schedule();},clear(){if(data.size){data.clear();schedule();}},key:i=>[...data.keys()][i]??null,get length(){return data.size},flush};
})();
