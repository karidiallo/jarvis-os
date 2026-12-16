(()=>{'use strict';
const $=id=>document.getElementById(id); const agent=$('agentBtn');
const root=document.createElement('section');root.id='personalChat184';root.hidden=true;root.setAttribute('aria-label','Personal assistant');
root.innerHTML=`<div class="pc184-top"><button type="button" data-pc="back" aria-label="Return to dashboard">←</button><strong>JARVIS <span class="pc184-release12">RC.19.2</span></strong><span class="ws14-current" aria-live="polite"></span><span class="pc184-spacer"></span><button type="button" data-pc="new">＋ New chat</button><button type="button" data-pc="history" aria-expanded="false">History</button><button type="button" data-pc="knowledge">Knowledge</button><select class="pc184-mode" aria-label="Response profile" title="Context and response depth, not provider reasoning effort"><option value="auto">Auto</option><option value="instant">Instant</option><option value="intelligence">Intelligence</option><option value="agent">Agent</option></select></div><div class="pc184-body"><aside class="pc184-history glass" hidden aria-label="Conversation history"></aside><div class="pc184-main"><div class="pc184-empty"><canvas class="pc184-cube" aria-hidden="true"></canvas><h1>How can I assist you?</h1></div><div class="pc184-log" role="log" aria-live="polite"></div><form class="pc184-form glass"><textarea rows="2" maxlength="16000" aria-label="Message JARVIS" placeholder="Message JARVIS · /today · /plan tasks…" ></textarea><div class="pc184-controls"><small class="pc184-state" role="status">Ready</small><span class="pc184-spacer"></span><button type="button" data-pc="voice" aria-label="Open voice mode" title="Voice mode">◉ Voice</button><button type="button" data-pc="cancelEdit" hidden>Cancel edit</button><button type="button" data-pc="unqueue" hidden></button><button type="button" data-pc="stop" hidden aria-label="Stop generation">■ Stop</button><button class="primary" type="submit" aria-label="Send message">↑</button></div></form><small class="pc184-note">Assistant unavailable for this account</small></div></div>`;
const voice=document.createElement('section');voice.id='personalVoice184';voice.hidden=true;voice.setAttribute('role','region');voice.setAttribute('aria-label','JARVIS voice mode');
document.body.append(root,voice);
const form=root.querySelector('form'),input=form.querySelector('textarea'),log=root.querySelector('.pc184-log'),history=root.querySelector('.pc184-history'),empty=root.querySelector('.pc184-empty'),note=root.querySelector('.pc184-note');
const sidebarScrim=document.createElement('button');sidebarScrim.type='button';sidebarScrim.className='ws141-scrim';sidebarScrim.setAttribute('aria-label','Close sidebar');sidebarScrim.onclick=()=>{history.hidden=true;root.querySelector('[data-pc=history]').setAttribute('aria-expanded','false');root.querySelector('[data-pc=history]').focus();};history.before(sidebarScrim);
const chatKey='jarvis-assistant-history-v1';let projects=[];try{const v=JSON.parse(window.JarvisPreviewStorage.getItem("jarvis-chat-projects-v1")||"[]");if(Array.isArray(v))projects=v.filter(x=>typeof x.id==="string"&&typeof x.name==="string").slice(0,30)}catch{};let projectFilter="all",query="",expanded=new Set(),searchCollapsed=new Set(),showAllRecent=false;let sessions=[];try{const saved=JSON.parse(window.JarvisPreviewStorage.getItem(chatKey)||'[]');if(Array.isArray(saved))sessions=saved.filter(s=>typeof s.id==='string'&&Array.isArray(s.messages)&&s.messages.every(m=>['user','assistant'].includes(m.role)&&typeof m.content==='string')).slice(0,20)}catch{};function persist(){const completed=sessions.filter(s=>s.messages.length||s.projectId).slice(0,20).map(s=>({id:s.id,title:s.title,projectId:s.projectId||null,lastActiveAt:Number.isFinite(s.lastActiveAt)?s.lastActiveAt:0,messages:s.messages.slice(-40).map(m=>m.state==='streaming'?{...m,state:'stopped'}:m)}));window.JarvisPreviewStorage.setItem(chatKey,JSON.stringify(completed));}let current,busy=false,adapter=null,controller=null,voiceState='DISCONNECTED',activeSession=null,editing=null,queued=null;
function selectChat(s){projectFilter=projects.some(p=>p.id===s.projectId)?s.projectId:"all";if(projectFilter!=="all")expanded.add(projectFilter);if(current){current.draft=editing?.session===current?editing.draft:input.value;}current=s;input.value=s.draft||'';editing=null;if(isCompact()){history.hidden=true;root.querySelector('[data-pc=history]').setAttribute('aria-expanded','false')}render();}
function newChat(){if(sessions.length>=20){const index=sessions.findLastIndex(s=>s!==activeSession&&s!==current&&!s.messages.length&&!s.draft);if(index>=0)sessions.splice(index,1);else{note.textContent='Conversation limit reached. Delete an old conversation first.';return;}}const s={id:globalThis.crypto?.randomUUID?.()||String(Date.now()),messages:[],lastActiveAt:Date.now(),projectId:projects.some(p=>p.id===projectFilter)?projectFilter:null};sessions.unshift(s);selectChat(s);}
function button(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b;}
const teamReceipts29=new WeakMap();
function teamIntent29(text){
 if(!window.JarvisSession?.team29)return null;
 const q=text.trim().replace(/^(?:hey )?jarvis[, ]+/i,'');
 if(/^(?:which (?:of my )?tasks can (?:your|the) (?:ai )?team handle|what can i delegate|suggest delegation)[?.!]*$/i.test(q))return {action:'delegate'};
 if(/^(?:(?:show|check|review|stop|cancel|open) )?(?:(?:my|our|the) )?(?:ai team|workforce|team status|specialist missions?|team missions?|latest team run|scout's latest results)|^show me what the ai team/i.test(q))return {action:'status'};
 if(/^(?:(?:ask|have|tell|give|assign|delegate to) )?(?:marlon|leo|scout|jackie|omega(?: prime)?)\b|^(?:delegate|launch mission|research topic)\b/i.test(q))return {action:'preview',question:q};
 return null;
}
async function teamRequest29(space,p){
 const session=window.JarvisSession;
 if(!session?.team29||(window.JarvisBusinessDesktop5?.space()||0)!==space)throw Error('Select the original workspace.');
 if(!space)await window.JarvisPreviewStorage.flush();
 const response=await session.fetch('/api/team',{method:'POST',body:JSON.stringify({...p,space}),signal:AbortSignal.timeout(12000)});
 const result=await response.json();
 if(session!==window.JarvisSession||(window.JarvisBusinessDesktop5?.space()||0)!==space)throw Error('Workspace changed.');
 if(!response.ok)throw Error(result.error||'Team unavailable');
 return result;
}
function teamPanel29(out,result,space,valid){
 const area=document.createElement('div');out.append(area);
 const draw=r=>{
  area.replaceChildren();
  const report=document.createElement('p');report.style.whiteSpace='pre-wrap';
  report.textContent=[r.summary,...r.rows].join('\n');area.append(report);
  const control=(name,payload)=>area.append(button(name,async()=>{
   if(!valid()||!area.isConnected)return;
   try{
    const next=await teamRequest29(space,payload);
    if(valid()&&area.isConnected)draw(next);
   }catch(e){if(valid())report.textContent=e.message}
  }));
  if(r.artifact?.mission&&r.artifact.state==='completed'&&valid()&&document.querySelector('#ugc41-module')){
   const m=r.artifact.mission;
   for(const hit of r.artifact.results.flatMap(x=>x.candidates||[])){
    const line=document.createElement('p');line.textContent=hit.title+' · '+new URL(hit.url).hostname+' · '+hit.url+' · Unverified';area.append(line);
    if(!document.querySelector('#ugc41-module')?.dataset.readonly)area.append(button('Add to properties',()=>{
     if(valid()&&area.isConnected)JarvisUGC41.openNew('property',{title:hit.title.slice(0,150),country:m.country,locality:m.destination,propertyType:m.propertyType,sources:[{url:hit.url,title:hit.title,method:'search_result',status:'unverified',checkedAt:new Date(hit.at).toISOString()}]});
    }));
   }
  }
  if(r.proposal)control('Approve and queue',{action:'start',proposal:r.proposal});
  if(r.control)control(r.control==='cancel'?'Cancel run':'Mark reviewed',{action:r.control,run:r.artifact.run});
  control('Refresh team status',{action:'status'});
  for(const run of r.runs||[])if(run!==r.artifact?.run)control('Open '+run.slice(0,8),{action:'status',run});
  if(r.artifact)area.append(button('Download receipt',()=>{
    if(!valid())return;
    const a=document.createElement('a');a.download='mission-'+r.artifact.run+'.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(r.artifact,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }));
 };
 draw(result);
}
window.JarvisTeam29={intent:teamIntent29,request:teamRequest29,panel:teamPanel29};

// Restricted Markdown renderer: no raw HTML, scripts or unsafe URLs from model output.
function inline(parent,source){for(const chunk of source.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|\*[^*\n]+\*)/g)){let el;const link=/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(chunk);if(link){try{const u=new URL(link[2]);if(!['http:','https:'].includes(u.protocol))throw Error();el=document.createElement('a');el.href=u.href;el.target='_blank';el.rel='noopener noreferrer';el.textContent=link[1]}catch{el=document.createTextNode(chunk)}}else if(chunk.startsWith('**')&&chunk.endsWith('**')&&chunk.length>4){el=document.createElement('strong');el.textContent=chunk.slice(2,-2)}else if(chunk.startsWith('`')&&chunk.endsWith('`')&&chunk.length>2){el=document.createElement('code');el.textContent=chunk.slice(1,-1)}else if(chunk.startsWith('*')&&chunk.endsWith('*')&&chunk.length>2){el=document.createElement('em');el.textContent=chunk.slice(1,-1)}else el=document.createTextNode(chunk);parent.append(el)}}
function format(el,text){const lines=text.replace(/\r\n/g,'\n').split('\n');const add=(tag,content,parent=el)=>{const n=document.createElement(tag);inline(n,content);parent.append(n);return n};const checkItem=(list,value)=>{const match=/^\[([ xX])\]\s+(.*)$/.exec(value);const li=add('li',match?match[2]:value,list);if(match){li.className='pc184-check';const c=document.createElement('input');c.type='checkbox';c.checked=match[1]!==' ';c.disabled=true;li.prepend(c);}};const cells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());for(let i=0;i<lines.length;i++){const line=lines[i];if(/^\s*```/.test(line)){const code=[];while(++i<lines.length&&!/^\s*```/.test(lines[i]))code.push(lines[i]);const pre=document.createElement('pre'),n=document.createElement('code');n.textContent=code.join('\n');pre.append(n);const wrap=document.createElement('div');wrap.className='pc184-codewrap';const copy=button('Copy code',()=>navigator.clipboard?.writeText(n.textContent).catch(()=>{}));copy.className='pc184-codecopy';wrap.append(copy,pre);el.append(wrap);continue;}if(line.includes('|')&&i+1<lines.length&&/^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i+1])){const wrap=document.createElement('div'),table=document.createElement('table'),head=document.createElement('thead'),row=document.createElement('tr');wrap.className='pc184-table';for(const c of cells(line))add('th',c,row);head.append(row);table.append(head);const tbody=document.createElement('tbody');i+=2;while(i<lines.length&&lines[i].trim()&&lines[i].includes('|')){const tr=document.createElement('tr');for(const c of cells(lines[i]))add('td',c,tr);tbody.append(tr);i++;}i--;table.append(tbody);wrap.append(table);el.append(wrap);continue;}const h=/^(#{1,6}) (.*)$/.exec(line);if(h){add(h[1].length<=2?'h2':'h3',h[2]).className='pc184-heading';continue}const item=/^\s*([-*+] |\d+\. )(.*)$/.exec(line);if(item){const ordered=/^\d/.test(item[1]),list=document.createElement(ordered?'ol':'ul');checkItem(list,item[2]);while(i+1<lines.length){const next=/^\s*([-*+] |\d+\. )(.*)$/.exec(lines[i+1]);if(!next||/^\d/.test(next[1])!==ordered)break;i++;checkItem(list,next[2]);}el.append(list);continue;}if(/^> ?/.test(line)){add('blockquote',line.replace(/^> ?/,''));continue;}if(line.trim()==='---'){el.append(document.createElement('hr'));continue;}if(line.trim())add('p',line);}}
function projectBrief(p){
 const panel=document.createElement('dialog');panel.className='rc15-brief';panel.setAttribute('aria-label','Project brief');
 const form=document.createElement('form'),title=document.createElement('h3');
 title.textContent=p.name;form.append(title);
 for(const [key,name,limit] of [['description','Description',800],['objective','Objective',400],['status','Current status',180]]){
  const label=document.createElement('label'),input=document.createElement('textarea');
  input.name=key;input.maxLength=limit;input.rows=key==='description'?4:2;
  input.value=typeof p[key]==='string'?p[key]:'';label.textContent=name;label.append(input);form.append(label);
 }
 const save=document.createElement('button');save.type='submit';save.textContent='Save project brief';
 form.append(button('Cancel',()=>panel.close()),save);
 form.onsubmit=e=>{e.preventDefault();if(!projects.includes(p))return panel.close();
  for(const [key,value] of new FormData(form))p[key]=value.trim();
  saveProjects();panel.close();
 };
 panel.append(form);document.body.append(panel);panel.onclose=()=>panel.remove();panel.showModal();
}
function saveProjects(){window.JarvisPreviewStorage.setItem("jarvis-chat-projects-v1",JSON.stringify(projects));persist();}
async function todayPanel(){
 if(window.JarvisBusinessDesktop5?.active()){note.textContent='Return to Personal to view your agenda.';return;}
 const session=window.JarvisSession;
 if(!session||document.querySelector('#brief26'))return;
 const dialog=document.createElement('dialog');dialog.id='brief26';
 dialog.setAttribute('aria-label','Personal briefing');
 const title=document.createElement('h2'),summary=document.createElement('p'),bar=document.createElement('div'),items=document.createElement('div');
 const dismiss=button('Close briefing',()=>dialog.close());
 dialog.append(dismiss,title,summary,bar,items);
 document.body.append(dialog);
 dialog.onclose=()=>dialog.remove();
 dialog.showModal();
 title.textContent='Preparing your day…';
 try{
  await window.JarvisPreviewStorage.flush();
  const response=await session.fetch('/api/initiative',{method:'POST',signal:AbortSignal.timeout(10000),
   body:JSON.stringify({action:'agenda',zone:Intl.DateTimeFormat().resolvedOptions().timeZone})});
  if(!response.ok)throw Error();
  const data=await response.json();
  if(!dialog.open||session!==window.JarvisSession)return;
  if(!Array.isArray(data.ready)||!Array.isArray(data.meetings))throw Error();
  title.textContent='Personal · '+data.day+' · '+data.zone;
  summary.textContent=data.open+' open · '+data.due+' due or overdue · '+data.dueMinutes+' estimated min due · '+data.blocked+' blocked';
  function line(text){
   const el=document.createElement('p');el.textContent=text;items.append(el);
  }
  function task(t){line([t.priority.toUpperCase(),t.title,t.due||'No due date',t.estimate+' min'].join(' · '));}
  function show(mode){
   items.replaceChildren();
   if(mode==='Focus'){
    if(data.gap!==null)line(data.gap+' minutes to the next listed meeting. Allow five minutes to switch.');
    if(data.focus)task(data.focus);
    else line(data.ready.length?'No ready task fits the gap. Prepare for the next meeting.':'No unblocked one-off tasks.');
   }
   if(mode==='Tasks'){
    line('Up to eight unblocked one-off tasks. Missing estimates use 30 minutes.');
    data.ready.forEach(task);
   }
   if(mode==='Meetings'){
    if(!data.meetings.length)line('No remaining timed events today.');
    else line('Check the objective, supporting material and decision needed.');
    for(const entry of data.meetings)line(entry.time+' · '+entry.title);
   }
   if(mode==='Reminders'){
    line('Briefing time · '+(data.morning||'Unset')+' · Evening review · '+(data.evening||'Unset'));
    line('Meeting preparation · '+(data.prepEnabled?'Enabled':'Off or muted'));
    line('Voice settings → Initiative controls delivery. Quiet hours, focus, active page and delivery limits apply.');
   }
   for(const b of bar.children)b.setAttribute('aria-pressed',String(b.textContent===mode));
  }
  for(const name of ['Focus','Tasks','Meetings','Reminders'])bar.append(button(name,()=>show(name)));
  show('Focus');
 }catch{title.textContent='Agenda unavailable. Check your connection, time zone and account sync.';}
}
function taskPlan(text,stamp){
 text=text.replace(/^(?:(?:hey )?jarvis[, ]+)?(?:please )?(?:plan my day:\s*|(?:create|add|draft) (?:a )?(?:personal )?task(?: to| called)?[: ]+)(?=\S)/i,'/plan ');
 if(!/^\/plan(?:\s|$)/i.test(text))return null;
 const now=stamp?new Date(stamp+'T12:00:00'):new Date(),day=offset=>new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()+offset)).toISOString().slice(0,10);
 const entries=[...new Set(text.slice(5).split(/[;\n]+/).map(x=>x.trim().replace(/^([-*•]|\d+\.)\s+/,'' )).filter(Boolean))];
 if(!entries.length||entries.length>12||entries.some(x=>x.length>140))return [];
 return entries.map(title=>{
  const explicit=title.match(/\b20\d\d-\d\d-\d\d\b/)?.[0];
  const due=explicit?(Number.isFinite(Date.parse(explicit))&&new Date(explicit).toISOString().startsWith(explicit)?explicit:''):
   /\btomorrow\b/i.test(title)?day(1):/\btoday\b/i.test(title)?day(0):'';
  const priority=/\b(urgent|asap)\b/i.test(title)||due&&due<=day(0)?'p1':due?'p2':'p3';
  const minutes=Number(title.match(/\b(\d{1,3})\s*min(?:utes?)?\b/i)?.[1]);
  return {kind:'task',title,priority,due,estimate:minutes||30};
 }).sort((a,b)=>a.priority.localeCompare(b.priority)||(a.due||'9999').localeCompare(b.due||'9999'));
}
function taskPlanText(plan){
 if(!plan.length)return 'Use /plan with 1–12 tasks, one per line or separated by semicolons. Limit each to 140 characters.';
 const now=new Date(),stamp=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())).toISOString().slice(0,10);
 return 'Personal plan · '+stamp+' · '+plan.reduce((sum,t)=>sum+t.estimate,0)+' min estimated. Unspecified tasks use 30 min. Review each task before saving.';
}
function planActions(el,plan){
 const list=document.createElement('ol');list.className='pc-plan23';
 for(const task of plan){
  const item=document.createElement('li');
  item.textContent=task.title+' · '+task.priority.toUpperCase()+' · '+task.estimate+' min'+(task.due?' · '+task.due:'')+' ';
  item.append(button('Review task',()=>{
   if(busy||window.JarvisBusinessDesktop5?.active())return;
   closeChat();window.JarvisRecordDraft.open({...task});
  }));
  list.append(item);
 }
 el.append(list);
}
function render(){root.querySelector(".ws14-current").textContent=projects.find(p=>p.id===current.projectId)?.name||"Personal workspace";const near=log.scrollHeight-log.scrollTop-log.clientHeight<100;log.replaceChildren();empty.hidden=current.messages.length>0;for(const [i,m] of current.messages.entries()){const el=document.createElement('div');el.className='pc184-message '+m.role;const content=document.createElement('div');content.className='pc184-content';const proposal=m.role==='assistant'&&!m.state?window.JarvisContextUI?.parseDraft(m.content):null;if(m.role==='assistant'&&m.state!=='streaming')format(content,proposal?proposal.text:m.content||'');else content.textContent=m.content||'Thinking…';el.append(content);
if(!m.state&&teamReceipts29.has(m)){
 const conversation=current.id;
 teamPanel29(el,teamReceipts29.get(m),0,()=>current.id===conversation&&!window.JarvisBusinessDesktop5?.active());
}
if(!m.state&&window.JarvisPlan28?.active(m.proposal28)){
 const group=document.createElement('div'),conversation=current.id;
 for(const [label,apply] of [['Apply plan',true],['Discard plan',false]])group.append(button(label,async()=>{
  if(current.id!==conversation||busy||!group.isConnected)return;
  try{group.textContent=await window.JarvisPlan28.decide(m.proposal28,conversation,apply)}catch{group.textContent='Cannot verify account sync. Review Today.'}
 }));
 el.append(group);
}
if(m.role==='assistant'&&!m.state&&Array.isArray(m.card)&&m.card.length){
 const d=document.createElement('details'),label=document.createElement('summary');d.className='rc15-receipt';d.open=!!m.proposal28;label.textContent='Show records';d.append(label);
 for(const row of m.card.slice(0,30)){const p=document.createElement('p');p.textContent=String(row).slice(0,420);d.append(p)}
 el.append(d);
}
if(m.role==='assistant'&&!m.state&&Array.isArray(m.sources)&&m.sources.length){
 const details=document.createElement('details'),label=document.createElement('summary'),items=document.createElement('ul');
 details.className='rc15-receipt';label.textContent='Context included';
 for(const name of m.sources.slice(0,24))if(typeof name==='string'){const li=document.createElement('li');li.textContent=name.slice(0,100);items.append(li)}
 details.append(label,items);el.append(details);
}
if(m.voiceStatus){const badge=document.createElement('small');badge.textContent='Audio · '+m.voiceStatus;el.append(badge)}if(m.state&&m.state!=='streaming'){const status=document.createElement('small');status.textContent=m.state==='error'?(m.error||'Response interrupted'):m.state==='stopped'?'Stopped':' ';el.append(status)}if(m.state!=='streaming'){const actions=document.createElement('div');actions.className='pc184-actions';if(m.content)actions.append(button('Copy',()=>navigator.clipboard?.writeText(proposal?proposal.text:m.content).catch(()=>{})));if(proposal&&!busy){const labels={task:'Review task',goal:'Review goal',shared_task:'Review shared task',shared_project:'Review shared project',memory:'Review memory',drive_document:'Review document'};const b=button(labels[proposal.draft.kind],()=>{try{window.JarvisContextUI.review(proposal.draft,current.projectId)}catch(e){note.textContent=e.message||'Unable to open draft'}});b.classList.add('jc8-review');actions.append(b);}if(!busy&&m.role==='user')actions.append(button('Edit',()=>{editing={session:current,index:i,draft:editing?.session===current?editing.draft:input.value};input.value=m.content;root.querySelector('.pc184-state').textContent='Editing message — sending replaces later replies';render();input.focus()}));if(!busy&&m.role==='assistant'&&i===current.messages.length-1&&current.messages[i-1]?.role==='user')actions.append(button('Retry',()=>{const t=current.messages[i-1].content;editing=null;current.messages.splice(i-1);send(t,false,current,false,true)}));if(!busy&&m.role==='assistant'&&!m.state&&m.content?.startsWith('Personal plan · ')){
 const plan=taskPlan(current.messages[i-1]?.content||'',m.content.match(/^Personal plan · (\d{4}-\d\d-\d\d)/)?.[1]);
 if(plan?.length)planActions(el,plan);
}el.append(actions)}log.append(el)}if(near||!busy)log.scrollTop=log.scrollHeight;renderNavigation();const submit=form.querySelector('[type=submit]');submit.disabled=!adapter||Boolean(queued);submit.textContent=busy?'＋':'↑';submit.setAttribute('aria-label',busy?'Queue message':'Send message');root.querySelector('[data-pc=stop]').hidden=!busy;root.querySelector('[data-pc=cancelEdit]').hidden=editing?.session!==current;root.querySelector('[data-pc=unqueue]').hidden=!queued;root.querySelector('[data-pc=unqueue]').textContent=queued?'Cancel queued message':'';note.textContent=adapter?'':'Assistant unavailable for this account';}
// RC.14.1: nested, account-local project navigation. No new storage keys.
function renderNavigation(){
 const scroll=history.scrollTop,focused=history.contains(document.activeElement)&&document.activeElement?.type==='search';
 history.replaceChildren();const nav=document.createElement('div');nav.className='ws14-nav ws141-nav';
 const icons={plus:'M12 5v14M5 12h14',search:'M20 20l-4-4M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',folder:'M3 7V5a1 1 0 0 1 1-1h5l3 3h8a1 1 0 0 1 1 1v11H3Z',chat:'M4 4h16v13H9l-5 4Z',library:'M4 4h4v16H4ZM11 4h4v16h-4ZM18 4l3 15',file:'M5 3h9l5 5v13H5ZM14 3v6h5',chevron:'m9 6 6 6-6 6',edit:'M13 5l6 6M4 20l1-6L17 2l5 5-12 12Z',more:'M5 12h.01M12 12h.01M19 12h.01'};
 function icon(name){const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox','0 0 24 24');el.setAttribute('aria-hidden','true');const path=document.createElementNS(el.namespaceURI,'path');path.setAttribute('d',icons[name]);el.append(path);return el;}
 function action(label,fn,name){const b=button(label,fn);if(name)b.prepend(icon(name));return b;}
 const brand=document.createElement('div');brand.className='ws14-eyebrow ws141-brand';brand.textContent='WORKSPACE';nav.append(brand);
 const fresh=action('New chat',()=>{projectFilter='all';newChat()},'edit');fresh.className='ws141-new';nav.append(fresh);
 const searchWrap=document.createElement('div');searchWrap.className='ws141-search';const search=document.createElement('input');search.type='search';search.placeholder='Search chats';search.setAttribute('aria-label','Search conversations');search.value=query;search.oninput=()=>{query=search.value;searchCollapsed.clear();drawChats();};const shortcut=document.createElement('kbd');shortcut.textContent=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K';searchWrap.append(icon('search'),search,shortcut);nav.append(searchWrap,action('Library / Knowledge',()=>window.JarvisContextUI?.open(),'library'),action('Memory & Intelligence',()=>window.JarvisContextUI?.open('memory'),'library'),action('Review chat summary',()=>{
 const lines=current.messages.filter(m=>m.role==='user'&&m.content&&!m.state).slice(-4).map(m=>m.content.slice(0,400));
 if(!lines.length){note.textContent='Send a message before saving a summary.';return;}
 window.JarvisContextUI?.open('memory',{category:'summaries',content:lines.join('\n'),source:'conversation',projectId:current.projectId});
},'file'),action('Open local artifact',()=>window.JarvisContextUI?.localArtifact(),'file'));
 const ph=document.createElement('div');ph.className='ws14-section';ph.textContent='PROJECTS';const addProject=action('',()=>{if(projects.length>=30)return;const existing=nav.querySelector('.ws14-project-form');if(existing){existing.remove();return;}const f=document.createElement('form');f.className='ws14-project-form';const field=document.createElement('input');field.placeholder='Project name';field.setAttribute('aria-label','Project name');field.required=true;field.maxLength=80;const add=document.createElement('button');add.type='submit';add.textContent='Create project';f.append(field,add);f.onsubmit=e=>{e.preventDefault();const name=field.value.trim();if(!name)return;const p={id:globalThis.crypto?.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join(''),name:name.slice(0,80)};projects.push(p);projectFilter=p.id;expanded.add(p.id);saveProjects();newChat();};ph.after(f);field.focus();},'plus');addProject.setAttribute('aria-label','Add project');ph.append(addProject);nav.append(ph);
 const tree=document.createElement('div');tree.className='ws141-tree';nav.append(tree);history.append(nav);
 function rowFor(s){const row=document.createElement('div');row.className='pc184-history-row ws14-chat';row.draggable=true;row.ondragstart=e=>{e.dataTransfer.setData('application/x-jarvis-chat',s.id);e.dataTransfer.effectAllowed='move';};const title=s.title||s.messages.find(m=>m.role==='user')?.content.slice(0,80)||'New chat';const b=button(title,()=>selectChat(s));b.title=title;b.classList.toggle('on',s===current);if(s===current)b.setAttribute('aria-current','page');const menu=document.createElement('details');const sum=document.createElement('summary');sum.append(icon('more'));sum.setAttribute('aria-label','Conversation options');menu.append(sum,button('Rename',()=>{const t=prompt('Conversation name',title);if(t?.trim()){s.title=t.trim().slice(0,80);persist();render()}}));const move=document.createElement('select');move.setAttribute('aria-label','Move conversation to project');for(const p of [{id:'',name:'No project'},...projects]){const o=document.createElement('option');o.value=p.id;o.textContent=p.name;move.append(o);}move.value=projects.some(p=>p.id===s.projectId)?s.projectId:'';move.onchange=()=>{s.projectId=move.value||null;if(s.projectId)expanded.add(s.projectId);if(s===current)projectFilter=s.projectId||'all';persist();render()};menu.append(move,button('Delete',()=>{if(s===activeSession||s===queued?.session||!confirm('Delete conversation?'))return;sessions.splice(sessions.indexOf(s),1);if(current===s){current=null;input.value='';if(!sessions.length){newChat();persist();return}selectChat(sessions[0])}persist();render()}));row.append(b,menu);return row;}
 function matches(s){return !query.trim()||[s.title,...s.messages.map(m=>m.content)].join(' ').toLowerCase().includes(query.trim().toLowerCase());}
 function drawChats(){tree.replaceChildren();const searching=Boolean(query.trim());const ordered=[...sessions].sort((a,b)=>(b.lastActiveAt||0)-(a.lastActiveAt||0));for(const p of projects){const chats=ordered.filter(s=>s.projectId===p.id&&matches(s));if(searching&&!chats.length&&!p.name.toLowerCase().includes(query.trim().toLowerCase()))continue;const group=document.createElement('section');group.className='ws141-group';const r=document.createElement('div');r.className='ws14-project';const content=document.createElement('div');content.className='ws141-children';const inside=document.createElement('div');inside.className='ws141-children-inner';content.append(inside);const btn=action(p.name,()=>{const open=btn.getAttribute('aria-expanded')!=='true';if(searching){if(open)searchCollapsed.delete(p.id);else searchCollapsed.add(p.id);}else if(open)expanded.add(p.id);else expanded.delete(p.id);setOpen(open);},'folder');btn.prepend(icon('chevron'));btn.title=p.name+' · Drop a conversation here';const count=document.createElement('span');count.className='ws141-count';count.textContent=String(chats.length);btn.append(count);function setOpen(open){btn.setAttribute('aria-expanded',String(open));content.classList.toggle('is-open',open);inside.inert=!open;inside.setAttribute('aria-hidden',String(!open));}setOpen(searching?!searchCollapsed.has(p.id):expanded.has(p.id));btn.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-jarvis-chat')){e.preventDefault();btn.classList.add('ws14-drop');}};btn.ondragleave=()=>btn.classList.remove('ws14-drop');btn.ondrop=e=>{e.preventDefault();btn.classList.remove('ws14-drop');const chat=sessions.find(x=>x.id===e.dataTransfer.getData('application/x-jarvis-chat'));if(chat){chat.projectId=p.id;expanded.add(p.id);if(chat===current)projectFilter=p.id;persist();render();}};r.append(btn);const edit=action('',()=>{const n=prompt('Rename project (empty to remove grouping)',p.name);if(n===null)return;if(!n.trim()){if(!confirm('Remove project grouping? Chats will be kept.'))return;projects=projects.filter(x=>x.id!==p.id);expanded.delete(p.id);for(const s of sessions)if(s.projectId===p.id)s.projectId=null;if(projectFilter===p.id)projectFilter='all';}else p.name=n.trim().slice(0,80);saveProjects();render()},'more');edit.setAttribute('aria-label','Manage '+p.name);r.append(edit);const newInside=action('New chat in project',()=>{projectFilter=p.id;expanded.add(p.id);newChat()},'plus');newInside.className='ws141-project-new';inside.append(newInside,action('Project brief',()=>projectBrief(p),'file'));for(const s of chats)inside.append(rowFor(s));group.append(r,content);tree.append(group);}
 const heading=document.createElement('div');heading.className='ws14-eyebrow';heading.textContent=searching?'UNASSIGNED RESULTS':'RECENT CHATS';tree.append(heading);const unassigned=ordered.filter(s=>!projects.some(p=>p.id===s.projectId)&&matches(s));for(const s of unassigned.slice(0,searching||showAllRecent?undefined:3))tree.append(rowFor(s));if(!searching&&unassigned.length>3){const more=button(showAllRecent?'Show less':`Show all ${unassigned.length} chats`,()=>{showAllRecent=!showAllRecent;drawChats()});more.className='ws141-show';tree.append(more);}if(!unassigned.length){const empty=document.createElement('small');empty.className='ws141-muted';empty.textContent=searching?'No unassigned matches':'No unassigned chats';tree.append(empty);}}
 drawChats();history.scrollTop=scroll;if(focused)search.focus();
}
// RC.12: isolate the compact view structurally, not just by CSS stacking.
const compactChat=matchMedia('(max-width:760px), (pointer:coarse) and (max-width:1024px)');
const host=document.createElement('dialog');host.id='mobileChatHost12';host.setAttribute('aria-label','JARVIS chat');document.body.append(host);
const parked=new Map(),suspended=new Map();let mobileActive=false,previousFocus=null;
const isCompact=()=>compactChat.matches||(navigator.maxTouchPoints>0&&Math.min(screen.width,screen.height)<=760);
function park(el){if(!el||parked.has(el))return;const marker=document.createComment('chat12-original-position');el.before(marker);parked.set(el,marker);host.append(el);}
function suspendBackground(){if(!mobileActive)return;for(const el of document.body.children){if(el===host||el.tagName==='DIALOG'||['SCRIPT','STYLE','LINK','TEMPLATE','NOSCRIPT'].includes(el.tagName)||suspended.has(el))continue;suspended.set(el,{display:el.style.getPropertyValue('display'),priority:el.style.getPropertyPriority('display'),inert:el.inert});el.style.setProperty('display','none','important');el.inert=true;}}
const backgroundObserver=new MutationObserver(suspendBackground);
function sizeMobileChat(){if(!mobileActive)return;const v=window.visualViewport;const width=Math.max(1,Math.floor(v?.width||innerWidth)),height=Math.max(1,Math.floor(v?.height||innerHeight));for(const [k,n] of Object.entries({width,height,left:Math.max(0,v?.offsetLeft||0),top:Math.max(0,v?.offsetTop||0)}))host.style.setProperty(k,n+'px','important');host.classList.toggle('keyboard12',height<500||innerHeight-height>100);}
function enterMobileChat(){if(mobileActive)return;mobileActive=true;previousFocus=document.activeElement;document.documentElement.classList.add('chatMobile12');for(const el of [root,voice,$('overlay'),$('toast')])park(el);suspendBackground();backgroundObserver.observe(document.body,{childList:true});sizeMobileChat();try{host.showModal();}catch(e){leaveMobileChat();throw e;}}
function leaveMobileChat(){if(!mobileActive)return;mobileActive=false;backgroundObserver.disconnect();if(host.open)host.close();for(const [el,marker] of parked){if(marker.parentNode)marker.replaceWith(el);else document.body.append(el);}parked.clear();for(const [el,old] of suspended){if(el.style.getPropertyValue('display')==='none'&&el.style.getPropertyPriority('display')==='important'){if(old.display)el.style.setProperty('display',old.display,old.priority);else el.style.removeProperty('display');}el.inert=old.inert;}suspended.clear();document.documentElement.classList.remove('chatMobile12');}
function syncChatPresentation(){if(root.hidden)return;if(isCompact()){enterMobileChat();sizeMobileChat();}else leaveMobileChat();}
function openChat(){if(window.JarvisBusinessDesktop5?.active()){window.JarvisSharedSpaces.module('overview');return;}if(document.body.classList.contains('entry-locked001'))return;root.hidden=false;document.body.classList.add('personalChat184Open');$('agentCorner10')?.setAttribute('hidden','');syncChatPresentation();if(!isCompact()){history.hidden=false;root.querySelector("[data-pc=history]").setAttribute("aria-expanded","true");input.focus();}}
function closeChat(){window.JarvisContextUI?.closeDocked?.();input.blur();root.hidden=true;leaveMobileChat();document.body.classList.remove('personalChat184Open');if(!isCompact())agent?.focus();else if(previousFocus?.isConnected&&previousFocus.getClientRects().length&&!previousFocus.matches('input,textarea,select'))previousFocus.focus({preventScroll:true});previousFocus=null;}
host.addEventListener('cancel',e=>{e.preventDefault();if(!voice.hidden)closeVoice();else if($('overlay')&&!$('overlay').hidden)$('overlay').hidden=true;else closeChat();});
compactChat.addEventListener('change',syncChatPresentation);window.addEventListener('resize',syncChatPresentation);window.visualViewport?.addEventListener('resize',sizeMobileChat);window.visualViewport?.addEventListener('scroll',sizeMobileChat);
const voiceManager=window.createVoice17(voice,{
  state:s=>voiceState=s,
  busy:()=>busy||!!editing,
  chat:()=>{closeVoice();openChat()},
  abort:()=>controller?.abort(),
  persist:()=>{persist();render()},
  async converse(text,instructions,tutorId,delta){
    if(window.JarvisBusinessDesktop5?.active())return window.JarvisSharedSpaces.ask27(text,delta);
    if(!adapter||busy||editing)throw Error('Chat unavailable or busy');
    if(tutorId){
      let lesson=sessions.find(x=>x.id===tutorId);
      if(!lesson){
        if(sessions.length>=20)throw Error('Conversation limit reached');
        lesson={id:tutorId,title:'Language Academy',messages:[],lastActiveAt:Date.now(),projectId:null};
        sessions.unshift(lesson);
      }
      return send(text,instructions,lesson,false,false,delta);
    }
    if(!current||current.id.startsWith('academy-'))newChat();
    if(!current||current.id.startsWith('academy-'))throw Error('Choose a personal chat');
    return send(text,instructions,current,true,false,delta);
  }
});
function openVoice(){if(!document.body.classList.contains('entry-locked001')){if(!root.hidden)closeChat();voiceManager.open()}}
function closeVoice(){voiceManager.close()}
async function send(raw,spoken=false,target=current,fromQueue=false,retry=false,onVoiceDelta){const text=raw.trim();if(!text||!adapter)return;if(busy){if(!queued){queued={session:target,text,spoken};if(current===target){input.value='';target.draft='';}root.querySelector('.pc184-state').textContent='Message queued';render();}return;}if(editing?.session===target){if(!confirm('Replace this message and later replies?'))return;target.messages.splice(editing.index);editing=null;}busy=true;const runStarted=Date.now();activeSession=target;root.querySelector('.pc184-state').textContent='Preparing request…';const session=target;session.lastActiveAt=Date.now();session.messages.push({role:'user',content:text});if(current===session&&!fromQueue){input.value='';session.draft='';}const reply={role:'assistant',content:'',state:'streaming'};let lastSave=Date.now();session.messages.push(reply);persist();render();controller=new AbortController();const signal=controller.signal;let progressLabel='Preparing request…';const progressTimer=setInterval(()=>{if(busy)root.querySelector('.pc184-state').textContent=(queued?'Message queued · ':'')+progressLabel+' · '+Math.floor((Date.now()-runStarted)/1000)+'s'},1000);const timer=!session.id.startsWith('academy-')&&!retry&&window.JarvisSession?.bridge27&&window.JarvisTimer27&&/^(?:(?:hey )?jarvis[, ]+)?(?:please )?(?:(start|stop) (?:my |the )?(?:timer|time tracker)|how long have i been working|(?:what's |what is )?(?:my )?timer status)[.!?]*$/i.exec(text);
const plan=!session.id.startsWith('academy-')&&taskPlan(text);try{const command=!session.id.startsWith('academy-')&&teamIntent29(text);const teamResult=command&&await teamRequest29(0,command);
if(teamResult)teamReceipts29.set(reply,teamResult);
let suggestion=teamResult?{content:teamResult.summary}:!plan&&!timer&&!session.id.startsWith('academy-')&&window.JarvisPlan28?.propose(text,session.id);
if(!suggestion&&!timer&&!plan&&window.JarvisSession?.team29&&!session.id.startsWith('academy-')&&text.length<=600&&
 /\b(?:plan|schedule|replan|organize|fit|arrange|block out|make time|carve out)\b/i.test(text)&&
 /\b(?:my day|my week|my tasks|tomorrow|afternoon|morning|today|hours?|minutes?)\b/i.test(text)&&
 !/\b(?:explain|why|strategy|business|company|campaign|project|launch|analy[sz]e|compare|website)\b/i.test(text)){
 const account=window.JarvisSession;
 const r=await account.fetch('/api/plan-intent',{method:'POST',body:JSON.stringify({question:text}),signal});
 if(!r.ok||account!==window.JarvisSession||window.JarvisBusinessDesktop5?.active())throw Error('Scheduling interpretation unavailable.');
 const hint=await r.json();
 if(signal?.aborted)throw signal.reason;
 suggestion=hint.period==='clarify'?{content:'Which day and working hours should I use?'}:window.JarvisPlan28.propose('plan '+hint.period,session.id,hint);
 if(!suggestion)throw Error('Return to Personal View to plan.');
}
const result=suggestion?suggestion:timer?{content:await window.JarvisTimer27(timer[1]?.toLowerCase()||'status')}:plan?{content:taskPlanText(plan)}:await adapter.send({question:text,trace:onVoiceDelta?.trace||window.JarvisSession.trace27(),onTiming:onVoiceDelta?.timing,conversationId:session.id,mode:root.querySelector('.pc184-mode').value,messages:session.messages.slice(0,-1).filter(m=>m.content&&m.state!=='error'&&!/^(?:\/plan(?:\s|$)|plan my day:)/i.test(m.content)&&!m.content.startsWith('Personal plan · ')).slice(-40).reduceRight((out,m)=>{const count=out.reduce((n,x)=>n+x.content.length,0);if(count+m.content.length<=79000)out.unshift({role:m.role,content:spoken&&m===session.messages.at(-2)?spoken+'\n'+m.content:m.content});return out},[]),signal,onDelta(delta){reply.content+=delta;onVoiceDelta?.(delta);if(Date.now()-lastSave>2000){lastSave=Date.now();persist()}if(current===session){const el=log.lastElementChild?.querySelector('.pc184-content');const near=log.scrollHeight-log.scrollTop-log.clientHeight<100;if(el)el.textContent=reply.content;if(near)log.scrollTop=log.scrollHeight;}},onStatus(message){progressLabel=message;root.querySelector('.pc184-state').textContent=queued?'Message queued · '+message:message}});if(typeof result?.content!=='string'||!result.content.trim())throw Error('Empty response');reply.content=result.content;if(result.proposal)reply.proposal28=result.proposal;if(result.card?.length)reply.card=result.card;if(result.sources?.length)reply.sources=result.sources;delete reply.state;
if(!plan&&!retry&&!session.id.startsWith('academy-')&&!window.JarvisContextUI?.parseDraft(reply.content))window.JarvisContextUI?.candidate(text,session.projectId);
if(spoken)return reply;}catch(e){reply.state=signal.aborted?'stopped':'error';reply.error=String(e.message||'Unable to connect to JARVIS.').slice(0,250);if(spoken)throw e;}finally{clearInterval(progressTimer);if(queued&&!reply.state&&!signal.aborted){const remaining=Math.max(0,1250-(Date.now()-runStarted));if(remaining)await new Promise(r=>setTimeout(r,remaining));}const next=queued;queued=null;busy=false;activeSession=null;controller=null;root.querySelector('.pc184-state').textContent='Ready';if(next&&(reply.state||signal.aborted)){next.session.draft=[next.text,next.session===current?input.value:next.session.draft].filter(Boolean).join('\n');if(next.session===current)input.value=next.session.draft;root.querySelector('.pc184-state').textContent='Queued message returned to draft';}persist();render();if(next&&!reply.state&&!signal.aborted&&sessions.includes(next.session))send(next.text,next.spoken,next.session,true);}}

form.onsubmit=e=>{e.preventDefault();if(input.value.trim().toLowerCase()==='/today'){input.value='';current.draft='';todayPanel();return;}send(input.value)};input.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!form.querySelector('[type=submit]').disabled)form.requestSubmit()}};
root.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();e.stopPropagation();history.hidden=false;root.querySelector('[data-pc=history]').setAttribute('aria-expanded','true');history.querySelector('input[type=search]')?.focus();}});
root.addEventListener('click',e=>{const a=e.target.closest('[data-pc]')?.dataset.pc;if(a==='cancelEdit'){input.value=editing?.draft||'';editing=null;root.querySelector('.pc184-state').textContent='Ready';render();}if(a==='stop')controller?.abort();if(a==='unqueue'&&queued){const q=queued;queued=null;q.session.draft=[q.text,q.session===current?input.value:q.session.draft].filter(Boolean).join('\n');if(q.session===current)input.value=q.session.draft;root.querySelector('.pc184-state').textContent=busy?'Thinking…':'Ready';render();}if(a==='back')closeChat();if(a==='new')newChat();if(a==='history'){history.hidden=!history.hidden;e.target.closest('button').setAttribute('aria-expanded',String(!history.hidden))}if(a==='voice')openVoice();if(a==='knowledge')window.JarvisContextUI?.open()});

