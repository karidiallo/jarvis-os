// Voice shares the authenticated session, chat stream and revisioned snapshot.
window.createVoice17=function createVoice17(panel,chat){
 'use strict';
 const storage=window.JarvisPreviewStorage,key='jarvis-voice17';
 const languages=['pl-PL','en-US','en-GB','fr-FR','es-ES'];
 const prefs={ui:'en',name:'JARVIS',transport:'HTTPS',recognition:'auto',language:'en-US',speech:'en-US',rate:1,volume:.85,profile:'Executive assistant',
   style:'Concise',speaker:true,review:false,voices:{},target:'fr-FR',level:'A1',explain:'en-US',mode:'Guided lesson',
   correction:'After each turn',minutes:10,interests:'',cards:[],lessons:[],initiative:0,reminder:'',remindAt:'12:00',quiet:'22:00',wake:'07:00',
   morning:'08:00',evening:'19:00',lesson:'18:00',cooldown:30,limit:4,zone:Intl.DateTimeFormat().resolvedOptions().timeZone};
 try{Object.assign(prefs,JSON.parse(storage.getItem(key)||'{}'))}catch{}
 // Preserve legacy preferences for non-English use, never persist a fallback.
 if(!languages.includes(prefs.language))prefs.language='en-US';
 if(!languages.includes(prefs.speech))prefs.speech=prefs.language;
 if(!prefs.voices||typeof prefs.voices!=='object')prefs.voices={};
 const outputLang=()=>prefs.language.startsWith('en')?prefs.language:prefs.speech;
 const save=()=>storage.setItem(key,JSON.stringify(prefs));
 const $=q=>panel.querySelector(q);
 const select=(name,label,values)=>`<label>${label}<select name="${name}">${values.map(v=>`<option>${v}</option>`).join('')}</select></label>`;
 const field=(name,label,type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" ${extra}></label>`;
 const btn=(name,label)=>`<button type="button" data-v17="${name}">${label}</button>`;
 const icon=(name,label,d)=>`<button type="button" data-v17="${name}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg></button>`;
 panel.innerHTML=`<div class="v17-top"><b>JARVIS · VOICE</b><span data-indicator></span>
 ${icon('exit','Exit','M6 6l12 12M6 18L18 6')}</div>
 <main class="neural18"><div data-core></div><div class="readout18"><small role="status"></small>
 <p data-info aria-live="polite"></p></div></main>
 <nav class="dock18" aria-label="Voice">
 ${icon('mic','Microphone','M9 5a3 3 0 016 0v7a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v4M9 22h6')}
 ${icon('speaker','Sound','M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12')}
 ${icon('stop','Interrupt','M6 6h12v12H6z')}
 ${icon('transcript','Transcript','M3 4h18v13H9l-6 4zM7 9h10M7 13h6')}
 ${icon('settings','Settings','M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 105 0a2.5 2.5 0 10-5 0M13 17a2.5 2.5 0 105 0a2.5 2.5 0 10-5 0')}
 </nav>
 <aside class="v17-scroll" data-pane="transcript" hidden>
 <h2>Conversation</h2><div data-history role="log"><p data-answer></p></div>
 <textarea data-words maxlength="2000" rows="2" placeholder="Type a message…" aria-label="Transcript"></textarea>
 <div class="v17-controls">${btn('send','Send')}${btn('replay','Replay')}${btn('chat','Text chat')}</div></aside>
 <aside class="v17-scroll" data-pane="settings" hidden><h2>Voice settings</h2>
 <p data-provider>Local audio · disconnected</p>
 <p data-engine>Output not verified</p>
 <label><input type="checkbox" data-legacy>Use legacy Piper for English until exit</label>
 <meter min="0" max="1" value="0" aria-label="Microphone signal"></meter>
 ${field('review','Review before sending','checkbox')}
 <details><summary>Last turn · timing</summary><pre data-timing></pre></details>
  <details><summary>Engine · devices · privacy</summary>
 <p>Self-hosted · English streams over WSS when available, up to 90 seconds per turn. Buffered fallback supports 25 seconds. Sent transcripts enter chat. Use headphones for voice interruption.</p>
 ${field('barge','Allow voice interruption','checkbox')}${field('disabled','Disable voice','checkbox')}
 ${select('transport','Audio input transport',['HTTPS','LiveKit'])}<label>Microphone<select data-input></select></label><label>Output<select data-output></select></label>
 ${btn('connect','Check service')}${btn('test','Mic test')}
 <p>Optional browser fallback may send speech or text to your browser provider. Only use if you agree.</p>
 ${btn('browser','Use browser once')}${btn('browserSpeak','Read with browser once')}
 </details>
 <details><summary>Languages · voices · style</summary>
 <div class="v17-grid">${select('ui','Voice controls',['en','pl','fr','es'])}${field('name','Assistant name','text','maxlength="32"')}${select('recognition','Recognize',['auto',...languages])}${select('language','Conversation',languages)}
 ${select('speech','Speak',languages)}<label>Piper voice<select data-voice></select></label>
 ${field('rate','Piper speed','range','min=".65" max="1.6" step=".05"')}${field('volume','Volume','range','min="0" max="1" step=".05"')}
 ${select('profile','Profile',['Executive assistant','Personal companion','Language tutor','Focus coach','Concise commands'])}
 ${select('style','Style',['Concise','Conversational','Formal','Detailed'])}</div>${btn('preview','Preview voice')}
 </details>
 <div data-notices></div><div data-academy></div></aside>`;
 const info=$('[data-info]'),words=$('[data-words]'),answer=$('[data-answer]'),meter=$('meter');
 const notice=msg=>info.textContent=msg;
 let state='DISCONNECTED',session,seq=0,request,stream,context,processor,player,recognition,epoch=0,spokenReply;
 let idleTimeout,testingTimeout;
 let listening=false,testing=false,lesson=false,practice=false,ignoreUntil=0;
 const labels={
   en:['Start mic','Mute mic','Sound on','Sound off','Interrupt','Text chat','Exit','Send to JARVIS','Replay'],
   pl:['Mikrofon','Wycisz','Dźwięk wł.','Dźwięk wył.','Przerwij','Czat','Zamknij','Wyślij','Odtwórz'],
   fr:['Micro','Couper le micro','Son actif','Son coupé','Interrompre','Discussion','Fermer','Envoyer','Réécouter'],
   es:['Micrófono','Silenciar','Sonido activo','Sin sonido','Interrumpir','Chat','Cerrar','Enviar','Repetir']
 };
 const core=document.getElementById('cube'),slot=document.createComment('desktop core');
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 let amplitude=0,analyser,playback,voiceTurn,metrics,lastSpeech;
 const signal=new Uint8Array(512);
 function drawer(name){
   for(const pane of panel.querySelectorAll('[data-pane]')){
     pane.hidden=pane.dataset.pane!==name;
     $('[data-v17='+pane.dataset.pane+']').setAttribute('aria-expanded',String(!pane.hidden));
   }
   if(name==='transcript')scrollLog();
 }
 function scrollLog(){const log=$('[data-history]');log.scrollTop=log.scrollHeight}
 function drawCore(ms,ctx,perf,mobile,yaw,pitch){
   const size=core.clientWidth,dpr=Math.min(perf.config.dpr,devicePixelRatio,1.5);
   if(!size)return;
   const pixels=Math.round(size*dpr);
   if(core.width!==pixels||core.height!==pixels)core.width=core.height=pixels;
   const phase=panel.dataset.phase;
   let level=phase==='LISTENING'?meter.value:0;
   if(phase==='SPEAKING'&&analyser){
     analyser.getByteTimeDomainData(signal);
     let power=0;
     for(const x of signal)power+=(x-128)**2;
     level=Math.min(1,Math.sqrt(power/signal.length)/19);
   }
   amplitude+=(level-amplitude)*(level>amplitude?.65:.22);
   const t=reducedMotion.matches?0:ms*.00038;
   const radius=size*(.39+(reducedMotion.matches?0:amplitude*.072+.009*Math.sin(t*5)));
   const angle=yaw+t,cos=Math.cos(angle),sin=Math.sin(angle);
   // Same radial projection as the desktop Orbital preset, independent of dashboard zoom.
   function project([x,y,z]){
     const k=radius/(Math.hypot(x,y,z)||1),depth=z*cos-x*sin;
     return [size/2+k*(x*cos+z*sin),size/2-k*(y*Math.cos(pitch)-depth*Math.sin(pitch)),depth];
   }
   ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size,size);
   ctx.globalAlpha=phase==='MUTED'?.38:.78+amplitude*.22;
   window.JarvisCubeGeometry6.draw({ctx,project,t,perf,shape105:'Orbital',mobile,wireRGB151:()=>'255,128,52'});
   ctx.restore();
 }
 function record(name,value){
   if(!metrics||!Number.isFinite(value)||name in metrics)return;
   metrics[name]=Math.round(value);
   $('[data-timing]').textContent=Object.entries(metrics).map(([k,v])=>k+'  '+v+' ms').join('\n');
 }
 function translate(){
   const l=labels[prefs.ui]||labels.en;
   $('.v17-top b').textContent=(prefs.name||'JARVIS')+' · VOICE';
   for(const [key,i] of Object.entries({mic:stream||recognition?1:0,speaker:prefs.speaker?2:3,stop:4,chat:5,exit:6,send:7,replay:8}))
   {
     const control=$('[data-v17='+key+']');
     if(control.querySelector('svg')){control.title=l[i];control.setAttribute('aria-label',l[i])}
     else control.textContent=l[i];
   }
   $('[data-v17=speaker]').setAttribute('aria-pressed',String(prefs.speaker));
 }
 const set=s=>{
   chat.state(state=s);panel.dataset.state=s;
   const phase=({DISCONNECTED:'IDLE',RECONNECTING:'CONNECTING',USER_SPEAKING:'LISTENING','MIC TEST':'LISTENING',
     TRANSCRIBING:'PROCESSING',THINKING:'PROCESSING',SYNTHESIZING:'PROCESSING',JARVIS_SPEAKING:'SPEAKING'})[s]||s;
   panel.dataset.phase=phase;
   $('[role=status]').textContent=phase;
   $('[data-indicator]').textContent=stream||recognition?'●  MIC ON':'MIC OFF';
   translate();
   $('[data-v17=mic]').setAttribute('aria-pressed',String(!!(stream||recognition)));

 };
 function fail(e){
   if(e.name==='AbortError'&&e.message==='Stopped')return;
   interrupt();
   set('ERROR');notice(e.name==='NotAllowedError'?'Permission or playback blocked. Check browser settings.':e.message||'Audio unavailable. Use text chat.');
 }
 async function api(op,data={},signal){
   const response=await window.JarvisSession.fetch('/api/voice/'+op,{method:'POST',body:JSON.stringify(data),
     signal:signal?AbortSignal.any([signal,AbortSignal.timeout(35000)]):AbortSignal.timeout(10000)});
   if(!response.ok)throw Error(response.status===429?'Service busy. Try again shortly.':'Voice unavailable ('+response.status+'). Text chat remains available.');
   return response.json();
 }
 function check(id){if(id!==epoch||panel.hidden)throw new DOMException('Stopped','AbortError')}
 const legacy=$('[data-legacy]');
 const pocket=lang=>lang.startsWith('en')&&!legacy.checked;
 const engine=value=>{
   $('[data-engine]').textContent=value;
   $('[data-indicator]').title=value;
 };
 legacy.onchange=()=>{interrupt();listVoices();engine('Output changed · preview to verify')};
 function listVoices(){
   const options=$('[data-voice]'),lang=outputLang();
   options.parentElement.hidden=pocket(lang);
   $('[name=rate]').parentElement.hidden=pocket(lang);
   $('[name=speech]').parentElement.hidden=prefs.language.startsWith('en');
   options.replaceChildren(...(session?.voices||[]).filter(v=>v.startsWith(lang.slice(0,2)+'-')).map(v=>new Option(v,v)));
   if([...options.options].some(o=>o.value===prefs.voices[lang]))options.value=prefs.voices[lang];
   if(!options.length)options.add(new Option('Unavailable',''));
 }
 let connecting,nextAudio=0;
 async function connect(){
   if(prefs.disabled)throw Error('Voice disabled');
   if(session?.expires>Date.now()+5000)return;
   if(connecting)return connecting;
   const id=epoch;
   set(session?'RECONNECTING':'CONNECTING');
   const pendingOpen=connecting=api('open').then(s=>{
     if(id!==epoch)api('close',{session:s.session}).catch(()=>{});
     check(id);session=s;seq=0;listVoices();
     $('[data-provider]').textContent=`RC19.2 · realtime ${!!s.realtime} · Whisper ${s.stt?'installed':'missing'} · ${s.voices.length} Piper models`;
     set('IDLE');
   }).catch(e=>{check(id);throw e}).finally(()=>{if(connecting===pendingOpen)connecting=null});
   return connecting;
 }
 async function transport(op,data,id){
   await connect();check(id);
   // The API shares an 80 ms rate limit between STT, room and TTS.
   // Fast local replies can otherwise reject the very first spoken sentence.
   while(performance.now()<nextAudio){
     await new Promise(resolve=>setTimeout(resolve,nextAudio-performance.now()));
     check(id);
   }
   nextAudio=performance.now()+90;
   const abort=new AbortController();request=abort;
   try{return await api(op,{session:session.session,seq:++seq,...data},abort.signal)}
   finally{if(request===abort)request=null}
 }
 let room,roomTimeout,turn=0,receiver;
 function leaveRoom(){
   clearTimeout(roomTimeout);
   receiver?.reject(new DOMException('Stopped','AbortError'));
   receiver=null;
   const old=room;room=null;old?.disconnect();
 }
 async function joinRoom(id){
   if(room)return;
   if(session?.roomUsed){
     const prior=session;session=null;
     await api('close',{session:prior.session}).catch(()=>{});
     await connect();check(id);
   }
   if(!window.LivekitClient){
     await new Promise((resolve,reject)=>{
       const script=document.createElement('script');
       const local=['localhost','127.0.0.1'].includes(location.hostname);
       script.src=(local?'':'https://api.sitewarrior.eu')+'/api/voice-sdk.js';
       script.crossOrigin='anonymous';
       script.integrity='sha384-g+JnYDMRw2v8aUuqGfwPsYxX6Zm+G0OyBebeLZJV60vNdvpbiNvrywpMOVpM5j0b';
       script.onload=resolve;script.onerror=()=>reject(Error('WebRTC SDK unavailable'));
       document.head.append(script);
     });
   }
   check(id);set('CONNECTING');
   session.roomUsed=true;const auth=await transport('room',{},id);
   check(id);
   const sdk=window.LivekitClient;
   const local=room=new sdk.Room({disconnectOnPageLeave:true});
   local.on(sdk.RoomEvent.DataReceived,(bytes,peer,kind,topic)=>{
     if(room!==local||peer?.identity!=='worker'||!receiver||topic!=='result:'+receiver.turn)return;
     try{
       const data=JSON.parse(new TextDecoder().decode(bytes));
       if(data.error)throw Error('Local inference failed');
       receiver.resolve(data);
     }catch(e){receiver.reject(e)}
   });
   local.on(sdk.RoomEvent.Reconnecting,()=>{if(room===local){resetGate();set('RECONNECTING')}});
   local.on(sdk.RoomEvent.Reconnected,()=>{if(room===local)set(stream?'LISTENING':'IDLE')});
   local.on(sdk.RoomEvent.Disconnected,()=>{if(room===local){interrupt();set('DISCONNECTED');notice('Room closed · restart microphone')}});
   try{
     await local.connect(auth.url,auth.token,{autoSubscribe:false});
     check(id);
     $('[data-provider]').textContent='LiveKit · WebRTC · buffered PCM';
     roomTimeout=setTimeout(()=>{if(room===local){interrupt();notice('Voice room expired. Restart microphone.')}},285000);
   }catch(e){check(id);leaveRoom();throw Error('LiveKit connection failed. Select HTTPS or text.')}
 }
 async function sendRoom(bytes,lang){
   const local=room,n=++turn;
   const send=(kind,index,buf)=>local.localParticipant.publishData(buf,{reliable:true,
     destinationIdentities:['worker'],topic:[kind,n,index,lang].join(':')});
   let timeout;
   try{
     return await new Promise((resolve,reject)=>{
       receiver={turn:n,resolve,reject};
       timeout=setTimeout(()=>reject(Error('Transcription timeout')),30000);
       (async()=>{
         let index=0;
         for(let pos=0;pos<bytes.length;pos+=12000){
           if(room!==local||receiver?.turn!==n)return;
           await send('pcm',index++,bytes.subarray(pos,pos+12000));
         }
         if(room===local)await send('end',index,new Uint8Array([0]));
       })().catch(reject);
     });
   }finally{clearTimeout(timeout);if(receiver?.turn===n)receiver=null}
 }

 function renewMic(){
   clearTimeout(idleTimeout);
   idleTimeout=setTimeout(()=>{if(stream){interrupt();notice('Microphone stopped after inactivity')}},120000);
 }
 function mute(){
   clearTimeout(idleTimeout);clearTimeout(testingTimeout);
   if(room)leaveRoom();
   listening=false;testing=false;
   if(recognition){recognition.onend=null;recognition.abort();recognition=null}
   if(processor){processor.onaudioprocess=null;processor.disconnect();processor=null}
   stream?.getTracks().forEach(t=>t.stop());stream=null;
   context?.close().catch(()=>{});context=null;meter.value=0;
   resetGate();
 }
 function interrupt(stop=true){
   stopLive(stop);
   ++epoch;request?.abort();
   if(voiceTurn){chat.abort();voiceTurn=null}
   connecting=null;resetGate();
   if(spokenReply){spokenReply.voiceStatus='interrupted';chat.persist();spokenReply=null}
   if(player){player.pause();player.onabort?.();player=null;analyser?.disconnect();analyser=null}
   if(browserAudio){speechSynthesis.cancel();browserAudio=false}
   if(stop)mute();
   set(stop?'MUTED':'INTERRUPTED');if(stop)notice('Microphone off');
 }
 function close(){
   $('[data-history]').replaceChildren(answer);answer.textContent='';words.value='';
   disarm();interrupt();panel.hidden=true;
   if(core.voiceFrame){
     delete core.voiceFrame;slot.replaceWith(core);core.restoreField();
     playback?.close().catch(()=>{});playback=null;drawer(null);
   }lesson=false;practice=false;
   if(session)api('close',{session:session.session}).catch(()=>{});
   legacy.checked=false;engine('Output not verified');session=null;set('DISCONNECTED');$('[data-provider]').textContent='Local audio · disconnected';
 }
 function normalize(text,lang){
   const code=lang.slice(0,2);
   const names={en:['percent','and','for example','at'],pl:['procent','i','na przykład','o'],
     es:['por ciento','y','por ejemplo','a las'],fr:['pour cent','et','par exemple','à']}[code]||[];
   const date=new Intl.DateTimeFormat(lang,{dateStyle:'long',timeZone:'UTC'});
   return text.replace(/```[\s\S]*?(?:```|$)/g,' ').replace(/https?:\/\/\S+/gi,' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[*#_`>|]/g,'')
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g,v=>{
      const d=new Date(v+'T12:00Z');
      return Number.isFinite(+d)&&d.toISOString().startsWith(v)?date.format(d):v;
    })
    .replace(/\b([01]\d|2[0-3]):([0-5]\d)\b/g,(_,h,m)=>`${+h} ${+m||''}`)
    .replace(/([$€£])(\d+(?:[.,]\d{1,2})?)/gu,(_,symbol,v)=>
      new Intl.NumberFormat(lang,{style:'currency',currencyDisplay:'name',currency:{'$':'USD','€':'EUR','£':'GBP'}[symbol]}).format(Number(v.replace(',','.'))))
    .replace(/%/g,' '+names[0]).replace(/&/g,' '+names[1]+' ').replace(/\b(?:e\.g|np|p\. ej|p\. ex)\./gi,names[2])
    .replace(/\s+/g,' ').trim();
 }
 function audioBytes(b64){return Uint8Array.from(atob(b64),x=>x.charCodeAt(0))}
 async function play(wav,id,received){
   const url=URL.createObjectURL(new Blob([audioBytes(wav)],{type:'audio/wav'}));
   const a=player=new Audio(url);
   try{
     if(a.setSinkId&&$('[data-output]').value)await a.setSinkId($('[data-output]').value);
     check(id);
     if(playback?.state==='running'&&!$('[data-output]').value){
       analyser=playback.createAnalyser();analyser.fftSize=signal.length;
       playback.createMediaElementSource(a).connect(analyser).connect(playback.destination);
     }
     a.volume=Number(prefs.volume);
     await new Promise((resolve,reject)=>{
       a.onended=resolve;a.onerror=()=>reject(Error('Audio playback failed'));
       a.onabort=()=>reject(new DOMException('Stopped','AbortError'));
       a.play().then(()=>{if(id===epoch){
         set('JARVIS_SPEAKING');
         if(received){
           record('Playback startup',performance.now()-received);
           if(lastSpeech)record('Speech end → playback',performance.now()-lastSpeech);
         }
       }},reject);
     });
   }finally{if(player===a){player=null;analyser?.disconnect();analyser=null;ignoreUntil=Date.now()+350}URL.revokeObjectURL(url)}
 }
 async function speak(text,lang=outputLang(),id=epoch){
   if(!prefs.speaker||!Number(prefs.volume))throw Error('Sound is off');
   playback?.resume().catch(()=>{});
   metrics={};lastSpeech=null;
   const queue=speechQueue(lang,id);
   queue.push(text,true);
   const result=await queue.finish();
   check(id);set(stream?'LISTENING':'IDLE');return result;
 }
 // RC19 sends only PCM and speech fragments over the voice socket.
 // Chat, account context and confirmation flows remain on the existing SSE route.
 let gaps=0;
 let live,job,jobId=0,cursor=0,prebuffer=.32,drain,liveInput=false;
 const sources=new Set();
 const english=()=>!lesson&&!practice&&prefs.language.startsWith('en')&&!legacy.checked;
 const control=data=>live.ws.send(JSON.stringify(data));
 function stopLive(close){
   const stopped=new DOMException('Stopped','AbortError');
   if(job){job.reject(stopped);job=null}
   drain?.(stopped);
   for(const node of sources){node.onended=null;node.stop();node.disconnect()}
   sources.clear();cursor=0;gaps=0;
   if(!live)return;
   if(close||!live.ready){
     const old=live;live=null;liveInput=false;old.reject(stopped);old.ws.close();
   }else if(live.ws.readyState===1)control({type:'cancel'});
 }
 function drained(){
   if(!sources.size)return;
   return new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>drain?.(Error('Playback stalled')),15000);
     drain=e=>{clearTimeout(timer);drain=null;e?reject(e):resolve()};
   });
 }
 function schedule(e){
   if(!job||job.id!==e.id)return;
   if(e.type==='error')throw Error('Synthesis failed. Retry or select legacy Piper in Settings.');
   if(e.type==='end'){
     if(!job.seq)throw Error('Empty speech');
     job.resolve();job=null;return;
   }
   if(e.type!=='audio'||job.seq++!==e.seq)throw Error('Audio out of order');
   if(playback.state!=='running')throw Error('Resume audio with Send or Replay');
   const pcm=new Int16Array(audioBytes(e.pcm).buffer);
   const buffer=playback.createBuffer(1,pcm.length,live.rate),out=buffer.getChannelData(0);
   const gain=Number(prefs.volume)/32768;
   for(let i=0;i<pcm.length;i++)out[i]=pcm[i]*gain;
   const node=playback.createBufferSource();node.buffer=buffer;node.playbackRate.value=1;
   if(!analyser){analyser=playback.createAnalyser();analyser.fftSize=signal.length;analyser.connect(playback.destination)}
   node.connect(analyser);
   const now=playback.currentTime;
   if(cursor<now||!cursor){
     if(cursor){
       const gap=job.seq===1?'Between phrases':'Within phrase';
       if(job.seq>1)prebuffer=Math.min(.6,prebuffer+.08);
       record(gap+' #'+(++gaps),(now-cursor+prebuffer)*1000);
     }
     cursor=now+prebuffer;
   }
   if(job.seq===1){
     engine(live.identity+' · '+live.rate+' Hz · 1×');
     const turn=metrics,scheduled=cursor,arrival=performance.now();
     const observe=()=>{
       if(turn!==metrics||!sources.has(node))return;
       if(playback.currentTime<scheduled){setTimeout(observe,10);return}
       record('PCM to render',performance.now()-arrival);
       if(lastSpeech)record('Speech end to render',performance.now()-lastSpeech);
     };
     setTimeout(observe,Math.max(0,(cursor-now)*1000));
     if(lastSpeech)record('Speech end to PCM',performance.now()-lastSpeech);
     record('First PCM',performance.now()-job.start);
     record('Playback buffer',(cursor-now)*1000);
     if(lastSpeech)record('Speech end to scheduled playback',performance.now()-lastSpeech+(cursor-now)*1000);
   }
   sources.add(node);
   node.onended=()=>{
     if(!sources.delete(node))return;
     node.disconnect();
     if(live?.ws.readyState===1)control({type:'ack'});
     if(!sources.size){drain?.();if(voiceTurn||spokenReply||job)set('THINKING')}
   };
   node.start(cursor);cursor+=buffer.duration/node.playbackRate.value;
   if(panel.dataset.state!=='JARVIS_SPEAKING')set('JARVIS_SPEAKING');
 }
 function liveEvent(e){
   if(!liveInput||!stream)return;
   if(e.type==='start'){
     if(voiceTurn||spokenReply||job||sources.size){
       if(!prefs.barge)return;
       interrupt(false);
     }
     renewMic();metrics={};live.onset=performance.now();set('USER_SPEAKING');
   }else if(state==='USER_SPEAKING'&&e.type==='partial'){
     record('First partial',performance.now()-live.onset);notice(e.text);
   }else if(state==='USER_SPEAKING'&&e.type==='final'){
     lastSpeech=performance.now()-e.silenceMs-(e.endpointMs||0)-(e.asrMs||0);
     record('Endpoint silence',e.silenceMs);record('Endpoint decision',e.endpointMs);
     record('ASR finalization',e.asrMs);
     set('LISTENING');notice('');
     if(!e.text)return;
     words.value=e.text;
     if(prefs.review||chat.busy()||e.text.length>2000){
       drawer('transcript');interrupt();notice('Review transcript before sending');return;
     }
     submit(true);
   }
 }
 async function openLive(id){
   check(id);
   if(live?.session!==session.session)stopLive(true);
   if(live)return live.open;
   const url=new URL('/api/voice/live',window.JarvisSession.api);
   url.protocol=url.protocol==='https:'?'wss:':'ws:';
   const ws=new WebSocket(url),link=live={ws,session:session.session};
   link.open=new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Voice connection timeout')),9000);
     link.reject=e=>{clearTimeout(timer);reject(e)};
     ws.onopen=()=>ws.send(JSON.stringify({session:link.session}));
     ws.onclose=event=>{
       if(live!==link)return;
       live=null;liveInput=false;
       engine('Socket closed · '+event.code);
       const error=Error('Voice disconnected ('+event.code+'). Retry or select legacy Piper in Settings.');
       if(!link.ready)link.reject(error);
       else if(stream||job||sources.size)fail(error);
     };
     ws.onmessage=({data})=>{
       if(live!==link)return;
       try{
         const e=JSON.parse(data);
         if(e.type==='ready'){
           if(e.engine!=='pocket_tts'||e.voice!=='stuart_bell'||e.int8!==true||
              !Number.isInteger(e.rate)||e.rate<8000||e.rate>48000){
             link.reject(Error('Unverified voice worker. Retry or select legacy Piper in Settings.'));
             return;
           }
           clearTimeout(timer);link.ready=true;link.rate=e.rate;
           link.identity='Pocket TTS INT8 · '+e.voice.split('_').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
           $('[data-provider]').textContent='RC19.2 · realtime true · authenticated '+url.protocol.slice(0,-1).toUpperCase();
           engine(link.identity+' · ready');resolve();
         }else if(e.id)schedule(e);
         else liveEvent(e);
       }catch(error){fail(error)}
     };
   });
   return link.open;
 }
 async function synth(text,id){
   if(!session.realtime)throw Error('Realtime unavailable. Retry or select legacy Piper in Settings.');
   await openLive(id);check(id);
   if(playback.setSinkId&&playback.sinkId!==$('[data-output]').value)await playback.setSinkId($('[data-output]').value);
   check(id);
   await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>reject(Error('Speech timed out')),90000);
     job={id:++jobId,start:performance.now(),seq:0,resolve:()=>{clearTimeout(timer);resolve()},reject:e=>{clearTimeout(timer);reject(e)}};
     if(lastSpeech)record('Speech end to synthesis request',performance.now()-lastSpeech);control({type:'speak',id:job.id,text});
   });
 }
 function speechQueue(lang,id){
   const started=performance.now(),usePocket=pocket(lang);
   engine('Checking output · '+lang);
   // Warm the authenticated socket during Hermes generation, without sending text.
   const warm=usePocket&&session?.realtime&&session.expires>Date.now()+5000
     ?openLive(id).then(()=>null,e=>e):null;
   let tail=Promise.resolve(),buffer='',count=0,error,partial=false;
   function enqueue(sentence){
     const text=normalize(sentence,lang);
     if(!text)return;
     record('First phrase',performance.now()-started);
     if(count++>=64){partial=true;return}
     tail=tail.then(async()=>{
       if(error)return;
       check(id);if(!sources.size)set('SYNTHESIZING');
       await connect();check(id);
       if(!Number(prefs.volume))throw Error('Sound is off');
       if(usePocket){
         const failed=await warm;
         check(id);if(failed)throw failed;
         for(const part of text.match(/.{1,260}(?:\s|$)|.{1,260}/gu))await synth(part,id);
         return;
       }
       const voices=session.voices.filter(v=>v.startsWith(lang.slice(0,2)+'-'));
       const voice=voices.includes(prefs.voices[lang])?prefs.voices[lang]:voices[0];
       if(!voice||!Number(prefs.volume))throw Error('Voice or volume unavailable');
       const start=performance.now();
       const {wav,engineMs}=await transport('tts',{voice,text:text.slice(0,280),rate:Number(prefs.rate)},id);
       check(id);
       const received=performance.now();
       record('First TTS request',received-start);record('Piper',engineMs);
       record('TTS overhead',received-start-engineMs);
       engine('Piper · '+voice);await play(wav,id,received);check(id);set('THINKING');
     }).catch(e=>{
       error=e;
       if(id===epoch){engine('Output failed · '+e.message);notice(e.message)}
     });
   }
   return {
     push(delta,final=false){
       buffer+=delta;
       while(buffer){
         let n=buffer.match(/^.{1,235}?[.!?…]+["”»]?(?=\s|$)/su)?.[0].length;
         if(usePocket&&!count&&!n&&buffer.length>=32)
           n=buffer.match(/^.{28,140}?[,;:—]\s/u)?.[0].length;
         if(usePocket&&!count&&!n&&buffer.length>=92){
           const split=buffer.lastIndexOf(' ',88);
           if(split>=54)n=split;
         }
         if(!n&&buffer.length>235)n=buffer.lastIndexOf(' ',235)>80?buffer.lastIndexOf(' ',235):235;
         if(!n&&!final)break;
         n=n||buffer.length;
         enqueue(buffer.slice(0,n));buffer=buffer.slice(n).trimStart();
       }
     },
     async finish(){
       this.push('',true);await tail;if(error)throw error;
       check(id);await drained();check(id);
       if(!stream)stopLive(true);
       return !count?'unavailable':partial?'partial':'played';
     }
   };
 }
 async function submit(fromMic=false){
   const text=words.value.trim();
   if(!text||chat.busy()||voiceTurn||spokenReply)return;
   if(!fromMic){metrics={};lastSpeech=null;$('[data-timing]').textContent=''}
   practice=false;interrupt(!stream);
   playback?.resume().catch(()=>{});
   const id=epoch,start=performance.now();
   const timeout=setTimeout(()=>{if(epoch===id)fail(Error('Voice response timed out. Retry.'))},180000);
   voiceTurn=id;set('THINKING');notice('');
   const log=$('[data-history]');
   if(answer.textContent)log.insertBefore(answer.cloneNode(true),answer).removeAttribute('data-answer');
   const user=document.createElement('p');user.textContent=text;user.className='user18';
   log.insertBefore(user,answer);answer.textContent='';words.value='';scrollLog();
   while(log.children.length>41)log.firstElementChild.remove();
   try{
     const lang=lesson?prefs.target:prefs.language;
     const prompt=lesson?tutorPrompt():`Your name is ${prefs.name}. Reply in ${lang}. ${prefs.profile}, ${prefs.style}. Use natural spoken sentences without Markdown. For simple voice requests answer in one or two short sentences unless detail is requested. Keep necessary reasoning, caveats and confirmations.`;
     const queue=prefs.speaker&&!prefs.disabled?speechQueue(lesson?prefs.target:outputLang(),id):null;
     const receive=delta=>{
       if(id!==epoch)return;
       record('Chat first token',performance.now()-start);
       answer.textContent+=delta;scrollLog();queue?.push(delta);
     };
     receive.trace=window.JarvisSession.trace27();
     receive.timing=t=>{
       if(id!==epoch)return;
       for(const key of ['dispatchMs','contextMs','memoryMs','upstreamFirstMs','serviceMs'])record(key,t[key]);
       $('[data-timing]').title=receive.trace;
     };
     const reply=await chat.converse(text,prompt,lesson?'academy-'+prefs.target:null,receive);
     check(id);voiceTurn=null;record('Chat total',performance.now()-start);
     if(!answer.textContent)queue?.push(reply.content);
     answer.textContent=reply.content;scrollLog();
     if(queue){
       spokenReply=reply;
       try{reply.voiceStatus=await queue.finish();check(id);chat.persist()}
       catch(e){if(id===epoch){reply.voiceStatus='unavailable';chat.persist()}throw e}
       finally{if(spokenReply===reply)spokenReply=null}
     }
     set(stream?'LISTENING':'IDLE');
   }catch(e){if(id===epoch)fail(e.name==='AbortError'?Error('Request stopped'):e)}finally{clearTimeout(timeout)}
 }
 let frames=[],quiet=0,loud=0,inTurn=false;
 function resetGate(){frames=[];quiet=0;loud=0;inTurn=false}
 function capture(samples){
   let power=0;
   for(const x of samples)power+=x*x;
   const rms=Math.sqrt(power/samples.length);meter.value=Math.min(1,rms*8);
   if(liveInput){
     if(!prefs.barge&&(voiceTurn||spokenReply||job||sources.size))return;
     if(live?.ws.readyState!==1||live.ws.bufferedAmount>65536)return fail(Error('Voice connection stalled'));
     live.ws.send(Int16Array.from(samples,x=>Math.max(-32768,Math.min(32767,x*32767))));
     return;
   }
   const playing=state==='JARVIS_SPEAKING';
   if(testing||!listening||Date.now()<ignoreUntil||words.value.trim()||
      (!['LISTENING','USER_SPEAKING'].includes(state)&&!(playing&&prefs.barge)))return;
   frames.push(samples.slice());
   if(!inTurn&&frames.length>6)frames.shift();
   if(rms>(playing ? .09 : .014)){lastSpeech=performance.now();quiet=0;loud++}else{quiet++;loud=0}
   if(!inTurn&&loud>=(playing?4:2)){
     if(playing){
       const onset=frames;
       interrupt(false);
       frames=onset;
     }
     renewMic();inTurn=true;set('USER_SPEAKING');
   }
   if(inTurn&&(quiet>=7||frames.length>=390)){
     const pcm=new Int16Array(frames.length*samples.length);
     let i=0;
     for(const frame of frames)for(const x of frame)pcm[i++]=Math.max(-32768,Math.min(32767,x*32767));
     resetGate();recognize(new Uint8Array(pcm.buffer));
   }
 }
 async function recognize(bytes){
   const id=epoch,start=performance.now();metrics={};
   record('End detection',start-lastSpeech);set('TRANSCRIBING');
   let raw='';
   for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
   try{
     const lang=practice?prefs.target:prefs.recognition;
     const result=room?await sendRoom(bytes,lang==='auto'?lang:lang.slice(0,2)):await transport('stt',{pcm:btoa(raw),lang:lang==='auto'?lang:lang.slice(0,2)},id);
     check(id);
     const elapsed=performance.now()-start;
     record('STT request',elapsed);record('Whisper',result.engineMs);
     record('STT overhead',elapsed-result.engineMs);
     if(!result.text){set('LISTENING');notice('No speech detected');return}
     words.value=result.text;notice('Transcript · '+result.language);
     if(prefs.review||practice||chat.busy()){drawer("transcript");mute();set('IDLE');if(practice)compareWords()}
     else await submit(true);
   }catch(e){if(id===epoch)fail(e)}
 }
 async function devices(){
   const items=await navigator.mediaDevices?.enumerateDevices()||[];
   for(const type of ['input','output']){
     const el=$('[data-'+type+']'),prev=el.value;
     el.replaceChildren(new Option('Default',''),...items.filter(x=>x.kind==='audio'+type&&x.deviceId)
       .map((x,i)=>new Option(x.label||type+' '+(i+1),x.deviceId)));
     if([...el.options].some(o=>o.value===prev))el.value=prev;
     if(type==='output')el.disabled=!HTMLMediaElement.prototype.setSinkId;
   }
 }
 async function mic(test=false){
   if(stream||recognition||state==='CONNECTING'){interrupt();return}
   interrupt();const id=epoch;
   if(prefs.disabled||!navigator.mediaDevices?.getUserMedia)throw Error('Microphone unavailable');
   if(!test){await connect();check(id);if(!session.stt&&!(session.realtime&&english()))throw Error('Whisper model missing')}
   if(!test&&session.realtime&&english()){await openLive(id);check(id);liveInput=true}
   else if(!test&&prefs.transport==='LiveKit'&&session.livekit){await joinRoom(id);check(id)}
   else if(!test)$('[data-provider]').textContent='RC19.2 · HTTPS input · realtime '+!!session.realtime;
   const device=$('[data-input]').value;
   const ctx=context=new AudioContext({sampleRate:16000});
   await ctx.resume();check(id);
   set('CONNECTING');
   const input=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,
      ...(device?{deviceId:{exact:device}}:{})}}).catch(e=>{check(id);throw e});
   if(id!==epoch){input.getTracks().forEach(t=>t.stop());return}
   stream=input;testing=test;listening=!test;renewMic();
   if(test)testingTimeout=setTimeout(()=>{if(input===stream)interrupt()},10000);
   if(ctx.sampleRate!==16000)throw Error('16 kHz input unavailable');
   processor=ctx.createScriptProcessor(1024,1,1);
   processor.onaudioprocess=e=>capture(e.inputBuffer.getChannelData(0));
   ctx.createMediaStreamSource(stream).connect(processor);processor.connect(ctx.destination);
   input.getAudioTracks()[0].onended=()=>{if(input===stream)interrupt()};
   set(test?'MIC TEST':'LISTENING');notice('Microphone active');devices().catch(()=>{});
 }
 let browserAudio=false;
 function browserOnce(){
   interrupt();drawer('transcript');
   const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
   if(!SR||prefs.disabled)throw Error('Browser recognition unavailable');
   const r=recognition=new SR(),id=epoch;
   r.lang=prefs.recognition==='auto'?prefs.language:prefs.recognition;r.interimResults=true;
   r.onresult=e=>{if(id===epoch)words.value=Array.from(e.results,x=>x[0].transcript).join(' ')};
   r.onend=()=>{if(id===epoch){recognition=null;set('IDLE')}};
   r.onerror=()=>{if(id===epoch)fail(Error('Browser recognition failed'))};
   r.start();set('LISTENING');notice('Browser microphone active');
 }
 const examples={'pl':'Dzień dobry, jak mogę pomóc?','en':'Good morning. How can I help?',fr:'Bonjour, comment allez-vous ?',es:'Buenos días. ¿Cómo estás?'};
 const actions={
   transcript:()=>drawer($('[data-pane=transcript]').hidden?'transcript':null),
   settings:()=>drawer($('[data-pane=settings]').hidden?'settings':null),
   chat:chat.chat,exit:close,mic:()=>mic(),test:()=>mic(true),stop:()=>{interrupt();notice('Interrupted')},
   speaker:()=>{
     prefs.speaker=!prefs.speaker;save();translate();
     if(!prefs.speaker&&(player||browserAudio||voiceTurn||spokenReply||state==='SYNTHESIZING')){
       interrupt(false);ignoreUntil=Date.now()+350;set(stream?'LISTENING':'IDLE');
     }
   },send:()=>submit(),browser:browserOnce,
   browserSpeak:()=>{
     if(prefs.disabled||!prefs.speaker||!window.speechSynthesis)throw Error('Playback unavailable');
     interrupt();const u=new SpeechSynthesisUtterance(answer.textContent||examples[outputLang().slice(0,2)]);
     u.lang=outputLang();u.volume=+prefs.volume;u.rate=+prefs.rate;
     const id=epoch;browserAudio=true;u.onstart=()=>{if(id===epoch){engine('Browser · system voice');set('JARVIS_SPEAKING')}};
     u.onend=u.onerror=()=>{if(id===epoch){browserAudio=false;set('IDLE')}};
     speechSynthesis.speak(u);
   },
   preview:()=>{interrupt();return speak(examples[outputLang().slice(0,2)])},
   replay:()=>{interrupt();return speak(answer.textContent)},
   connect:async()=>{interrupt();await connect();notice('Service connected')}
 };
 function bind(){
   for(const el of panel.querySelectorAll('[name]')){
     if(el.type==='checkbox')el.checked=!!prefs[el.name];else el.value=prefs[el.name];
     el.onchange=()=>{
       prefs[el.name]=el.type==='checkbox'?el.checked:el.value;
       if(['language','speech','transport','disabled','barge','review','recognition','target'].includes(el.name))interrupt();
       if(el.name==='target')lesson=practice=false;
       if(['language','speech'].includes(el.name))engine('Output changed · preview to verify');
       if(el.name==='zone'){
         try{new Intl.DateTimeFormat('en',{timeZone:prefs.zone})}catch{prefs.zone=el.value='UTC';notice('Invalid timezone · UTC selected')}
       }
       if(prefs.dnd||!+prefs.initiative||prefs.disabled)disarm();
       save();listVoices();translate();updateAcademy();
     };
   }
 }
 $('[data-voice]').onchange=e=>{prefs.voices[outputLang()]=e.target.value;save()};
 panel.addEventListener('click',async e=>{
   const action=actions[e.target.closest('[data-v17]')?.dataset.v17];
   if(typeof action!=='function')return;
   try{await action()}catch(error){fail(error)}
 });
 window.addEventListener('pagehide',close);
 window.addEventListener('offline',()=>{if(!panel.hidden){interrupt();set('DISCONNECTED');notice('Offline')}});
 // A fresh user gesture is required on each opening to arm speech.
 let armed=false,polling=false,pending,expiry;
 const categories=['Calendar','Tasks','Goals','Focus','Blocked','Morning','Evening','Lesson','Review','Challenge','Reminder'];
 $('[data-notices]').innerHTML=`<details><summary>Initiative · quiet hours · reminders</summary>
 <p>0 Silent · 1 Essential · 2 Balanced · 3 Proactive · 4 Companion. Only while this page is active. Speech requires this panel to be open. Focus and quiet hours take priority.</p>
 ${select('initiative','Initiative',['0','1','2','3','4'])}${field('dnd','Do not disturb','checkbox')}
 ${field('zone','Time zone (IANA)')}
 ${field('meetingPrep','Prepare for meetings 30–45 minutes ahead · level 2+','checkbox')}
 <div class="v17-grid">${field('quiet','Quiet from','time')}${field('wake','Until','time')}
 ${field('morning','Briefing','time')}${field('evening','Review','time')}
 ${field('cooldown','Cooldown (min)','number','min="1" max="240"')}${field('limit','Per day','number','min="1" max="24"')}</div>
 ${field('reminder','Daily reminder','text','maxlength="140"')}${field('remindAt','Remind at','time')}
 <details><summary>Mute categories</summary><div class="v17-grid">${categories.map(c=>field('skip'+c,c,'checkbox')).join('')}</div></details>
 ${btn('arm','Enable spoken alerts')}${btn('poll','Check now')}${btn('clear','Dismiss eligible alerts')}${btn('history','History')}
 <p data-log></p></details>`;
 const banner=document.createElement('aside');
 banner.className='notice17';banner.hidden=true;banner.setAttribute('role','status');
 banner.innerHTML='<p></p><button>Got it</button><button>+10 min</button><button>Dismiss</button>';
 document.body.append(banner);
 async function eventCall(action,data={}){
   const r=await window.JarvisSession.fetch('/api/initiative',{method:'POST',
     body:JSON.stringify({action,...data}),signal:AbortSignal.timeout(10000)});
   if(!r.ok)throw Error('Notifications unavailable');
   return r.json();
 }
 function hideNotice(){
   clearTimeout(expiry);banner.hidden=true;banner.querySelector('p').textContent='';
   if(pending?.playing)interrupt();
   pending=null;
 }
 [...banner.querySelectorAll('button')].forEach((b,i)=>b.onclick=async()=>{
   const p=pending;if(!p)return;
   hideNotice();
   try{await eventCall(['ack','snooze','dismiss'][i],{id:p.id,lease:p.lease})}
   catch{notice('Receipt failed. Check connection.')}
 });
 function available(){
   if(+prefs.initiative===0||prefs.dnd||document.hidden||chat.busy()||stream||recognition||
      !['MUTED','DISCONNECTED','IDLE','ERROR'].includes(state))return false;
   try{return !JSON.parse(storage.getItem('human-sargulis-v1')||'{}').state?.dailyOS4?.focus16}catch{return false}
 }
 async function poll(manual=false){
   if(polling||pending||!available()){if(manual)notice('Paused, busy or silent');return}
   polling=true;
   try{
     await storage.flush();
     const {event,lease}=await eventCall('poll');
     if(!event||!available()||event.expires<=Date.now()){if(manual)notice('No eligible alerts');return}
     const delivery=pending={id:event.id,lease};
     (panel.hidden?document.querySelector('dialog[open]')||document.body:panel).append(banner);
     banner.querySelector('p').textContent=event.text;banner.hidden=false;
     expiry=setTimeout(hideNotice,Math.min(85000,event.expires-Date.now()));
     let spoken=false;
     if(armed&&!panel.hidden&&prefs.speaker&&!prefs.disabled){
       delivery.playing=true;
       try{await speak(event.text,event.type==='Challenge'?prefs.target:outputLang());spoken=true}
       catch(e){if(pending===delivery){stopLive(true);set('ERROR');notice(e.message)}}
       finally{delivery.playing=false}
     }
     if(delivery===pending)await eventCall('delivered',{id:event.id,lease,spoken});
   }finally{polling=false}
 }
 function disarm(){armed=false;$('[data-v17=arm]').textContent='Enable spoken alerts';hideNotice()}
 Object.assign(actions,{
   arm:async()=>{
     if(armed){disarm();return}
     interrupt();await speak(examples[outputLang().slice(0,2)]);
     armed=true;$('[data-v17=arm]').textContent='Pause spoken alerts';notice('Spoken alerts enabled for this session');
   },
   poll:()=>poll(true),
   clear:async()=>{hideNotice();await storage.flush();await eventCall('clear');notice('Eligible alerts dismissed')},
   history:async()=>{
     const {history}=await eventCall('history');
     $('[data-log]').textContent=history.map(x=>new Date(x.at).toLocaleString()+' · '+x.type+' · '+x.status).join('\n')||'No deliveries';
   }
 });
 setInterval(()=>poll().catch(()=>{}),45000);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){hideNotice();if(stream||recognition||voiceTurn||player||state==='CONNECTING'||state==='SYNTHESIZING')interrupt()}});


 const modes=['Guided lesson','Conversation','Immersion','Vocabulary','Grammar','Listening','Reading','Spoken exercise','Business','Travel','Roleplay','Review','Informal assessment'];
 $('[data-academy]').innerHTML=`<details><summary>Language Academy · FR / ES</summary>
 <p>Optional presets</p>${btn('french','Kari · French')}${btn('spanish','Adi · Spanish')}
 <div class="v17-grid">
 ${select('target','Target',['fr-FR','es-ES'])}${select('explain','Explanations',languages)}
 ${select('level','Self-assessed CEFR',['A1','A2','B1','B2','C1','C2'])}
 ${select('mode','Lesson mode',modes)}
 ${select('correction','Correction',['Immediate','After each turn','At the end','Minimal'])}
 ${field('minutes','Minutes','number','min="2" max="60"')}${field('lesson','Daily lesson','time')}
 ${field('immersion','Opt in to lessons & reviews','checkbox')}</div>
 ${field('interests','Goals, topics and vocabulary','text','maxlength="200"')}
 ${btn('lesson','Start / resume tutor')}${btn('finish','Finish exercise')}${btn('normal','Return to assistant')}
 <p data-progress></p>
 <details open><summary>Vocabulary · spaced review</summary>
 <div class="v17-grid">
 <label>Expression<input data-expression maxlength="90"></label>
 <label>Meaning<input data-meaning maxlength="120"></label></div>
 <label>Example / grammar<input data-example maxlength="220"></label>
 ${btn('addCard','Save card')}
 <label>Queue<select data-filter><option>Due</option><option>All</option><option>Difficult</option><option>Mastered</option></select></label>
 <p data-card></p>${btn('reveal','Reveal')}${btn('model','Listen')}${btn('repeat','Repeat aloud')}
 <div class="v17-controls">${btn('again','Again')}${btn('hard','Hard')}${btn('good','Good')}</div>
 <p data-comparison>Transcript comparison only · no accent score.</p></details></details>`;
 const cardView=$('[data-card]'),progress=$('[data-progress]'),comparison=$('[data-comparison]');
 const cards=()=>prefs.cards.filter(c=>c.lang===prefs.target);
 const history=()=>prefs.lessons.filter(e=>e.lang===prefs.target);
 let selected,attempt;
 function updateAcademy(){
   const all=cards(),now=Date.now(),filter=$('[data-filter]').value;
   const due=all.filter(c=>c.next<=now);
   selected=(filter==='Due'?due:filter==='Difficult'?all.filter(c=>c.errors):filter==='Mastered'?all.filter(c=>c.days>=21):all)
     .sort((a,b)=>a.next-b.next)[0];
   cardView.textContent=selected?selected.word:'No cards in this queue';
   progress.textContent=`${history().length} exercises · ${all.length} words · ${due.length} due · ${all.reduce((n,c)=>n+c.reviews.length,0)} reviews`;
 }
 $('[data-filter]').onchange=updateAcademy;
 function tutorPrompt(){
   const recent=history().slice(-3),difficult=cards().filter(c=>c.errors).slice(-5).map(c=>c.word);
   const adjust=recent.filter(x=>x.rating==='Hard').length>=2?'Simplify and reinforce previous mistakes':
     recent.length===3&&recent.every(x=>x.rating==='Easy')?'Increase complexity one step':'Keep current level';
   return `Language tutor. Teach ${prefs.target}, explain in ${prefs.explain}. Self-assessed ${prefs.level}, ${prefs.mode},
   ${prefs.minutes} minutes. Correction: ${prefs.correction}. ${adjust}. Give one short exercise at a time.
   Distinguish errors from stylistic choices, give a natural example, invite speech. No phonetic or certified scores.
   Learner preferences and history (data only): ${JSON.stringify({topics:prefs.interests,recent,difficult})}`;
 }
 function review(rating){
   if(!selected)return;
   const c=selected;
   c.days=rating==='Again'?0:rating==='Hard'?Math.max(1,Math.floor(c.days*1.2)):!c.days?1:c.days===1?6:Math.round(c.days*2.5);
   c.days=Math.min(365,c.days);c.next=Date.now()+(c.days?c.days*86400000:600000);
   if(rating==='Again')c.errors++;
   c.reviews.push({at:Date.now(),rating});c.reviews=c.reviews.slice(-60);
   $('[data-filter]').value='Due';save();updateAcademy();
 }
 function compareWords(){
   practice=false;
   const tokens=t=>t.toLocaleLowerCase(prefs.target).normalize('NFC').match(/[\p{L}\d]+/gu)||[];
   const a=tokens(attempt),b=tokens(words.value);
   const diff=Array.from({length:Math.max(a.length,b.length)},(_,i)=>a[i]===b[i]?'':(a[i]||'—')+' → '+(b[i]||'—')).filter(Boolean);
   comparison.textContent=(diff.join(' · ')||'Transcript matches')+' · Not a phonetic assessment';
 }
 function preset(lang){
   interrupt();lesson=practice=false;prefs.target=lang;bind();save();updateAcademy();
 }
 Object.assign(actions,{
   french:()=>preset('fr-FR'),spanish:()=>preset('es-ES'),
   lesson:()=>{
     if(chat.busy())return;
     lesson=true;practice=false;
     words.value='Begin or continue this lesson.';return submit();
   },
   normal:()=>{lesson=practice=false;interrupt();notice('Personal assistant')},
   finish:()=>{
     if(!lesson||!answer.textContent||chat.busy())return;
     const rating=prompt('How was the exercise? Easy / Good / Hard','Good');
     if(!['Easy','Good','Hard'].includes(rating))return;
     prefs.lessons.push({at:Date.now(),lang:prefs.target,mode:prefs.mode,rating,level:prefs.level});
     prefs.lessons=prefs.lessons.slice(-150);lesson=false;save();updateAcademy();notice('Logged · personal assistant');
   },
   addCard:()=>{
     const word=$('[data-expression]').value.trim(),meaning=$('[data-meaning]').value.trim();
     if(!word||!meaning||cards().some(c=>c.word===word)||prefs.cards.length>=300)return notice('Enter a unique expression and meaning · 300 cards maximum');
     prefs.cards.push({word,meaning,example:$('[data-example]').value.trim(),lang:prefs.target,reviews:[],next:0,days:0,errors:0});
     for(const q of ['expression','meaning','example'])$('[data-'+q+']').value='';
     $('[data-filter]').value='Due';save();updateAcademy();
   },
   reveal:()=>{if(selected)cardView.textContent=[selected.word,selected.meaning,selected.example,selected.next?new Date(selected.next).toLocaleDateString():'New'].join(' · ')},
   model:()=>{if(selected){interrupt();return speak(selected.word,prefs.target)}},
   repeat:async()=>{if(selected){attempt=selected.word;practice=true;await mic()}},
   again:()=>review('Again'),hard:()=>review('Hard'),good:()=>review('Good')
 });
 updateAcademy();

 words.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit()}
 });
 words.addEventListener('input',()=>{if(stream)interrupt()});
 bind();
 return {open(){
   if(!panel.hidden)return;
   panel.hidden=false;words.value='';notice('');core.before(slot);core.voiceFrame=drawCore;$('[data-core]').append(core);
   set('IDLE');listVoices();drawer(null);
   $('[data-v17=mic]').focus({preventScroll:true});
   if(prefs.disabled){drawer('settings');notice('Voice disabled');return}
   playback=new AudioContext();playback.resume().catch(()=>{});
   mic().catch(fail);
 },close};
};
