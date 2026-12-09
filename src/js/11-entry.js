(()=>{'use strict';
 const gate=document.getElementById('entry001'),form=document.getElementById('entryForm001'),status=document.getElementById('entryStatus001');
 const fields=[...form.querySelectorAll('input,button')];
 const local=['localhost','127.0.0.1'].includes(location.hostname)&&location.protocol==='http:';
 const api=local?location.origin:'https://api.sitewarrior.eu';
 const allowed=local||location.origin==='https://admin.sitewarrior.eu';
 let identity=null,started=false,loggingOut=false;
 function lockChildren(){for(const el of document.body.children){if(el!==gate&&!['SCRIPT','STYLE'].includes(el.tagName))el.inert=true;}}
 lockChildren();const observer=new MutationObserver(lockChildren);observer.observe(document.body,{childList:true});
 function enable(on){fields.forEach(el=>el.disabled=!on);}
 function say(t){status.textContent=t;}
 async function request(path,options={}){if(!allowed)throw Error('Unsupported frontend origin');const headers=new Headers(options.headers);if(options.method==='POST'){headers.set('Content-Type','application/json');if(identity)headers.set('X-Jarvis-Account',identity.id);}return fetch(api+path,{...options,headers,credentials:'include',cache:'no-store',signal:options.signal||AbortSignal.timeout(150000)});}
 async function logout(){if(loggingOut)return;if(window.JarvisAssistantUI?.isBusy()){alert('Finish the current conversation before logging out.');return;}loggingOut=true;try{await window.JarvisPreviewStorage.flush();const r=await request('/api/logout',{method:'POST',body:'{}'});if(!r.ok&&r.status!==401)throw Error('Logout failed');window.JarvisAssistantUI?.reset();location.reload();}catch(e){alert('Unable to log out safely. Retry or export unsaved changes.');}finally{loggingOut=false;}}
 function launch(session){if(started)return;started=true;identity=session.user;window.JarvisSession={user:identity,snapshot:session.snapshot,assistantEnabled:session.assistantEnabled,fetch:request,logout};
  // Run original inline scripts only after authenticated state is available.
  let bootError=false;const onError=()=>{bootError=true};window.addEventListener('error',onError);
  for(const old of document.querySelectorAll('script[type="application/x-sargulis-source"]')){const script=document.createElement('script');script.textContent=old.textContent;old.after(script);if(bootError)break;}
  window.removeEventListener('error',onError);
  if(bootError||!window.JarvisAssistantUI||!window.JarvisPreviewStorage){say('Unable to start JARVIS. Reload to retry.');return;}
  if(session.assistantEnabled)window.JarvisAssistantUI.setTransport({async send({conversationId,messages,signal}){const r=await request('/api/chat',{method:'POST',body:JSON.stringify({conversationId,messages}),signal});const result=await r.json();if(!r.ok)throw Error(result.error||'Assistant unavailable');return result;}});
  observer.disconnect();for(const el of document.body.children)if(el!==gate)el.inert=false;gate.hidden=true;document.body.classList.remove('entry-locked001','startup143');document.getElementById('boot113')?.remove();window.jarvisBoot143={progress:1,done:true};window.dispatchEvent(new Event('resize'));}
 async function check(){const r=await request('/api/session');if(r.status===401){say('');enable(true);form.elements.username.focus({preventScroll:true});return;}if(!r.ok)throw Error('Connection unavailable');launch(await r.json());}
 form.addEventListener('submit',async e=>{e.preventDefault();const p=Object.fromEntries(new FormData(form));enable(false);say('');try{const r=await request('/api/login',{method:'POST',body:JSON.stringify(p)});form.elements.password.value='';if(!r.ok){const error=await r.json();say(error.error||'Login failed');enable(true);return;}await check();}catch{say('Unable to connect. Try again.');enable(true);}});
 if(!allowed){say('Open admin.sitewarrior.eu or the local Node server.');return;}say('Connecting…');check().catch(()=>{say('Unable to connect. Try again.');enable(true);});
})();