// Intercept original assistant launchers, leaving team chat and module logic intact.
document.addEventListener('click',e=>{const b=e.target.closest('#agentBtn,#dockAgent09,#personalChatLaunch184');if(!b)return;e.preventDefault();e.stopImmediatePropagation();if(b.id==='dockAgent09')openVoice();else openChat()},true);
// Legacy in-app presets call the same entry point via the bridge below.
window.JarvisMarkdownRender=format;window.JarvisAssistantUI={closeVoice,isBusy:()=>busy,openChat,closeChat,openVoice,openDraft(text){openChat();input.value=text||''},setTransport(t){if(!t||typeof t.send!=='function')throw TypeError('Expected send function');adapter=t;render()},reset(){queued=null;controller?.abort();adapter=null;editing=null;closeVoice();closeChat();sessions.length=0;projects=[];projectFilter="all";query="";expanded.clear();searchCollapsed.clear();showAllRecent=false;input.value='';current={id:String(Date.now()),messages:[]};sessions.push(current);render()}};
const launcher=document.createElement('button');launcher.id='personalChatLaunch184';launcher.type='button';launcher.className='glass';launcher.textContent='JARVIS';launcher.title='Personal assistant';launcher.setAttribute('aria-label','Open personal assistant chat');const header=document.querySelector('.headeractions');if(header)header.prepend(launcher);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!mobileActive&&!document.querySelector('dialog[open]')){if(!voice.hidden)closeVoice();else if(!root.hidden)closeChat()}});
if(sessions.length){current=sessions[0];projectFilter=projects.some(p=>p.id===current.projectId)?current.projectId:"all";if(projectFilter!=="all")expanded.add(projectFilter);render()}else newChat();
// Original SARGULIS wire geometry, exposed by the app. Independent canvas per view.
let last=0;function frame(ms){requestAnimationFrame(frame);if(ms-last<33)return;last=ms;for(const c of [root.querySelector('canvas')]){if(!c.clientWidth||!c.clientHeight||c.closest('[hidden]'))continue;window.JarvisDrawAssistantCube?.(c,ms,c.closest('#personalVoice184')?voiceState:'READY')}}requestAnimationFrame(frame);
})();
