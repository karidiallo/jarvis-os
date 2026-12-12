/* RC13: account-private knowledge, explicit Drive review and approval. */
(()=>{'use strict';
 const session=window.JarvisSession;
 const dialog=document.createElement('dialog');dialog.id='jarvisContext8';dialog.setAttribute('aria-label','JARVIS Knowledge and Memory');
 dialog.innerHTML=`<div class="jc8-head"><div><small>JARVIS / CONTEXT</small><h2>Knowledge Vault</h2></div><div class="ws14-window-actions"><button type="button" data-jc8="expand" aria-label="Toggle document workspace size">↔</button><button type="button" data-jc8="close" aria-label="Close knowledge vault">×</button></div></div><nav class="jc8-tabs"><button data-jc8-tab="vault" type="button">Knowledge</button><button data-jc8-tab="memory" type="button">Memory</button><button data-jc8-tab="sources" type="button">Sources</button><span class="jc8-grow"></span><button data-jc8="refresh" type="button">Refresh</button></nav><p class="jc8-status" role="status" aria-live="polite"></p><div class="jc8-body"></div>`;
 document.body.append(dialog);
 const body=dialog.querySelector('.jc8-body'),status=dialog.querySelector('.jc8-status');
 let expanded=false,sidebarWasOpen=false;function canDock(){return !expanded&&innerWidth>=1100&&document.getElementById('personalChat184')?.hidden===false&&!document.getElementById('mobileChatHost12')?.open;}function present(){const docked=canDock(),wasDocked=dialog.classList.contains('ws14-docked'),history=document.querySelector('#personalChat184 .pc184-history'),toggle=document.querySelector('#personalChat184 [data-pc=history]');if(docked&&!wasDocked&&history){sidebarWasOpen=!history.hidden;history.hidden=true;toggle?.setAttribute('aria-expanded','false');}else if(!docked&&wasDocked&&history&&innerWidth>=1100){history.hidden=!sidebarWasOpen;toggle?.setAttribute('aria-expanded',String(sidebarWasOpen));}if(dialog.open&&dialog.matches(':modal')===docked)dialog.close();dialog.classList.toggle('ws14-docked',docked);document.body.classList.toggle('ws14-doc-open',docked);if(!dialog.open){if(docked)dialog.show();else dialog.showModal();}dialog.querySelector('[data-jc8=expand]').hidden=innerWidth<1100||document.getElementById('personalChat184')?.hidden!==false;}window.addEventListener('resize',()=>{if(dialog.open)present();});dialog.querySelector('[data-jc8=expand]').onclick=()=>{expanded=!expanded;present();};
 let tab='vault',data=null,memories=[],busy=false,selected=[],filter='',current=null,focusFrom=null,loadEpoch=0;
 function node(tag,text='',cls=''){const el=document.createElement(tag);if(text!==''&&text!=null)el.textContent=String(text);if(cls)el.className=cls;return el;}
 function button(text,fn,cls=''){const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;}
 function label(text,control){const el=node('label','', 'jc8-field');el.append(node('span',text),control);return el;}
 function section(title,detail){const el=node('section','','jc8-card');el.append(node('h3',title));if(detail)el.append(node('p',detail,'jc8-muted'));return el;}
 function say(t,error=false){status.textContent=t;status.classList.toggle('jc8-error',error);}
 async function api(path,p){const r=await session.fetch(path,{headers:{'X-Jarvis-Account':session.user.id},signal:AbortSignal.timeout(path.startsWith('/api/knowledge-actions/')?155000:30000),...(p===undefined?{}:{method:'POST',body:JSON.stringify(p)})});let out;try{out=await r.json();}catch{throw Error('Knowledge service unavailable');}if(!r.ok)throw Object.assign(Error(out.error||'Request failed'),{status:r.status});return out;}
 async function run(fn){if(busy)return;busy=true;dialog.setAttribute('aria-busy','true');for(const b of dialog.querySelectorAll('button'))b.disabled=true;try{await fn();}catch(e){if(e.status===401||e.message.startsWith('Account changed')){pending.length=0;data=null;memories=[];selected=[];current=null;body.replaceChildren();say('Session changed. Reload before continuing.',true);}else say(e.message||'Unable to complete operation',true);}finally{busy=false;dialog.removeAttribute('aria-busy');for(const b of dialog.querySelectorAll('button'))b.disabled=false;}}
 async function refresh(){const epoch=++loadEpoch;if(tab==='memory'){const r=await api('/api/memories');if(epoch!==loadEpoch)return;if(!Array.isArray(r)||r.some(m=>typeof m?.content!=='string'))throw Error('Invalid memory response');memories=r;}else{const r=await api('/api/knowledge');if(epoch!==loadEpoch)return;data=r;}draw();}
 function close(){if(busy)return;if(dialog.classList.contains('ws14-docked')&&sidebarWasOpen){const h=document.querySelector('#personalChat184 .pc184-history');if(h)h.hidden=false;document.querySelector('#personalChat184 [data-pc=history]')?.setAttribute('aria-expanded','true');}dialog.close();dialog.classList.remove('ws14-docked');document.body.classList.remove('ws14-doc-open');expanded=false;sidebarWasOpen=false;body.replaceChildren();data=null;memories=[];selected=[];current=null;filter='';say('');focusFrom?.focus();}
 function open(which='vault',proposal=''){if(!dialog.open){focusFrom=document.activeElement;present();}if(busy)return;tab=['vault','memory','sources'].includes(which)?which:'vault';current=null;selected=[];filter='';say('Loading private context…');run(async()=>{await refresh();if(tab==='memory'&&proposal)memoryEditor(null,proposal);say('Changes apply to subsequent messages.');});}
 function date(ms){const n=Number(ms);return Number.isFinite(n)&&n>0?new Date(n).toLocaleString():'';}
 function size(n){return n<1000?n+' B':(n/1000).toFixed(1)+' KB';}
 function list(container,query){container.replaceChildren();const items=(data?.items||[]).filter(d=>d.path.toLocaleLowerCase().includes(query.toLocaleLowerCase()));if(!items.length){container.append(node('p',query?'No matching files.':'No documents yet. Add Markdown files or a folder.','jc8-muted'));return;}
  for(const d of items){const row=node('article','','jc8-row');const details=node('div','','jc8-grow');details.append(node('strong',d.path),node('small',[d.source==='folder'?'Connected folder':'Private upload',d.pinned?'Core context':null,size(d.bytes)].filter(Boolean).join(' · '),'jc8-muted'));row.append(details,button('Open',()=>run(async()=>{current=await api('/api/knowledge/'+d.id);docEditor(current);say('');})));container.append(row);}}
 function imports(container){container.replaceChildren();if(!selected.length)return;const box=section('Import review',`${selected.length} selected text files. Check paths before importing.`);const paths=node('div','','jc8-paths');for(const f of selected)paths.append(node('div',f.path+' · '+size(f.bytes)));box.append(paths);const replace=document.createElement('input');replace.type='checkbox';const pin=document.createElement('input');pin.type='checkbox';const line=(check,text)=>{const l=node('label','','jc8-check');l.append(check,node('span',text));return l;};box.append(line(replace,'Replace existing files with the same relative path (preserves existing pins)'),line(pin,'Pin documents inside 00-Core folders for every conversation'));
  const actions=node('div','','jc8-row');actions.append(button('Cancel',()=>{selected=[];imports(container);}),button('Import selected files',()=>run(async()=>{const r=await api('/api/knowledge/import',{revision:data.revision,replace:replace.checked,pinCore:pin.checked,documents:selected.map(({path,content})=>({path,content}))});selected=[];await refresh();say(`Imported successfully. Private vault revision ${r.revision}.`);}), 'jc8-primary'));box.append(actions);container.append(box);
 }
 async function pick(files,folder,container){if(!files.length)return;const supported=files.filter(f=>/\.(md|txt)$/i.test(f.name)&&!String(f.webkitRelativePath||f.name).split('/').some(s=>s.startsWith('.')));if(!supported.length)throw Error('No supported .md or .txt documents selected');if(supported.length>100||supported.reduce((n,f)=>n+f.size,0)>2000000)throw Error('Import limit: 100 files and 2 MB');const out=[];for(const f of supported){if(f.size>120000)throw Error('File exceeds 120 KB: '+f.name);let content;try{content=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer());}catch{throw Error('Not valid UTF-8: '+f.name);}if(!content.trim()||content.includes('\0'))throw Error('Empty or invalid document: '+f.name);out.push({path:folder?(f.webkitRelativePath||f.name):f.name,content,bytes:f.size});}selected=out;imports(container);say(files.length===supported.length?'Review and confirm the import.':`${files.length-supported.length} unsupported or hidden files skipped. Review the selected text files.`);}
 function vault(){const top=section('Private knowledge','Pinned documents enter core context; other documents are retrieved when their contents match your question. Your library is not shared with other accounts.');const items=data?.items||[],uploaded=items.filter(d=>d.source==='upload'),pinned=items.filter(d=>d.pinned);top.append(node('p',`${uploaded.length}/100 uploaded · ${size(uploaded.reduce((n,d)=>n+d.bytes,0))} · ${pinned.length} core · ${items.length-uploaded.length} connected files`,'jc8-muted'));const actions=node('div','','jc8-row jc8-wrap');const importArea=node('div');const file=document.createElement('input');file.type='file';file.multiple=true;file.accept='.md,.txt,text/markdown,text/plain';file.hidden=true;const folder=document.createElement('input');folder.type='file';folder.multiple=true;folder.setAttribute('webkitdirectory','');folder.hidden=true;for(const [el,isFolder] of [[file,false],[folder,true]])el.onchange=()=>{const files=[...el.files];el.value='';run(()=>pick(files,isFolder,importArea));};if(session.knowledgeWriteEnabled)actions.append(button('Drive history',()=>run(showDriveHistory)));actions.append(button('＋ Add files',()=>file.click()),button('＋ Add folder',()=>folder.click()),button('＋ New document',()=>docEditor(null)));top.append(actions,file,folder);body.append(top,importArea);imports(importArea);const input=document.createElement('input');input.type='search';input.placeholder='Find a document…';input.value=filter;input.setAttribute('aria-label','Find a knowledge document');const files=node('div','','jc8-list');input.oninput=()=>{filter=input.value;list(files,filter);};body.append(input,files);list(files,filter);}

 function studio(text,before=null,filename='document.md',plain=false){const wrap=node('div','','ws14-studio'),bar=node('div','','ws14-toolbar'),page=node('article','','ws14-paper'),raw=node('textarea');raw.readOnly=true;raw.value=text;raw.setAttribute('aria-label','Proposed / resulting content');raw.hidden=true;const preview=()=>{page.replaceChildren();if(plain){const pre=node('pre');pre.textContent=text;page.append(pre);}else window.JarvisMarkdownRender(page,text);};preview();const tabs=[];function mode(which){for(const [b,key] of tabs)b.setAttribute('aria-pressed',String(key===which));raw.hidden=which!=='source';page.hidden=which==='source';if(which==='preview')preview();if(which==='original'){page.replaceChildren();window.JarvisMarkdownRender(page,before||'');if(!before)page.append(node('p','No previous document.','jc8-muted'));}if(which==='changes'){page.replaceChildren();const a=String(before||'').split('\n'),b=text.split('\n');let prefix=0,suffix=0;while(prefix<a.length&&prefix<b.length&&a[prefix]===b[prefix])prefix++;while(suffix<a.length-prefix&&suffix<b.length-prefix&&a[a.length-1-suffix]===b[b.length-1-suffix])suffix++;for(const l of a.slice(0,prefix))page.append(node('div',l,'ws14-diff-line'));for(const l of a.slice(prefix,a.length-suffix))if(l||before)page.append(node('div','− '+l,'ws14-remove'));for(const l of b.slice(prefix,b.length-suffix))page.append(node('div','+ '+l,'ws14-add'));for(const l of b.slice(b.length-suffix))page.append(node('div',l,'ws14-diff-line'));}}for(const [title,key] of [['Preview','preview'],['Markdown','source'],...(before!==null?[['Changes','changes'],['Original','original']]:[])]){const b=button(title,()=>mode(key));tabs.push([b,key]);bar.append(b);}bar.append(node('span','','jc8-grow'),button('Copy',async()=>{try{await navigator.clipboard.writeText(text);say('Copied.');}catch{say('Clipboard unavailable.',true);}}),button('Download',()=>downloadText(text,filename.split('/').pop())));wrap.append(bar,page,raw);mode('preview');wrap.updateText=value=>{text=value;raw.value=value;mode('preview');};return wrap;}
 function downloadText(text,name){const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
 function csvPreview(text){const rows=[];let row=[],cell='',quoted=false;const finish=()=>{row.push(cell);cell='';rows.push(row);row=[];};for(let i=0;i<text.length&&rows.length<201;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(quoted||!cell)quoted=!quoted;else cell+=c;}else if(c===','&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;finish();}else cell+=c;}if((cell||row.length)&&rows.length<201)finish();const box=node('div','','ws14-csv');if(!rows.length)return box;const table=node('table'),head=node('thead'),tr=node('tr'),tbody=node('tbody');const headers=rows.shift().slice(0,40);let sorted=rows.slice(),direction=1,last=-1;const draw=()=>{tbody.replaceChildren();for(const r of sorted){const line=node('tr');for(let i=0;i<headers.length;i++)line.append(node('td',r[i]||''));tbody.append(line);}};headers.forEach((v,i)=>{const th=node('th');th.append(button(v||'Column '+(i+1),()=>{direction=last===i?-direction:1;last=i;sorted.sort((a,b)=>direction*String(a[i]||'').localeCompare(String(b[i]||''),undefined,{numeric:true}));draw();}));tr.append(th);});head.append(tr);table.append(head,tbody);draw();box.append(node('p','CSV preview · up to 200 rows and 40 columns · click headers to sort','jc8-muted'),table);return box;}
 function localArtifact(){if(busy)return;const picker=node('input');picker.type='file';picker.accept='.md,.txt,.csv,.json,.pdf,.png,.jpg,.jpeg,.webp';picker.onchange=async()=>{const f=picker.files[0];if(!f)return;if(f.size>20000000){alert('Local preview limit: 20 MB');return;}if(/\.pdf$/i.test(f.name)){driveShell();say('Local PDF · not uploaded or sent to AI');const top=section(f.name,'PDF DOCUMENT · '+size(f.size));top.append(node('p','Open the browser’s native PDF viewer for pages, zoom, search and print.','jc8-muted'),button('Open PDF viewer ↗',()=>{const url=URL.createObjectURL(new Blob([f],{type:'application/pdf'}));const a=node('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.click();setTimeout(()=>URL.revokeObjectURL(url),120000);},'jc8-primary'));body.append(top);return;}driveShell();say('Local preview only · not uploaded or sent to AI');const top=section(f.name,'LOCAL ARTIFACT');body.append(top);if(/\.(png|jpe?g|webp)$/i.test(f.name)){const url=URL.createObjectURL(f);const img=node('img');img.className='ws14-image';img.alt=f.name;img.onload=()=>URL.revokeObjectURL(url);img.onerror=()=>URL.revokeObjectURL(url);img.src=url;top.append(img);}else{const text=await f.text();if(!dialog.open||!top.isConnected)return;if(text.length>500000){say('Text preview limited to 500,000 characters.',true);return;}if(/\.json$/i.test(f.name)){try{top.append(studio(JSON.stringify(JSON.parse(text),null,2),null,f.name,true));}catch{top.append(studio(text,null,f.name));}}else if(/\.csv$/i.test(f.name)){top.append(csvPreview(text),studio(text,null,f.name,true));}else top.append(studio(text,null,f.name));}};picker.click();}
 function docEditor(d){body.replaceChildren();const readOnly=d?.source==='folder';const top=section(d?d.path:'New Markdown document',readOnly?'Read-only connected file. Edit it in the source folder and synchronize.':'Private Markdown text. Pin only concise, stable information.');const title=document.createElement('input');title.value=d?.path||'';title.placeholder='Projects/SiteWarrior.md';title.maxLength=240;title.required=true;title.readOnly=!!d;const content=document.createElement('textarea');content.value=d?.content||'';content.rows=15;content.maxLength=120000;content.required=true;content.readOnly=readOnly;const pin=document.createElement('input');pin.type='checkbox';pin.checked=!!d?.pinned;pin.disabled=readOnly;const p=node('label','','jc8-check');p.append(pin,node('span','Pin as core knowledge (8,000 characters total per uploaded vault)'));const f=document.createElement('form');f.className='jc8-form';f.append(label('Relative file path',title));if(d){const preview=studio(d.content,null,d.path);f.append(preview);const edit=label('Edit Markdown source',content);edit.hidden=true;if(!readOnly){content.addEventListener('input',()=>preview.updateText(content.value));f.append(button('Edit source',()=>{edit.hidden=!edit.hidden;if(!edit.hidden)content.focus();}),edit,p);}}else f.append(label('Markdown',content),p);const actions=node('div','','jc8-row jc8-wrap');actions.append(button('Back',()=>{current=null;draw();}));if(readOnly&&session.knowledgeWriteEnabled){actions.append(button('Drive history',()=>run(()=>showDriveHistory(d.path))));if(d.timeline?.lastObservedChangeAt)top.append(node('p','Change observed '+date(d.timeline.lastObservedChangeAt),'jc8-muted'));}if(d&&!readOnly){actions.append(button('Delete',()=>{if(!confirm('Delete this private document?'))return;run(async()=>{await api('/api/knowledge/delete',{revision:data.revision,id:d.id});current=null;await refresh();say('Document deleted.');});}));}if(!readOnly){const save=node('button','Save document','jc8-primary');save.type='submit';actions.append(save);}f.append(actions);f.onsubmit=e=>{e.preventDefault();if(readOnly)return;run(async()=>{if(d){await api('/api/knowledge/update',{revision:data.revision,id:d.id,content:content.value,pinned:pin.checked});}else{await api('/api/knowledge/import',{revision:data.revision,documents:[{path:title.value,content:content.value,pinned:pin.checked}],replace:false,pinCore:false});}current=null;await refresh();say('Document saved.');});};top.append(f);body.append(top);if(!d)content.focus();}
 // Only the authenticated snapshot holds unconfirmed suggestions. Never mine history on load.
 const categories=['profile','personal preferences','communication','goals','projects','decisions','business','personal','summaries','instructions'];
 const pendingKey='jarvis-memory-proposals-v1';
 const pending=[];
 try{
  const saved=JSON.parse(window.JarvisPreviewStorage.getItem(pendingKey)||'[]');
  if(Array.isArray(saved))for(const item of saved.slice(0,12)){
   if(item?.status!=='pending'||item.source!=='conversation'||!categories.includes(item.category)||
      typeof item.content!=='string'||!item.content.trim()||item.content.length>500||
      !(item.projectId===null||typeof item.projectId==='string'&&item.projectId.length<=100))continue;
   pending.push({status:'pending',source:'conversation',category:item.category,importance:3,
    projectId:item.projectId,content:item.content});
  }
 }catch{/* An invalid queue must not block opening the workspace. */}
 function persistQueue(){
  window.JarvisPreviewStorage.setItem(pendingKey,JSON.stringify(pending));
  return window.JarvisPreviewStorage.flush();
 }
 const rules=[
  ['decisions',/^(we decided|i decided|decision|decyzja|ustaliliśmy|zdecydowałem|zdecydowałam)\b/iu],
  ['communication',/^(respond in|answer in|odpowiadaj|pisz do mnie|always reply)\b/iu],
  ['goals',/^(my goal|moim celem|mój cel|our objective)\b/iu],
  ['projects',/^(project update|aktualizacja projektu|project status|status projektu)\b/iu],
  ['personal preferences',/^(i prefer|i like|wolę |preferuję |lubię )/iu],
  ['instructions',/^(always |never |zawsze |nigdy )/iu],
  ['profile',/^(my name is|mam na imię|nazywam się|i work as) /iu]
 ];
 const canonical=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
 function candidate(text,projectId){
  if(typeof text!=='string'||text.length>500||text.length<9||/[?\n@]|https?:|password|token|secret|hasło|klucz|api.key|\d{6}/iu.test(text))return;
  const category=rules.find(([,re])=>re.test(text.trim()))?.[0];
  if(!category||pending.some(m=>canonical(m.content)===canonical(text)))return;
  pending.unshift({content:text.trim(),category,projectId:projectId||null,importance:3,source:'conversation',status:'pending'});
  if(pending.length>12)pending.pop();
  persistQueue().catch(()=>{}); // The snapshot adapter exposes retry and conflict feedback.
  if(dialog.open&&tab==='memory'&&!busy&&!body.querySelector('form'))draw();
 }
 function conflictIndex(){
  // Retain two distinct examples per key so a row can exclude itself.
  const byTopic=new Map();
  function keys(item){
   const scope=JSON.stringify([item.category,item.projectId||null]);
   if(['communication','profile'].includes(item.category))return [scope];
   return [...new Set(canonical(item.content).match(/[\p{L}\d]{5,}/gu))].slice(0,20).map(w=>scope+w);
  }
  for(const m of memories)for(const key of keys(m)){
   const list=byTopic.get(key)||[];
   if(list.length<2&&list[0]!==m)list.push(m);
   byTopic.set(key,list);
  }
  return item=>{
   for(const key of keys(item)){
    const match=byTopic.get(key)?.find(m=>m.id!==item.id&&canonical(item.content)!==canonical(m.content));
    if(match)return match;
   }
  };
 }
 function folders(){
  try{return JSON.parse(window.JarvisPreviewStorage.getItem('jarvis-chat-projects-v1')||'[]').filter(p=>typeof p?.name==='string'&&typeof p.id==='string').slice(0,30)}catch{return []}
 }
 function choose(options,value,name){
  const el=node('select');el.setAttribute('aria-label',name);
  for(const [id,title] of options)el.add(new Option(title,id));
  el.value=value;return el;
 }
 const categoryOptions=categories.map(c=>[c,c[0].toUpperCase()+c.slice(1)]);
 async function drop(item){
  const i=pending.indexOf(item);
  if(i<0)return;
  pending.splice(i,1);
  await persistQueue();
 }
 function memoryEditor(m,proposal=null){
  const item=typeof proposal==='string'?{content:proposal,source:'assistant draft'}:proposal;
  const seed=item||m||{};
  body.replaceChildren();
  const top=section(item?'Review proposed memory':m?'Edit memory':'New memory',
   item?'Unconfirmed · '+seed.source+'. Check the wording before approval.':'Only confirmed memories are selected for future chats.');
  const content=node('textarea');content.value=seed.content||'';content.rows=5;content.maxLength=2000;content.required=true;
  const category=choose(categoryOptions,seed.category||'personal','Category');
  const projects=folders().map(p=>[p.id,p.name]);
  if(seed.projectId&&!projects.some(([id])=>id===seed.projectId))projects.push([seed.projectId,'Archived project']);
  const project=choose([['','Personal · all chats'],...projects],seed.projectId||'','Project');
  const importance=choose([1,2,3,4,5].map(i=>[i,i===5?'5 · Essential':i===1?'1 · Low':String(i)]),seed.importance||3,'Importance');
  const f=node('form','','jc8-form rc15-form');
  f.append(label('Memory',content),label('Category',category),label('Chat project',project),label('Importance',importance));
  if(item&&m)f.append(node('p','Replaces · '+m.content,'jc8-memory-text'));
  const actions=node('div','','jc8-row');
  actions.append(button('Cancel',draw));
  if(item)actions.append(button('Reject',()=>run(async()=>{await drop(item);draw();say('Proposal dismissed.');})));
  const save=node('button',item?(m?'Approve update':'Approve memory'):'Save memory','jc8-primary');
  save.type='submit';actions.append(save);f.append(actions);
  f.onsubmit=e=>{e.preventDefault();run(async()=>{
   const value={content:content.value,category:category.value,projectId:project.value||null,importance:Number(importance.value),source:seed.source||'manual'};
   if(value.projectId)await window.JarvisPreviewStorage.flush();
   await api(m?'/api/memories/update':'/api/memories',m?{...value,id:m.id,version:m.version}:value);
   await drop(item);await refresh();say('Memory saved. Applies to subsequent messages.');
  });};
  top.append(f);body.append(top);content.focus();
 }
 function memory(){
  const top=section('Memory & Intelligence','Confirmed entries inform future chats. Suggestions sync privately to your account and require approval. Deleting a memory leaves chat history and Vault documents unchanged.');
  const projects=folders();
  const names=new Map(projects.map(p=>[p.id,p.name]));
  const search=node('input');search.type='search';search.placeholder='Search memories';search.setAttribute('aria-label','Search memories');
  const cat=choose([['','All categories'],...categoryOptions],'','Filter category');
  const project=choose([['','All projects'],['-','Personal'],...names],'','Filter project');
  const filters=node('div','','rc15-filters');filters.append(search,cat,project);
  top.append(button('＋ Add memory',()=>memoryEditor(null)),filters);
  const list=node('div','','rc15-list');body.append(top,list);
  const conflict=conflictIndex();
  let limit=30;
  function paint(){
   list.replaceChildren();
   let shown=0;
   for(const m of [...pending,...memories]){
    const proposed=m.status==='pending';
    if(cat.value&&cat.value!==m.category||project.value&&project.value!==(m.projectId||'-')||!canonical(m.content).includes(canonical(search.value)))continue;
    if(shown++===limit){
     list.append(button('Show more memories',()=>{limit+=30;paint();}));
     break;
    }
    const row=node('article','','jc8-card rc15-entry');
    const related=conflict(m);
    row.append(node('small',(proposed?'Review':'Confirmed')+' · '+m.category+' · '+(m.projectId?names.get(m.projectId)||'Archived project':'Personal'),'jc8-muted'),node('p',m.content,'jc8-memory-text'));
    const details=node('details');details.append(node('summary','Source & details'),node('p',[m.source,'Importance '+m.importance+'/5',m.id?'#'+m.id:'',m.created?'Created '+date(m.created):'',m.updated?'Updated '+date(m.updated):''].filter(Boolean).join(' · '),'jc8-muted'));row.append(details);
    const actions=node('div','','jc8-row');
    if(related)row.append(node('p','Possible conflict · '+related.content,'rc15-warning'));
    if(proposed){
     actions.append(button('Review memory',()=>memoryEditor(null,m)));
     if(related)actions.append(button('Review update',()=>memoryEditor(related,m)));
     actions.append(button('Reject',()=>run(async()=>{await drop(m);paint();say('Suggestion discarded.');})));
    }else actions.append(button('Edit',()=>memoryEditor(m)),button('Delete',()=>{
     if(!confirm('Delete this app memory?'))return;
     run(async()=>{await api('/api/memories/delete',{id:m.id,version:m.version});
     await drop(pending.find(x=>canonical(x.content)===canonical(m.content)));await refresh();say('Memory deleted.');});
    }));
    row.append(actions);list.append(row);
   }
   if(!list.childElementCount)list.append(node('p',memories.length||pending.length?'No matching entries.':'No memories yet. Add a fact or preference.','jc8-muted'));
  }
  search.oninput=cat.onchange=project.onchange=()=>{limit=30;paint();};paint();
 }
 function sources(){const mirror=data?.mirror||{};const upload=section('Private uploads','Available now. Add local Markdown or text files and folders, including a locally synchronized Google Drive folder. Re-import with replacement enabled to update matching paths. Remove deleted source files manually.');upload.append(button('Open Knowledge',()=>switchTab('vault')));const folder=section('Connected folder',mirror.enabled?(mirror.available?'Online · read-only mirror. Changes are detected on the next request.':'Configured, but the folder is unavailable. Contact the administrator.'):'Not connected. Configure the optional administrator-managed folder mirror. Google Drive, Dropbox, OneDrive or a local folder can feed a mirror via a separate trusted sync process.');if(mirror.enabled)folder.append(node('p',`${(data?.items||[]).filter(d=>d.source==='folder').length} files available · ${mirror.skipped||0} skipped${mirror.truncated?' · limits reached':''}`,'jc8-muted'));body.append(upload,folder,section('Data boundary','No credentials or public sharing links belong in this vault. A connected folder is scoped to the configured owner, never to a shared workspace. External sync credentials stay outside the app and Hermes. Vault data is stored in the private application database, not end-to-end encrypted. Only selected text is sent to the configured AI provider.'));
 }
 function draw(){body.replaceChildren();for(const b of dialog.querySelectorAll('[data-jc8-tab]')){const on=b.dataset.jc8Tab===tab;b.setAttribute('aria-current',on?'page':'false');}if(tab==='vault'){if(data)vault();}else if(tab==='memory')memory();else sources();}
 function switchTab(t){if(busy)return;tab=t;current=null;selected=[];say('Loading…');run(async()=>{await refresh();say('');});}
 dialog.querySelector('[data-jc8=close]').onclick=close;dialog.querySelector('[data-jc8=refresh]').onclick=()=>run(async()=>{current=null;selected=[];await refresh();say('Refreshed.');});for(const b of dialog.querySelectorAll('[data-jc8-tab]'))b.onclick=()=>switchTab(b.dataset.jc8Tab);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}});
 // The browser receives a server-generated, complete before/after preview. Only
 // an explicit click on Approve sends the proposal ID and exact digest.
 const driveApi=(action,p={})=>api('/api/knowledge-actions/'+action,p);
 function driveShell(){if(!dialog.open){focusFrom=document.activeElement;present();}tab='vault';current=null;body.replaceChildren();}
 function renderDrivePreview(p){body.replaceChildren();const top=section(p.path,`${p.operation.toUpperCase()} · ${p.state} · ${date(p.created*1000)}`);top.append(studio(p.after||'',p.before||'',p.path));if(p.state==='unknown')top.append(node('p','Outcome uncertain: inspect the actual Drive document before making another proposal.','jc8-muted'));const actions=node('div','','jc8-row jc8-wrap');actions.append(button('History',()=>run(()=>showDriveHistory(p.path))));if(p.state==='pending'){
  top.append(node('p','Review the full text. Approval checks the current Drive version again. Avoid editing the same file elsewhere during approval. Proposal expires after 10 minutes.','jc8-muted'));
  actions.append(button('Reject',()=>run(async()=>{const r=await driveApi('reject',{id:p.id});await showDriveHistory(p.path);say('Proposal '+r.state+'. No document written.');})),button('Approve & write',()=>run(async()=>{say('Writing approved version and verifying Google Drive…');const r=await driveApi('approve',{id:p.id,afterHash:p.afterHash});renderDrivePreview({...p,...r});say(r.state==='applied'?(r.synced?'Saved and verified on Google Drive. Knowledge refreshed.':'Saved and verified on Google Drive. Mirror refresh pending; check sync before relying on new content.'):'Operation '+r.state,r.state!=='applied');}),'jc8-primary'));
 }else if(p.state==='applied'&&p.before){actions.append(button('Review rollback',()=>run(async()=>{const r=await driveApi('preview',{path:p.path,operation:'rollback',versionId:p.id});renderDrivePreview(r);say('Review the rollback before approval.');})));}
 actions.classList.add('ws14-approval');top.append(actions);body.append(top);}
 async function showDriveHistory(path=''){const r=await driveApi('history');body.replaceChildren();const top=section('Google Drive change history','Private audit history of JARVIS proposals. Includes rejected, expired, uncertain and confirmed operations. External edits are tracked separately in the mirror timeline.');top.append(button('Back to vault',()=>run(refresh)));body.append(top);const items=(r.items||[]).filter(x=>!path||x.path===path);if(!items.length)body.append(node('p','No recorded operations.','jc8-muted'));for(const item of items){const row=node('article','','jc8-row');const detail=node('div','','jc8-grow');detail.append(node('strong',item.path),node('small',`${item.operation} · ${item.state} · ${date(item.created*1000)}`,'jc8-muted'));row.append(detail,button('Review',()=>run(async()=>{renderDrivePreview(await driveApi('detail',{id:item.id}));say('');})));body.append(row);}}
 function openDriveReview(draft){if(!session.knowledgeWriteEnabled||busy)return;driveShell();say('Loading current Drive document and building preview…');run(async()=>{const {kind,...proposal}=draft;const p=await driveApi('preview',proposal);renderDrivePreview(p);say('Review required. Nothing has been written.');});}
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const validDate=v=>v===''||typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
 function parseDraft(text){const matches=[...String(text).matchAll(/(?:^|\n)```jarvis-draft[ \t]*\r?\n([\s\S]*?)\r?\n```[ \t]*(?=\r?\n|$)/g)];if(matches.length!==1)return null;const m=matches[0];if(text.slice(m.index+m[0].length).trim()||m[1].length>12000)return null;let p;try{p=JSON.parse(m[1]);}catch{return null;}if(!p||typeof p!=='object'||Array.isArray(p))return null;
  const s=(v,n)=>typeof v==='string'&&v.length<=n?v.trim():'';let draft;if(p.kind==='drive_document'){if(!session.knowledgeWriteEnabled||!['create','append','replace'].includes(p.operation)||!s(p.path,240)||typeof p.content!=='string'||!p.content.trim()||p.content.length>10000||p.operation==='replace'&&(typeof p.oldText!=='string'||!p.oldText.trim()||p.oldText.length>10000))return null;draft={kind:p.kind,operation:p.operation,path:p.path,content:p.content,...(p.operation==='replace'?{oldText:p.oldText}:{})};}else if(p.kind==='memory'){const content=s(p.content,2000);if(!content)return null;draft={kind:'memory',content};}else{
   if(!['task','goal','shared_task','shared_project'].includes(p.kind)||!s(p.title,150)||!validDate(p.due??''))return null;
   draft={kind:p.kind,title:s(p.title,150),due:p.due||'',details:s(p.details,4000),priority:['p1','p2','p3','p4'].includes(p.priority)?p.priority:'p3',area:['Personal','Career','Business','Health','Learning','Finance'].includes(p.area)?p.area:'Personal'};
   if(p.kind==='goal'){draft.target=s(p.target,200);draft.steps=Array.isArray(p.steps)?p.steps.slice(0,10).filter(x=>x&&s(x.title,150)&&validDate(x.due??'')).map(x=>({title:s(x.title,150),due:x.due||''})):[];}
   if(p.kind==='task'){if(Number.isInteger(p.estimate)&&p.estimate>=0&&p.estimate<=1440)draft.estimate=p.estimate;if(validDate(p.startDate??''))draft.startDate=p.startDate||'';for(const [field,limit] of [['folder',120],['tags',240],['subtasks',4000],['notes',4000],['docs',4000]])if(typeof p[field]==='string'&&p[field].length<=limit)draft[field]=p[field];}
   if(p.kind==='task'&&['everyday','weekly'].includes(p.repeat)){draft.repeat=p.repeat;draft.weekdays=Array.isArray(p.weekdays)?[...new Set(p.weekdays.filter(x=>Number.isInteger(x)&&x>=0&&x<=6))]:[];if(draft.repeat==='weekly'&&!draft.weekdays.length)return null;}
   if(p.kind.startsWith('shared_')){if(!Number.isSafeInteger(p.spaceId)||p.spaceId<1)return null;draft.spaceId=p.spaceId;draft.assignee=s(p.assignee,40);draft.projectId=typeof p.projectId==='string'&&uuid.test(p.projectId)?p.projectId:'';}
  }return {text:text.slice(0,m.index).trimEnd(),draft};
 }
 function review(draft,projectId=null){if(!draft||window.JarvisAssistantUI?.isBusy())return;if(draft.kind==='drive_document'){openDriveReview(draft);return;}if(draft.kind==='memory'){open('memory',{content:draft.content,source:'assistant draft',projectId});return;}if(draft.kind.startsWith('shared_')){if(!window.JarvisSharedSpaces?.reviewDraft)throw Error('Shared workspace editor unavailable');window.JarvisSharedSpaces.reviewDraft(draft).catch(e=>alert(e.message||'Unable to open workspace editor'));return;}window.JarvisRecordDraft?.open(draft);}
 window.JarvisContextUI={candidate,open,close,closeDocked(){if(dialog.classList.contains('ws14-docked'))close();},parseDraft,review,localArtifact};
})();
