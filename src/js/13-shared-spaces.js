(()=>{'use strict';
 const session=window.JarvisSession;
 const page=document.createElement('section');page.id='sharedSpace186';page.hidden=true;page.setAttribute('aria-label','Business workspaces');document.body.append(page);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const label=v=>String(v||'').replace(/^./,s=>s.toUpperCase());
 let revenueView262='pipeline';const revenueViews262={pipeline:'CRM & Pipeline',companies:'Companies',contacts:'Contacts',research:'Research & Missions',campaigns:'Campaigns & Approvals',profile:'Company Profile',connections:'Connections & Inbox'};let desktop=false,choosing=true;let list=[],current=null,detail=null,tab='project',busy=false,edit=null,focusFrom=null,seq=0;
 const privateCompanies=()=>window.JarvisCompanyNavigation?.list()||[];
 const businessKinds={overview:'Overview',revenue:'Revenue',project:'Projects',task:'Tasks',document:'Documents',finance:'Finance',members:'Members'};
 const writable=()=>['owner','admin','editor'].includes(detail?.space.role),manager=()=>['owner','admin'].includes(detail?.space.role);
 let epoch41=0,kinds=businessKinds;
 const ugc41=()=>detail?.space.type==='ugc_travel';
 const typePicker='<select name="type" aria-label="Workspace type"><option value="business">Business</option><option value="ugc_travel">UGC Travel</option></select>';
 function updateKinds(){
  kinds=ugc41()?Object.fromEntries([['overview','Overview'],...Object.values(JarvisWorkspaceRegistry6.groups('ugc_travel')).flat().map(([k,v])=>[k,v])]):businessKinds;
  if(!Object.hasOwn(kinds,tab)){edit=null;tab='overview'}
 }
 function stop41(){epoch41++;window.JarvisUGC41?.unmount()}
 async function api(path,p,signal){const r=await session.fetch(path,{headers:{'X-Jarvis-Account':session.user.id},signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000),...(p===undefined?{}:{method:'POST',body:JSON.stringify(p)})});const out=await r.json();if(!r.ok)throw Object.assign(Error(out.error||'Request failed'),{status:r.status});return out;}
 function error(e){const status=page.querySelector('[data-space-status]');if(status)status.textContent=e.message||'Unable to connect';}
 function choice(name,options,value){return `<select name="${name}">${options.map(([k,v])=>`<option value="${esc(k)}" ${k===value?'selected':''}>${esc(v)}</option>`).join('')}</select>`;}
 const input=(name,value='',extra='')=>`<input name="${name}" value="${esc(value)}" ${extra}>`;
 const field=(title,html)=>`<label class="sp186-field"><span>${title}</span>${html}</label>`;
 const area=(name,value,max=4000)=>`<textarea name="${name}" maxlength="${max}" rows="4">${esc(value)}</textarea>`;
 const options=(xs)=>xs.map(x=>[x,label(x)]);
 const projectChoices=()=>[['','No project'],...(detail?.records||[]).filter(r=>r.kind==='project').map(r=>[r.id,r.title])];
 const date=()=>{let d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
 function money(n,c){return new Intl.NumberFormat(undefined,{style:'currency',currency:c}).format(n/100);}
 function form(){if(!edit)return '';const r=edit,kind=r.kind;let fields=field('Title',input('title',r.title,'required maxlength="150"'));
  if(kind!=='project')fields+=field('Project',choice('projectId',projectChoices(),r.projectId||''));
  if(kind==='project')fields+=field('Status',choice('status',options(['planned','active','done','archived']),r.status||'planned'));
  if(kind==='task'){fields+=field('Status',choice('status',options(['todo','doing','done']),r.status||'todo'))+field('Due date',input('due',r.due,'type="date"'))+field('Assignee',choice('assignee',[['','Unassigned'],...detail.members.map(m=>[m.username,m.name+' (@'+m.username+')'])],r.assignee||''))+field('Priority',choice('priority',options(['low','normal','high','urgent']),r.priority||'normal'))+field('Start date',input('startDate',r.startDate,'type="date"'))+field('Estimate (minutes)',input('estimate',r.estimate??'','type="number" min="1" max="10080" step="1"'));}
  if(kind==='document')fields+=field('HTTPS link',input('url',r.url,'type="url" maxlength="2048" placeholder="https://…"'));
  if(kind==='finance')fields+=field('Type',choice('direction',options(['income','expense']),r.direction||'expense'))+field('Amount',input('amount',r.amountMinor===undefined?'':(r.amountMinor/100).toFixed(2),'required inputmode="decimal" maxlength="16" placeholder="0.00"'))+field('Currency',choice('currency',['PLN','EUR','USD','GBP'].map(x=>[x,x]),r.currency||'PLN'))+field('Date',input('date',r.date||date(),'type="date" required'))+field('Category',input('category',r.category,'maxlength="100"'));
  if(kind==='finance'&&detail.revenue?.linksEnabled){
   fields+=field('Opportunity',choice('opportunityId',[['','No linked opportunity'],...detail.revenue.leads.map(l=>[l.id,l.title])],r.opportunityId||''));
   fields+=field('Unique receipt reference · required for linked entries',input('receipt',r.receipt,'maxlength="80"'));
   fields+='<p>Enter money received or paid only. Keep estimates and unpaid invoices out of this ledger.</p>';
  }
  fields+=field(kind==='document'?'Document content':'Notes',area('details',r.details,kind==='document'?12000:4000));
  return `<section class="sp186-card"><h2>${r.id?'Edit':'New'} ${kind}</h2><form data-space-form="record"><div class="sp186-form-grid">${fields}</div><div class="sp186-row"><button class="primary" type="submit">Save</button><button type="button" data-sp="cancel">Cancel</button></div></form></section>`;
 }
 function records(){let rows=detail.records.filter(r=>r.kind===tab&&!(r.kind==='document'&&r.details?.startsWith('JARVIS_MINDMAP_V1\n')));let summary='';if(tab==='finance'){const totals={};for(const r of rows){const t=totals[r.currency]||={income:0,expense:0};t[r.direction]+=r.amountMinor;}summary=Object.entries(totals).map(([c,t])=>`<div class="sp186-card sp186-total"><small>${esc(c)} · BALANCE</small><h2>${money(t.income-t.expense,c)}</h2><p>Income ${money(t.income,c)} · Expenses ${money(t.expense,c)}</p></div>`).join('');}
  return `${summary}<div class="sp186-row"><h2>${kinds[tab]}</h2><span class="sp186-grow"></span>${writable()?'<button class="primary" data-sp="new">＋ New '+tab+'</button>':''}</div>${form()}${tab==='task'?`<div class="sp186-form-grid" data-task-filter30>${field('Search tasks',input('search','','type="search"'))}${field('Status',choice('filter',[['all','All'],...options(['todo','doing','done'])],'all'))}</div>`:''}<div class="sp186-list sp31-records">${rows.map(r=>{const linked=detail.taskLinks?.find(l=>l.taskId===r.id);let project=detail.records.find(p=>p.id===r.projectId);let meta=[r.status?label(r.status):'',project?.title||'',r.due?'Due '+r.due:'',r.assignee?'@'+r.assignee:'',r.date||'',r.category||'',r.priority?label(r.priority)+' priority':'',r.startDate?'Start '+r.startDate:'',r.estimate?r.estimate+' min':''].filter(Boolean).join(' · ');return `<article class="sp186-card" ${r.kind==='task'?'data-task-row30="'+esc(r.id)+'"':''}><div class="sp186-row"><strong>${esc(r.title)}</strong>${linked?`<button data-sp="linked41" data-id="${esc(r.id)}">UGC · ${esc(linked.label)}</button>`:""}<span class="sp186-grow"></span>${r.kind==='finance'?`<strong>${r.direction==='expense'?'−':'+'}${money(r.amountMinor,r.currency)}</strong>`:''}${writable()?`${r.kind==='task'?`<button data-sp="task-status30" data-id="${esc(r.id)}">${r.status==='done'?'Reopen':'Complete'}</button>`:''}<button data-sp="edit" data-id="${esc(r.id)}">Edit</button><button data-sp="delete" data-id="${esc(r.id)}" aria-label="Delete ${esc(r.title)}">×</button>`:''}</div>${meta?`<small>${esc(meta)}</small>`:''}${r.details?`<p class="sp186-pre">${esc(r.details)}</p>`:''}${r.url?`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Open document ↗</a>`:''}</article>`;}).join('')||'<p class="sp186-empty">No '+kinds[tab].toLowerCase()+' yet.</p>'}</div>${tab==='document'&&detail.notes?.length?`<section class="sp186-card"><h2>Previous shared notes</h2>${detail.notes.map(n=>`<p class="sp186-pre">${esc(n.author)} · ${esc(n.content)}</p>`).join('')}</section>`:''}`;
 }
 function memberPanel(){const role=detail.space.role,allowed=role==='owner'?['admin','editor','viewer']:['editor','viewer'];return `<div class="sp186-row"><h2>Members</h2></div><p>All members can view all records in this workspace, including finances. Personal workspaces and JARVIS conversations are not shared.</p>${manager()?`<section class="sp186-card"><form data-space-form="rename">${field('Workspace name',input('name',detail.space.name,'required maxlength="80"'))}<button type="submit">Rename</button></form></section><section class="sp186-card"><form data-space-form="member"><div class="sp186-form-grid">${field('Existing JARVIS username',input('username','','required maxlength="40" autocomplete="off"'))}${field('Role',choice('role',options(allowed),'viewer'))}</div><button class="primary" type="submit">Add member</button></form></section>`:''}<div class="sp186-list">${detail.members.map(m=>{const can=manager()&&m.role!=='owner'&&m.username!==session.user.username&&(role==='owner'||m.role!=='admin');return `<article class="sp186-card sp186-row"><div><strong>${esc(m.name)}</strong><small>@${esc(m.username)}</small></div><span class="sp186-grow"></span>${can?`<form data-space-form="role" class="sp186-row"><input type="hidden" name="username" value="${esc(m.username)}">${choice('role',options(allowed),m.role)}<button type="submit">Save</button></form><button data-sp="remove" data-user="${esc(m.username)}">Remove</button>`:`<small>${label(m.role)}</small>`}</article>`;}).join('')}</div>`;}
 const hqIcons={building:'<path d="M4 21V5l10-2v18M14 9h6v12M2 21h20M8 8h2m-2 4h2m-2 4h2m8-3h1m-1 4h1"/>',tasks:'<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m7 12 3 3 7-7"/>',leads:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-3-12a4 4 0 0 1 0 8"/><circle cx="9" cy="7" r="4"/>',layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',back:'<path d="m12 5-7 7 7 7M5 12h14"/>',refresh:'<path d="M20 7v5h-5M4 17v-5h5M5 9a8 8 0 0 1 13-4l2 3M4 16l2 3a8 8 0 0 0 13-4"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',plus:'<path d="M12 5v14M5 12h14"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/><circle cx="12" cy="12" r="8"/>',mark:'<path d="m3 20 9-16 9 16h-5l-4-8-4 8H3Z"/>'};
 const hqIcon=(name)=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+hqIcons[name]+'</svg>';
 const hqMetric=(name,value,icon)=>`<div class="hq194-metric"><span class="hq194-icon">${hqIcon(icon)}</span><div><small>${name}</small><strong>${value}</strong></div><i aria-hidden="true" class="hq194-wave"></i></div>`;
 const hqCompany=(name,meta,attr,selected,icon)=>`<button type="button" class="sp186-space hq194-company ${selected?'on':''}" ${attr}><span class="hq194-icon hq194-company-icon">${hqIcon(icon)}</span><span class="hq194-company-copy"><strong>${esc(name)}</strong><small>${esc(meta)}</small></span><span class="hq194-open">Open workspace ${hqIcon('arrow')}</span></button>`;
 const needsReview=r=>Boolean(r.draft?.trim())&&(!r.review||r.review.expires<=Date.now());
 const openLead=r=>!['Won','Lost'].includes(r.stage);
 const dueLead=r=>openLead(r)&&r.due&&r.due<=date();
 const lastCheck=r=>r.checks?.at(-1);
 const byDue=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999');
 function briefing(topic='review'){
  const {leads,profile,stages}=detail.revenue;
  const tasks=detail.records.filter(r=>r.kind==='task'&&r.status!=='done').sort(byDue);
  const due=leads.filter(dueLead).sort(byDue),pending=leads.filter(needsReview);
  const totals=new Map(),today=date(),since=new Date(today+'T00:00:00Z');
  since.setUTCDate(since.getUTCDate()-6);
  const from=since.toISOString().slice(0,10);
  for(const r of detail.records){
   if(r.kind!=='finance'||r.date<from||r.date>today)continue;
   if(!totals.has(r.currency))totals.set(r.currency,{income:0,expense:0});
   totals.get(r.currency)[r.direction]+=r.amountMinor;
  }
  const lines=[detail.space.name+' · '+today];
  const section=(name,rows)=>lines.push('',name,...(rows.length?rows:['No matching records']));
  if(topic==='review'&&profile?.goals)lines.push('Goals · '+profile.goals);
  if(['review','next'].includes(topic)){
   const t=tasks.find(r=>r.due&&r.due<=today);
   lines.push('Next action · '+(t?'Review task “'+t.title+'”':due.length?'Review follow-up for '+due[0].title:pending.length?'Review draft for '+pending[0].title:tasks.length?'Plan '+tasks[0].title:'No pending action found'));
  }
  if(['review','tasks'].includes(topic))section('Open tasks',tasks.map(t=>[t.due||'No date',t.title,t.assignee||'Unassigned'].join(' · ')));
  if(['review','follow'].includes(topic))section('Follow-ups due',due.map(r=>[r.due,r.title,r.owner,r.next,r.eligibility].join(' · ')));
  if(['review','drafts'].includes(topic))section('Pending or expired copy reviews',pending.map(r=>r.title+' · @'+r.owner));
  if(['review','pipeline'].includes(topic))section('Pipeline · current snapshot',stages.map(s=>s+' · '+leads.filter(r=>r.stage===s).length));
  if(['review','cash'].includes(topic))section('Finance entries · '+from+' to '+today,[...totals].map(([c,v])=>'Income '+money(v.income,c)+' · expenses '+money(v.expense,c)+' · net '+money(v.income-v.expense,c)));
  if(['review','research'].includes(topic))section('Source review',leads.map(r=>{
   const check=lastCheck(r);
   return [r.title,r.url,r.checked+' · '+r.observation,check?new Date(check.at).toISOString()+' · '+(check.error||'HTTP '+check.status+(check.scanned?' · construction phrase '+(check.notice?'present':'absent'):' · unscanned')):'No HTTP check recorded'].join('\n');
  }));
  return lines.join('\n');
 }
 const topics={review:'Company review',next:'Next action',tasks:'Open tasks',follow:'Follow-ups',drafts:'Pending drafts',pipeline:'Pipeline',cash:'Cash flow',research:'Source review'};
 function commandPanel(){
  return `<details class="sp186-card rev21"><summary>Company briefing · ${esc(detail.space.name)}</summary>
    <p>Uses this workspace’s loaded records. Refresh for changes. No model or external requests.</p>
    <div class="sp186-row">${Object.entries(topics).map(([k,v])=>`<button data-sp="brief" data-topic="${k}">${v}</button>`).join('')}</div>
    <form data-space-form="brief">${field('Ask about this company',input('question','','maxlength="160" placeholder="Start setup · What is due? · Show cash flow · What next?" required'))}<button>Ask</button></form>
    <p data-answer role="status" style="white-space:pre-wrap">${esc(briefing('next'))}</p>
    <button data-sp="report">Download company review</button></details>`;
 }
 function answer(question){
  const q=question.trim().toLowerCase();
  const topic=[['cash',/cash|expense|finance|income/],['drafts',/draft|approv/],['next',/next|priority/],['tasks',/task/],['follow',/follow|due/],['pipeline',/lead|pipeline|opportunit/],['research',/research|source|evidence/],['review',/review|brief/]].find(([,re])=>re.test(q));
  return topic?briefing(topic[0]):'Choose a topic above. This assistant only reads the current company records.';
 }
 function filters(){
  return `<div class="sp186-form-grid" data-pipeline>${field('Search',input('search','','type="search" placeholder="Company, owner, offer"'))}
   ${field('Show',choice('filter',[['all','All leads'],['due','Follow-ups due'],['pending','Needs review'],['checked','HTML checked'],...options(detail.revenue.stages)],'all'))}
   <button data-sp="campaign">Download filtered campaign brief</button><small role="status" data-count></small></div>`;
 }
 function filterLeads(){
  const q=page.querySelector('[data-pipeline] input').value.trim().toLowerCase(),v=page.querySelector('[data-pipeline] select').value;
  const leads=new Map(detail.revenue.leads.map(r=>[r.id,r]));
  let n=0;
  for(const card of page.querySelectorAll('[data-lead]')){
   const r=leads.get(card.dataset.lead);
   const match=[r.title,r.owner,r.offer,r.url].join(' ').toLowerCase().includes(q);
   card.hidden=!(match&&(v==='all'||v===r.stage||v==='due'&&dueLead(r)||v==='pending'&&needsReview(r)||v==='checked'&&lastCheck(r)?.scanned));
   if(!card.hidden)n++;
  }
  page.querySelector('[data-count]').textContent=n+' shown';
 }
 page.addEventListener('input',e=>{if(e.target.closest('[data-pipeline]'))filterLeads();});
 function handoff(id){
  const lead=detail.revenue.leads.find(r=>r.id===id);
  if(!lead||!writable())return;
  const marker='Opportunity · '+lead.id;
  const existing=detail.records.find(r=>r.kind==='task'&&r.opportunityId===id)||
   detail.records.find(r=>r.kind==='task'&&!r.opportunityId&&r.details?.split('\n').includes(marker));
  const owner=detail.members.some(m=>m.username===lead.owner)?lead.owner:'';
  edit=existing?{...existing}:{kind:'task',title:'Review · '+lead.title,due:lead.due,assignee:owner,status:'todo',
   details:[marker,lead.url,lead.observation,lead.next,lead.eligibility,'Internal review only. No sending authorization.'].join('\n')};
  if(detail.revenue.linksEnabled)edit.opportunityId=id;
  tab='task';render();page.querySelector('form[data-space-form="record"] input')?.focus();
 }
 const revLabels={description:'About',markets:'Markets',customer:'Ideal customer',offer:'Offer',price:'Indicative price',currency:'Currency',sales:'Sales process',brand:'Brand guidelines',goals:'Goals'};
 function sourceReport(r){
  const report=new Map([
   ['https://www.e-lectricians.com/',[14,0,0,'065b663a2cc77f070f82c26d3e7478be6ddea40e5334feeb718634d9d4035fe1']],
   ['https://community-landscape.com/',[1,0,0,'7c4e9356e1d7ecf8315e8bf89b919f71f36a65264ee6443fc2cb385081c1ef88']],
   ['https://www.happygreenservices.com/hum',[33,4,1,'4e1ed0773fdf98ade61100abfaf255fa3b53d517c032636ee35eb469a24557da']]
  ]).get(r.url);
  if(!report)return '';
  const [links,phone,forms,hash]=report;
  return `<details><summary>Mobile HTML review · 14 Dec 2026</summary>
   <p>Chrome · 390 × 844 · scripts and remote assets blocked. Construction text present. ${links} links · ${phone} telephone links · ${forms} forms.</p>
   <p>${phone?'Review the temporary message before proposing changes. Existing contact links were present.':'Check the visible phone number on a mobile device. The captured markup had no telephone link.'} No calls or form submissions were made.</p>
   <small>Source SHA-256 · ${hash}${lastCheck(r)?.sha256&&lastCheck(r).sha256!==hash?' · Latest HTML differs. Recheck before relying on this snapshot.':''}</small></details>`;
 }
 function inboxPanel(){
  return `<details data-inbox><summary>Review an incoming message</summary>
   <p>Paste the latest reply or load a UTF-8 plain text email. Classification uses English keywords. Only fields you save in Pipeline are shared.</p>
   <input type="file" accept=".eml,.txt,text/plain,message/rfc822" aria-label="Load plain text email">
   <form data-space-form="reply">${field('Latest message',area('message','',12000))}<button>Analyze reply</button></form>
   <p role="status" data-classification style="white-space:pre-wrap"></p>
   <button data-sp="apply-reply" hidden>Prepare pipeline changes</button></details>`;
 }
 function readMail(text){
  if(text.includes('\0')||text.includes('\uFFFD'))throw Error('Use UTF-8 plain text');
  const raw=text.replaceAll('\r\n','\n');
  if(!/^[a-z-]+:/i.test(raw))return raw;
  const cut=raw.indexOf('\n\n');
  if(cut<0)return raw;
  const header=raw.slice(0,cut).replace(/\n[ \t]+/g,' ');
  if(/^content-type:\s*(?![ \t]*text\/plain\b)/im.test(header)||/^content-disposition:\s*attachment/im.test(header))throw Error('Paste just the plain text reply instead of HTML or attachments.');
  const encoding=header.match(/^content-transfer-encoding:\s*(\S+)/im)?.[1]?.toLowerCase();
  const body=raw.slice(cut+2);
  if(encoding==='base64')return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(body),c=>c.charCodeAt(0)));
  if(encoding&&!['7bit','8bit'].includes(encoding))throw Error('Unsupported encoding. Paste the latest reply.');
  return body;
 }
 function classify(text){
  const body=text.split(/\n(?:>|On .+ wrote:|-----Original Message-----)/i)[0].trim();
  const stop=/\b(unsubscribe|opt[ -]?out|remove me|do not contact|stop (?:emailing|contacting)|no more emails|not interested|no thanks)\b/i.test(body);
  const price=/\b(price|cost|quote|pricing|estimate|how much)\b/i.test(body);
  const meeting=/\b(meet|call|schedule|available|appointment)\b/i.test(body);
  const dates=[...new Set(body.match(/\b20\d\d-\d\d-\d\d\b/g)||[])].filter(d=>Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d);
  const urgent=/\b(urgent|asap|today|deadline)\b/i.test(body);
  const kind=stop?'Possible opt-out':price?'Pricing question':meeting?'Scheduling request':'Review reply';
  const next=stop?'Suppress contact and review preferences':price?'Confirm scope before quoting':meeting?'Check calendar and confirm timezone':'Review the request before responding';
  const suggestion=stop?'':price?'Thanks for asking. Which page and change should the estimate cover?':meeting?'Thanks for getting in touch. Which time zone and meeting window work for you?':'Thanks for your message. Could you confirm the most important outcome for your team?';
  return {kind,next,suggestion,stop,dates,priority:stop||urgent?'High':'Normal'};
 }
 function analyzeReply(box,apply=false){
  const text=box.querySelector('textarea').value.trim(),out=box.querySelector('[data-classification]');
  const applyButton=box.querySelector('[data-sp="apply-reply"]');
  applyButton.hidden=true;
  if(!text){out.textContent='Enter a reply first.';return;}
  const c=classify(text);
  const form=box.closest('[data-lead]').querySelector('[data-revenue-op="update"]'),fields=form.elements;
  const blocked=c.stop||fields.eligibility.value==='Do not contact';
  out.textContent=[c.kind+' · '+c.priority+' priority',blocked?'Hold all contact. Review suppression.':c.next,
    c.dates.length?'Dates mentioned · '+c.dates.join(', ')+' · confirm manually':'',blocked?'':c.suggestion].filter(Boolean).join('\n');
  applyButton.hidden=false;
  if(!apply)return;
  if(!confirm('Replace the next action and update eligibility in the editor? Review the changes before saving.'))return;
  fields.next.value=blocked?'Hold all contact. Review suppression.':c.next;
  fields.eligibility.value=blocked?'Do not contact':'Needs review';
  if(!blocked&&!['Won','Lost','Negotiation'].includes(fields.stage.value))fields.stage.value='Replied';
  if(blocked)fields.due.value='';
  const note=date()+' · '+c.kind+' · '+c.priority+' priority';
  if(!fields.details.value.includes(note)&&fields.details.value.length+note.length<1500)fields.details.value=(fields.details.value+'\n'+note).trim();
  form.closest('details').open=true;fields.next.focus();
 }
 page.addEventListener('input',e=>{
  const box=e.target.closest('[data-inbox]');
  if(box){box.querySelector('[data-sp="apply-reply"]').hidden=true;box.querySelector('[data-classification]').textContent='';}
 });
 page.addEventListener('change',async e=>{
  if(!e.target.matches('[data-inbox] input[type=file]'))return;
  const file=e.target.files[0],box=e.target.closest('[data-inbox]');
  if(!file)return;
  try{
   if(file.size>48000)throw Error('Use a smaller plain text message.');
   const body=readMail(await file.text());
   if(body.length>12000)throw Error('Paste the latest reply only.');
   box.querySelector('textarea').value=body;
   analyzeReply(box);
  }catch{box.querySelector('[data-classification]').textContent='Cannot read this email. Paste the latest reply as plain text.';}
 });
 function radar(){
  const rev=detail.revenue;if(!rev)return '';
  const leads=rev.leads.filter(openLead);
  const items=[];
  for(const r of leads){
   if(r.eligibility==='Do not contact')continue;
   const check=lastCheck(r);
   if(jobFor(r)?.state==='failed')items.push([1,r.title+' · Background check failed',r.id]);
   else if(dueLead(r))items.push([0,r.due+' · '+r.title+' · '+r.next,r.id]);
   else if(check&&(!check.scanned||!check.notice))items.push([1,r.title+' · Verify source before relying on this draft',r.id]);
   else if(r.review?.expires<=Date.now())items.push([2,r.title+' · Copy review expired',r.id]);
   else if(r.mission&&r.mission.revision!==r.version)items.push([3,r.title+' · Checklist needs refresh',r.id]);
   else if(r.stage==='Replied'&&!r.due)items.push([4,r.title+' · Reply has no follow-up date',r.id]);
  }
  if(!items.length)return '';
  return `<section class="sp195-block"><h2>Opportunity radar · ${items.length}</h2>${items.sort((a,b)=>a[0]-b[0]||a[1].localeCompare(b[1])).slice(0,5).map(([,line,id])=>`<p><button data-sp="focus-lead" data-id="${esc(id)}">${esc(line)}</button></p>`).join('')}</section>`;
 }
 function campaignReport(){
  const ids=new Set(Array.from(page.querySelectorAll('[data-lead]:not([hidden])'),el=>el.dataset.lead));
  const rows=detail.revenue.leads.filter(r=>ids.has(r.id)&&openLead(r)&&r.draft?.trim()&&r.eligibility!=='Do not contact');
  const lines=[detail.space.name+' · Internal campaign review · '+date(),'Drafts only. Contact authorization must be verified separately.'];
  for(const r of rows){
   lines.push('',r.title+' · '+r.stage+' · @'+r.owner,r.offer+' '+r.price,r.url,r.checked+' · '+r.observation,
    'Contact · '+r.eligibility,'Saved copy · '+(needsReview(r)?'Needs review':r.review.decision),
    'Next · '+r.next,r.draft,r.url?'Follow-up idea · Review the proposed work for '+r.url:'Follow-up idea · Review the next action before contacting',
    'Record '+r.id+' · version '+r.version);
  }
  if(!rows.length){error(Error('No open, unsuppressed leads in this selection.'));return;}
  const a=document.createElement('a');a.download='campaign-review-'+date()+'.txt';
  a.href=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 const jobFor=r=>detail.revenue.jobs?.find(j=>j.lead===r.id);
 const runningJob=j=>['queued','checking','planning'].includes(j?.state);
 function runCard(r,form,send){
  const rev=detail.revenue;
  if(!rev.jobs||!rev.sources.some(s=>s.url===r.url))return '';
  const j=jobFor(r),running=runningJob(j);
  const trail=j?[...j.history,j].reverse().map(t=>`<p>${esc(t.state)} · @${esc(t.actor)} · ${t.ended?new Date(t.ended).toLocaleString():'In progress'}<br>${esc(t.run)}</p>`).join(''):'';
  const action=running?form('cancelRun','<input type="hidden" name="run" value="'+esc(j.run)+'">'+send('Cancel run'),r):
   j?.state==='completed'&&j.revision===r.version?'':form('enqueue','<input type="hidden" name="previous" value="'+esc(j?.run)+'">'+send(j?'Start new check':'Start background check'),r);
  return `<details data-run><summary>Research run · ${esc(j?.state||'Ready')}</summary>
    <p>One public page check and one offline Hermes checklist. Continues while the browser is closed. No messages or model calls. Allow a minute between runs.</p>
    ${j?`<progress max="2" value="${j.result?2:j.observation?.scanned?1:0}"></progress>
     <p>Lead v${j.revision} · ${esc(j.state)} · ${esc(j.error||'')}${j.revision!==r.version?' · Lead has changed':''}</p>
     ${j.observation?`<p>HTTP ${esc(j.observation.status||'unavailable')} · ${j.observation.ms} ms · ${j.observation.scanned?(j.observation.notice?'Construction phrase present':'No construction phrase detected'):'No scan'}</p>`:''}
     ${j.result?`<p>${j.result.completed}/4 milestones · Hermes todo · ${j.result.durationMs} ms</p><button data-sp="download-run" data-id="${esc(r.id)}">Download evidence report</button>`:''}
     ${running?'<button data-sp="refresh-run" data-id="'+esc(r.id)+'">Refresh progress</button><p>Cancellation stops further steps. An in-flight check may already have reached the site.</p>':''}
     <details><summary>Run receipts</summary>${trail}</details>`:''}
    ${writable()&&rev.missionEnabled?action:''}</details>`;
 }
 function showRun(id){
  const card=Array.from(page.querySelectorAll('[data-lead]')).find(el=>el.dataset.lead===id);
  if(!card)return;
  card.open=true;
  const panel=card.querySelector('[data-run]');
  if(panel){panel.open=true;panel.scrollIntoView({block:'nearest'});}
 }
 function downloadRun(id){
  const j=jobFor({id});
  if(!j?.result)return;
  const link=document.createElement('a');
  link.download='evidence-'+j.run+'.json';
  link.href=URL.createObjectURL(new Blob([JSON.stringify({workspace:detail.space.name,method:'HTTPS GET and Hermes todo',...j},null,2)],{type:'application/json'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
 }
function linkedPanel(r){
  if(!detail.revenue.linksEnabled)return '';
  const rows=detail.records.filter(row=>row.opportunityId===r.id);
  const task=rows.find(row=>row.kind==='task');
  const ledger=rows.filter(row=>row.kind==='finance');
  const sums=new Map();
  for(const entry of ledger){
   const sum=sums.get(entry.currency)||{income:0,expense:0};
   sum[entry.direction]+=entry.amountMinor;
   sums.set(entry.currency,sum);
  }
  const numbers=Array.from(sums,([c,v])=>`<p>Received ${money(v.income,c)} · paid out ${money(v.expense,c)} · net ${money(v.income-v.expense,c)}</p>`).join('');
  return `<details data-linked><summary>Delivery & receipts · ${ledger.length} entries</summary>
   <p>${task?'Task · '+esc(task.title)+' · '+esc(task.status):'No linked task'}</p>
   ${numbers||'<p>No payments recorded. A won opportunity alone does not count as income.</p>'}
   ${ledger.map(e=>`<p>${esc(e.date)} · ${esc(e.receipt)} · ${esc(e.direction)} · ${money(e.amountMinor,e.currency)}</p>`).join('')}
   ${writable()?'<button data-sp="payment" data-id="'+esc(r.id)+'">Prepare finance entry</button>':''}</details>`;
 }
 function missionCard(r,form,send){
  const m=r.mission;
  if(r.manual||!detail.revenue.missionEnabled&&!m)return '';
  return `<details class="sp186-card"><summary>Opportunity mission · ${m?m.completed+'/4 at last check':'Prepare checklist'}</summary>
   <p>Hermes checks four milestones. Role names describe responsibilities. No agents run in the background.</p>
   <p>Source requires a catalog check with a construction phrase in the past seven days. Qualification requires a qualified or later active stage.</p>
   ${m?`<progress max="4" value="${m.completed}"></progress>
    ${m.todos.map(t=>`<p>${t.status==='completed'?'✓':'○'} ${esc(t.content)}</p>`).join('')}
    <small>Snapshot · ${esc(m.engine)} · @${esc(m.actor)} · ${new Date(m.at).toLocaleString()} · ${m.durationMs} ms<br>Mission ${esc(m.id)}<br>Run ${esc(m.run)}</small>
    ${m.revision!==r.version?'<p>Lead changed. Refresh the checklist.</p>':''}`:''}
   ${writable()&&detail.revenue.missionEnabled?form('mission',send('Run Hermes checklist'),r):''}
   </details>`;
 }
 function connections(){
  return `<details class="sp186-card"><summary>Connections & communication</summary>
   <p>Mail delivery and inbox sync are unavailable here. Download recipient-free drafts for review. No sender, recipient or tracking is added.</p>
   ${session.assistantEnabled?'<button data-sp="catalog">Verify my Hermes catalogs</button><p role="status" data-catalog></p>':''}
   </details>`;
 }
 function draftFile(r){
  // Fixed headers and base64 ensure pasted text can never become envelope fields.
  const bytes=new TextEncoder().encode(r.draft.replace(/\r?\n/g,'\r\n'));
  const body=btoa(String.fromCharCode(...bytes)).match(/.{1,76}/g).join('\r\n');
  const message=['X-Unsent: 1',r.manual?'Subject: Opportunity follow-up':'Subject: Website improvement suggestion','MIME-Version: 1.0',
   'Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64','',body,''].join('\r\n');
  const a=document.createElement('a');a.download='review-'+r.id+'.eml';
  a.href=URL.createObjectURL(new Blob([message],{type:'message/rfc822'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 function crmDirectory30(kind,form,send,line){
  const rev=detail.revenue,items=kind==='company'?(rev.companies||[]):(rev.contacts||[]);
  const companies=rev.companies||[];
  const edit=r=>form(kind,`<div class="sp186-form-grid">
   ${field(kind==='company'?'Company name':'Full name',input('title',r?.title,'required maxlength="120"'))}
   ${field('Owner',choice('owner',detail.members.map(m=>[m.username,'@'+m.username]),r?.owner||session.user.username))}
   ${field('Status',choice('status',options(['active','archived']),r?.status||'active'))}
   ${kind==='company'?line('website','Website (HTTPS)',r?.website,500)+line('industry','Industry',r?.industry,120):
    field('Company',choice('companyId',[['','No company'],...companies.map(c=>[c.id,c.title+(c.status==='archived'?' (archived)':'')])],r?.companyId||''))+line('email','Email',r?.email,254)+line('phone','Phone',r?.phone,80)+line('position','Role / position',r?.position,120)}
   </div>${field('Notes',area('details',r?.details,1500))}${send(r?'Save changes':'Create '+kind)}`,r);
  return `<section class="sp186-card"><h2>${kind==='company'?'Companies':'Contacts'} · ${items.length}</h2><p>Shared within this workspace only. Archive preserves opportunity links. No contact permission or sending is implied.</p>
   ${writable()?`<details><summary>＋ New ${kind}</summary>${edit()}</details>`:''}</section>
   <div class="sp186-list sp31-directory">${items.map(r=>`<details class="sp186-card"><summary>${esc(r.title)} · ${esc(r.status)} · @${esc(r.owner)}</summary>
    <p>${esc(kind==='company'?[r.industry,r.website].filter(Boolean).join(' · '):[r.position,companies.find(c=>c.id===r.companyId)?.title,r.email,r.phone].filter(Boolean).join(' · '))}</p>
    <p class="sp186-pre">${esc(r.details)}</p>${writable()?edit(r):''}</details>`).join('')||'<p class="sp186-empty">No records yet.</p>'}</div>`;
 }
 function crmMeta30(r,field,line){
  const rev=detail.revenue;
  const choices=items=>[['','Not linked'],...(items||[]).map(x=>[x.id,x.title+(x.status==='archived'?' (archived)':'')])];
  return field('Company',choice('companyId',choices(rev.companies),r?.companyId||''))+
   field('Contact',choice('contactId',choices(rev.contacts),r?.contactId||''))+
   field('Estimated value',input('amount',r?.amountMinor==null?'':(r.amountMinor/100).toFixed(2),'inputmode="decimal" maxlength="12" placeholder="Unknown"'))+
   field('Currency',choice('currency',options(['USD','EUR','PLN','GBP']),r?.currency||rev.profile?.currency&&['USD','EUR','PLN','GBP'].includes(rev.profile.currency)&&rev.profile.currency||'USD'))+
   field('Probability %',input('probability',r?.probability??'','type="number" min="0" max="100" step="1" placeholder="Unknown"'))+
   field('Expected close',input('closing',r?.closing,'type="date"'))+line('source','Lead source',r?.source,120);
 }
 function crmBoard30(leads,stages,form,send){
  return `<section class="sp186-card sp31-pipeline"><div class="s32-board-head"><div><small>SALES / EXECUTION</small><h2>Opportunity board</h2></div><span>Drag to move · open to edit</span></div>
   <div class="crm30-board" aria-label="Opportunity stages">${stages.map(stage=>{const rows=leads.filter(r=>r.stage===stage);return `<section class="crm30-column" data-crm-stage="${esc(stage)}"><h3>${esc(stage)} <small>${rows.length}</small></h3>
    ${rows.map(r=>`<article class="crm30-card" data-crm-card="${esc(r.id)}" draggable="${writable()?'true':'false'}"><button type="button" data-sp="focus-lead" data-id="${esc(r.id)}">${esc(r.title)}</button><small>@${esc(r.owner)}${r.due?' · '+esc(r.due):''}</small><p>${r.amountMinor==null?'Value not set':money(r.amountMinor,r.currency)}</p>
    ${writable()?form('stage',field('Stage',choice('stage',options(stages),r.stage))+send('Move'),r):''}</article>`).join('')||'<p class="sp186-empty">No opportunities</p>'}</section>`;}).join('')}</div></section>`;
 }
 function crmMetrics30(leads){
  const totals=new Map();let unknown=0;
  for(const r of leads.filter(openLead)){
   if(!Number.isSafeInteger(r.amountMinor)||!['USD','EUR','PLN','GBP'].includes(r.currency)){unknown++;continue;}
   const total=totals.get(r.currency)||{value:0,weighted:0,unknown:0,known:0};total.value+=r.amountMinor;
   if(Number.isInteger(r.probability)){total.weighted+=r.amountMinor*r.probability/100;total.known++;}else total.unknown++;
   totals.set(r.currency,total);
  }
  return `<section class="sp186-card sp31-value"><h2>Open pipeline value</h2>${[...totals].map(([c,t])=>`<p>${money(t.value,c)} estimated · ${t.known?money(Math.round(t.weighted),c)+' weighted on known probabilities':'weighted value unknown'}${t.unknown?' · '+t.unknown+' missing probability':''}</p>`).join('')||'<p>No estimated values recorded.</p>'}<small>${unknown} open opportunities without a value. Estimates only; actual receipts stay in Finance.</small></section>`;
 }
 function revenuePanel(){
  const rev=detail.revenue;
  if(!rev)return '<p>Revenue tools unavailable on this server.</p>';
  const {profile,leads,sources,stages,profileFields}=rev;
  const form=(action,body,r)=>`<form data-space-form="revenue" data-revenue-op="${action}" data-id="${esc(r?.id)}" data-version="${r?.version||0}">${body}</form>`;
  const send=title=>`<button type="submit" class="primary">${title}</button>`;
  const line=(n,t,v='',max=250)=>field(t,input(n,v,'maxlength="'+max+'"'));
  const due=leads.filter(r=>r.due&&r.due<=date()&&!['Lost','Won'].includes(r.stage)).sort((a,b)=>a.due.localeCompare(b.due));
  const pending=leads.filter(needsReview).length;
  const overview=`<section class="sp186-card"><div class="sp186-row"><h2>Revenue · ${esc(detail.space.name)}</h2><span class="sp186-grow"></span>${leads.length?'<button data-sp="export-leads">Export all CSV</button>':''}</div>
   <p>${leads.length} opportunities · ${due.length} follow-ups due · ${pending} drafts awaiting review</p>
   ${due.map(r=>`<p>${esc(r.due)} · ${esc(r.title)} · @${esc(r.owner)} — ${esc(r.next)}</p>`).join('')}
   <p>Drafts only. Contact eligibility is unchecked until reviewed separately. Sending is disabled.</p></section>`;
  const company=`<details class="sp186-card"><summary>Company profile · ${esc(profile?.offer||'Set your offer')}</summary>
   ${manager()?form('profile','<div class="sp186-form-grid">'+profileFields.map(k=>line(k,revLabels[k]||label(k),profile?.[k],300)).join('')+'</div><p>Changes apply to new drafts only.</p>'+send('Save profile'),profile):
    profileFields.map(k=>profile?.[k]?`<p>${revLabels[k]||label(k)} · ${esc(profile[k])}</p>`:'').join('')||'<p>No profile yet</p>'}</details>`;
  const tools=writable()?`<details class="sp186-card"><summary>Cash Sprint · US landscaping</summary>
   <p>Import dated observations and prepare one draft per new domain. Recheck each source before use. No live search.</p>
   ${sources.filter(r=>!r.segment).map(r=>`<p><strong>${esc(r.title)}</strong> · ${esc(r.checked)}<br>${esc(r.url)}<br>${esc(r.observation)}</p>`).join('')}
   ${form('sprint',send('Import & draft'))}</details>
   ${sources.filter(r=>r.segment).map(r=>`<details class="sp186-card"><summary>Cash Sprint · ${esc(r.segment)}</summary>
    <p>${esc(r.title)} · ${esc(r.checked)}<br>${esc(r.url)}<br>${esc(r.observation)}</p>
    ${form('catalog',input('url',r.url,'type="hidden"')+send('Import & draft'))}</details>`).join('')}
   <details class="sp186-card"><summary>Add opportunity from a source</summary>
   ${form('capture',field('Company',input('title','','required maxlength="120"'))+field('Source page',input('url','','type="url" required maxlength="500" placeholder="https://…"'))+field('Observation in a complete sentence',area('observation','',700))+field('Proposed fix starting with a verb',area('suggestion','',300))+send('Save evidence & draft'))}</details>`:'';
  const manual=writable()?`<details class="sp186-card"><summary>＋ New opportunity</summary>${form('manual',`<div class="sp186-form-grid">
   ${field('Opportunity name',input('title','','required maxlength="120"'))}${line('offer','Offer / service')}${line('url','Source page (optional HTTPS)','',500)}
   ${field('Stage',choice('stage',options(stages),stages[0]))}${field('Owner',choice('owner',detail.members.map(m=>[m.username,'@'+m.username]),session.user.username))}
   ${line('contact','Contact details (optional)')}${line('next','Next action')}${field('Follow up',input('due','','type="date"'))}
   ${crmMeta30(null,field,line)}</div>${field('Notes',area('details','',1500))}${send('Create opportunity')}`)}</details>`:'';
  const cards=leads.map(r=>{
   const review=r.review?(r.review.expires<Date.now()?'Expired':r.review.decision)+' by @'+r.review.actor:r.draft?.trim()?'Pending':'No draft';
   const edit=writable()?form('update',`<div class="sp186-form-grid">
    ${r.manual?field('Opportunity name',input('title',r.title,'required maxlength="120"'))+line('offer','Offer / service',r.offer)+line('url','Source page (optional HTTPS)',r.url,500):''}
    ${crmMeta30(r,field,line)}
    ${field('Stage',choice('stage',options(stages),r.stage))}
    ${field('Owner',choice('owner',detail.members.map(m=>[m.username,'@'+m.username]),r.owner))}
    ${line('contact','Contact',r.contact)}${field('Contact eligibility',choice('eligibility',options(['Unchecked','Needs review','Do not contact']),r.eligibility))}
    ${line('next','Next action',r.next)}${field('Follow up',input('due',r.due,'type="date"'))}</div>
    ${field('Notes & communication history',area('details',r.details,1500))}
    ${field('Email draft',area('draft',r.draft,2500))}${send('Save changes & reset review')}`,r):`<p>${esc(r.contact)} · ${esc(r.next)} · ${esc(r.due)} · ${esc(r.details)}</p>`;
   const decision=manager()&&needsReview(r)?form('review',`<input type="hidden" name="digest" value="${esc(r.digest)}">${field('Internal review of saved draft only',choice('decision',[['Rejected','Reject'],['Accepted','Accept copy']],''))}${send('Record decision')}`,r):'';
   return `<details class="sp186-card" data-lead="${esc(r.id)}"><summary>${esc(r.title)} · ${esc(r.stage)} · @${esc(r.owner)} · ${esc(review)}</summary>
    <p>${esc(r.offer)} · ${esc(r.price)} · ${esc(r.eligibility)}${r.amountMinor==null?'':' · Estimated '+money(r.amountMinor,r.currency)}</p>
    <p>${esc((rev.companies||[]).find(c=>c.id===r.companyId)?.title)} · ${esc((rev.contacts||[]).find(c=>c.id===r.contactId)?.title)}</p>
    <p>${esc(r.url)}<br>${esc(r.checked)} · ${esc(r.method)} · ${esc(r.confidence)}</p>
    <p>${esc(r.observation)}</p><p>Proposed work · ${esc(r.suggestion)}</p>
    ${(r.checks||[]).map(c=>`<p>HTTPS GET · ${new Date(c.at).toLocaleString()} · ${c.ms} ms · ${esc(c.error||'HTTP '+c.status)}${c.scanned?'<br>HTML contains “under construction” · '+(c.notice?'Yes':'No')+' · Viewport tag detected · '+(c.viewport?'Yes':'No')+'<br>SHA-256 · '+esc(c.sha256):''}<br>Run · ${esc(c.run)}</p>`).join('')}
    ${writable()&&sources.some(s=>s.url===r.url)?form('check',send('Recheck source & reset review'),r):''}
    <h3>Saved draft</h3><p style="white-space:pre-wrap">${esc(r.draft)}</p>${decision}
    ${r.draft?.trim()&&r.eligibility!=='Do not contact'?'<button data-sp="eml" data-id="'+esc(r.id)+'">Download unsent draft</button>':''}
    ${linkedPanel(r)}${sourceReport(r)}${runCard(r,form,send)}${missionCard(r,form,send)}${writable()?inboxPanel():''}
    ${writable()?'<button data-sp="handoff" data-id="'+esc(r.id)+'">Prepare or open shared task</button>':''}
    <details><summary>Pipeline & edits</summary>${edit}</details>
    <details><summary>Run history · last 30</summary>${r.history.map(h=>`<p>${new Date(h.at).toLocaleString()} · @${esc(h.actor)} · ${esc(h.action)} ${esc(h.decision)} · v${h.version}<br>${esc(h.run)}</p>`).join('')}</details></details>`;
  }).join('');
  const navigation='<div class="biz262-nav" aria-label="Revenue modules">'+Object.entries(revenueViews262).map(([k,n])=>'<button data-sp="revenue-view" data-view="'+k+'" '+(k===revenueView262?'aria-current="page"':'')+'>'+n+'</button>').join('')+'</div>';
  if(['companies','contacts'].includes(revenueView262))return '<div class="rev20 biz262-revenue">'+navigation+crmDirectory30(revenueView262==='companies'?'company':'contact',form,send,line)+'</div>';
  const metrics='<div class="biz262-metrics">'+[['Opportunities',leads.length],['Follow-ups due',due.length],['Awaiting review',pending]].map(([n,v])=>'<div><small>'+n+'</small><strong>'+v+'</strong></div>').join('')+'</div>';
  const sections='<div class="biz262-section" '+(revenueView262==='profile'?'':'hidden')+'>'+company+commandPanel()+'</div><div class="biz262-section" '+(['research','pipeline'].includes(revenueView262)?'':'hidden')+'>'+tools+'</div><div class="biz262-section" '+(revenueView262==='connections'?'':'hidden')+'>'+connections()+'</div>';
  return '<div class="rev20 biz262-revenue">'+navigation+(revenueView262==='pipeline'?'<div class="s32-pipeline-top">'+metrics+crmMetrics30(leads)+'</div><div class="s32-pipeline-actions">'+manual+'</div>'+crmBoard30(leads,stages,form,send):metrics)+overview+sections+'<div class="biz262-leads"><h2>'+esc(revenueViews262[revenueView262])+'</h2>'+(leads.length?filters()+cards:'<p class="sp186-empty">No opportunities yet. Use New opportunity or open Research & Missions.</p>')+'</div></div>';
 }
 function exportLeads(){
  const keys=['title','url','checked','method','confidence','observation','suggestion','stage','owner','contact','eligibility','offer','price','next','due','draft','companyId','contactId','currency','amountMinor','probability','closing','source'];
  const quote=v=>'"'+String(v??'').replace(/^[\s\u0000-\u001f]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
  const csv=[keys,...detail.revenue.leads.map(r=>keys.map(k=>r[k]))].map(row=>row.map(quote).join(',')).join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='opportunities.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }
 function overview195(){const rows=detail.records, tasks=rows.filter(r=>r.kind==='task'&&r.status!=='done'),projects=rows.filter(r=>r.kind==='project'&&r.status==='active'),docs=rows.filter(r=>r.kind==='document'&&!r.details?.startsWith('JARVIS_MINDMAP_V1\n')),today=date(),overdue=tasks.filter(r=>r.due&&r.due<today),ordered=[...tasks].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));const metrics=[['Open tasks',tasks.length,'task','tasks'],['Active projects',projects.length,'project','layers'],['Overdue',overdue.length,'task','tasks'],['Members',detail.members.length,'members','leads']];return `<div class="sp195-overview"><div class="sp195-kicker">BUSINESS / COMMAND</div>${session.bridge27?'<form data-space-form="brief"><input name="question" aria-label="Ask this company" placeholder="Start setup · Resume setup · AI team · Ask LEO" required maxlength="600"><button>Ask JARVIS</button></form><div data-answer role="status" style="white-space:pre-wrap"></div>':''}${radar()}<div class="sp195-metrics">${metrics.map(([n,v,k,i])=>`<button data-sp="tab" data-tab="${k}"><span>${hqIcon(i)}</span><small>${n}</small><strong>${v}</strong></button>`).join('')}</div><div class="sp195-block"><div class="sp186-row"><h2>Next actions</h2>${detail.revenue?'<button data-sp="tab" data-tab="revenue">Revenue · '+detail.revenue.leads.length+'</button>':''}<span class="sp186-grow"></span><button data-sp="tab" data-tab="task">All tasks ↗</button></div>${ordered.slice(0,5).map(t=>`<div class="sp195-task"><div><strong>${esc(t.title)}</strong><small>${esc([t.due?'Due '+t.due:'No due date',t.assignee?'@'+t.assignee:'Unassigned'].join(' · '))}</small></div>${t.due&&t.due<today?'<span class="sp195-overdue">Overdue</span>':''}</div>`).join('')||'<p class="sp186-empty">No open tasks. Start by adding a task.</p>'}</div><div class="sp195-block"><h2>Workspace modules</h2><div class="sp195-links">${[['project','Projects',projects.length+' active','layers'],['task','Tasks',tasks.length+' open','tasks'],['document','Documents',docs.length+' records','building'],['finance','Finance','Ledger','building'],['members','Team',detail.members.length+' members','leads']].map(([k,n,m,i])=>`<button data-sp="tab" data-tab="${k}"><span>${hqIcon(i)}</span><div><strong>${n}</strong><small>${m}</small></div>↗</button>`).join('')}<button data-sp="maps"><span>${hqIcon('layers')}</span><div><strong>Mindmaps</strong><small>Workspace knowledge</small></div>↗</button></div></div></div>`;}

 function legacy41(){
  const groups=[['Projects',detail.records.filter(r=>r.kind==='project')],['Finance',detail.records.filter(r=>r.kind==='finance')],['Revenue',Object.entries(detail.revenue||{}).flatMap(([k,v])=>Array.isArray(v)?v.map(x=>({section:k,...x})):v&&typeof v==='object'?[{section:k,...v}]:[])]];
  return '<details><summary>Legacy records</summary>'+groups.map(([label,rows])=>'<h3>'+label+' · '+rows.length+'</h3>'+rows.map(r=>'<details><summary>'+esc(r.title||r.name||r.section||label)+'</summary><dl>'+Object.entries(r).filter(([k,v])=>v!=null&&v!=='').map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(typeof v==='object'?JSON.stringify(v):String(v))+'</dd>').join('')+'</dl></details>').join('')).join('')+'</details>';
 }
 function settings41(){
  const s=detail.space;
  return '<section class="sp186-card"><h2>Workspace settings</h2>'+esc(JarvisWorkspaceRegistry6.label(s.type))+
   (s.role==='owner'?'<form data-space-form="type"><p>Existing records and members stay in this workspace</p>'+typePicker.replace('value="'+s.type+'"','selected value="'+s.type+'"')+'<button>Confirm type</button></form>':'')+
   (ugc41()?legacy41():'<button data-sp="archive41">UGC archive</button>')+'</section>';
 }
 function mount41(){
  const root=page.querySelector('#ugc41-module');if(!root)return;
  if(!writable())root.dataset.readonly='true';const epoch=epoch41,id=current;
  JarvisUGC41.mount(root,{space:detail.space,members:detail.members,tasks:detail.records.filter(r=>r.kind==='task'),api,epoch,tab,isCurrent:()=>epoch===epoch41&&current===id&&session===window.JarvisSession&&!page.hidden,onOpen:module,onTask:openTask,onRefresh:()=>load(id),teamPanel:window.JarvisTeam29?.panel});
 }
 function openTask(id){if(busy)return;
  if(id&&!detail?.records.some(r=>r.kind==='task'&&r.id===id)){
   const space=current;return run(async()=>{const fresh=await api('/api/spaces/'+space);if(current!==space||!desktop)return;
    detail=fresh;publish41();tab='task';edit=detail.records.find(r=>r.kind==='task'&&r.id===id);if(!edit)throw Error('Task unavailable');render()});
  }
  module('task');edit=id?detail.records.find(r=>r.kind==='task'&&r.id===id):{kind:'task'};render()
 }
 function spatialNav31(){
  const groups=ugc41()?[['WORKSPACE',[['overview','Overview','mark']]],...Object.entries(JarvisWorkspaceRegistry6.groups('ugc_travel')).map(([name,items])=>[name,items.map(([k,v])=>[k,v,'layers'])])]:[['COMMAND',[['overview','Overview','mark'],['project','Projects','layers'],['task','Tasks','tasks'],['document','Documents','building']]],['REVENUE',Object.entries(revenueViews262).map(([k,v])=>[k,v,k==='companies'?'building':k==='contacts'?'leads':k==='research'?'layers':k==='profile'?'settings':k==='pipeline'?'mark':'leads'])],['OPERATIONS',[['finance','Finance','layers'],['members','Members','leads']]]];
  return '<nav class="sp31-nav" aria-label="Workspace modules">'+groups.map(([group,items])=>'<div class="sp31-nav-group"><small>'+group+'</small>'+items.map(([k,v,i])=>{const revenue=group==='REVENUE',active=revenue?tab==='revenue'&&revenueView262===k:tab===k;return '<button type="button" '+(revenue?'data-sp="revenue-view" data-view="'+k+'"':'data-sp="tab" data-tab="'+k+'"')+(active?' aria-current="page"':'')+'><span class="sp31-nav-icon">'+hqIcon(i)+'</span><span>'+esc(v)+'</span></button>';}).join('')+'</div>').join('')+'<button data-sp="maps"><span class="sp31-nav-icon">'+hqIcon('layers')+'</span><span>Mindmaps</span></button></nav>';
 }
 function spatialHeader31(){
  const name=tab==='revenue'?revenueViews262[revenueView262]:kinds[tab];
  const descriptions={overview:'Your operational picture and next actions.',project:'Organize delivery and track progress.',task:'Priorities, ownership and execution.',document:'Shared knowledge and source documents.',finance:'Recorded receipts and expenses by currency.',members:'Workspace access and responsibilities.',pipeline:'Track opportunities from discovery to close.',companies:'Build your account directory.',contacts:'Manage relationships and contact records.',research:'Review sources and mission evidence.',campaigns:'Prepare and review outbound copy.',profile:'Configure your offer and company context.',connections:'Review connection status and replies.'};
  const key=tab==='revenue'?revenueView262:tab;
  return '<div class="sp31-heading"><div><div class="sp31-eyebrow">JARVIS / '+esc(detail.space.name)+' / '+(tab==='revenue'?'REVENUE':'OPERATIONS')+'</div><h1>'+esc(name)+'</h1><p>'+esc(descriptions[key]||'Shared workspace')+'</p></div><div class="s32-module-mark" aria-hidden="true">'+hqIcon('mark')+'</div></div>';
 }
 function render(){stop41();updateKinds();page.dataset.module31=tab==='revenue'?revenueView262:tab;page.classList.toggle('rc6-picker',choosing);if(choosing){const companies=privateCompanies();page.innerHTML=`<div class="sp186-head hq194-nav"><button data-sp="close" aria-label="Return to desktop">${hqIcon('back')}</button><strong>JARVIS <span>/</span> BUSINESS COMMAND</strong><span class="sp186-grow"></span><button data-sp="refresh">${hqIcon('refresh')} Refresh</button></div><div class="rc6-picker-body rc193-hq hq194"><div class="hq194-hero"><span class="hq194-emblem">${hqIcon('mark')}</span><h1>Business Headquarters</h1><p>Your business and workspace command center. Manage companies, track priorities and collaborate with your team.</p><i aria-hidden="true"></i></div><div data-space-status role="status" aria-live="polite"></div><div class="rc193-metrics hq194-metrics" aria-label="Private portfolio summary">${hqMetric('Private companies',companies.length,'building')}${hqMetric('Open private tasks',companies.reduce((n,c)=>n+c.tasks,0),'tasks')}${hqMetric('Active private leads',companies.reduce((n,c)=>n+c.leads,0),'leads')}</div><div class="hq194-panel"><div class="hq194-panel-head"><span class="hq194-icon">${hqIcon('building')}</span><div class="hq194-panel-copy"><h2>Private companies</h2><p>Your private companies are only visible to you.</p></div><button data-sp="manage-private">${hqIcon('settings')} Manage companies</button></div>${companies.length?`<div class="hq194-grid">${companies.map(c=>hqCompany(c.name,'Private · '+c.tasks+' open tasks · '+c.leads+' active leads','data-sp="select-private" data-key="'+esc(c.key)+'"',c.selected,'building')).join('')}</div><button data-sp="manage-private" class="hq194-add">${hqIcon('plus')} Add private company</button>`:`<div class="hq194-empty"><div class="hq194-art" aria-hidden="true"><i></i><i></i><span>${hqIcon('building')}</span></div><div><h3>No private companies yet</h3><p>Create a private company to organize tasks, leads and projects in a dedicated space.</p><button class="hq194-cta" data-sp="manage-private">${hqIcon('plus')} Add private company</button></div></div>`}</div><div class="hq194-panel"><div class="hq194-panel-head"><span class="hq194-icon">${hqIcon('leads')}</span><div class="hq194-panel-copy"><h2>Shared workspaces</h2><p>Collaborate with your team across shared workspaces.</p></div><span class="hq194-count">${list.length} AVAILABLE</span></div><div class="hq194-grid">${list.map(s=>hqCompany(s.name,'Shared workspace · '+label(s.role),'data-sp="select" data-id="'+esc(s.id)+'"',current===s.id,'layers')).join('')||'<p class="hq194-muted">No shared workspaces available.</p>'}</div><form class="hq194-create" data-space-form="create">${typePicker}<span class="hq194-icon">${hqIcon('layers')}</span><div class="hq194-panel-copy"><h3>Create shared workspace</h3><p>A dedicated space for your team.</p></div><label class="hq194-input"><span class="hq194-sr">Workspace name</span>${input('name','','required maxlength="80" placeholder="Workspace name"')}</label><button class="primary hq194-cta" type="submit">${hqIcon('plus')} Create workspace</button></form></div></div>`;return;}page.innerHTML=`<div class="sp186-head sp31-top"><button data-sp="close" aria-label="Return to desktop">← Command desktop</button><strong>JARVIS <span class="sp31-separator">/</span> SPATIAL WORKSPACE</strong><span class="sp186-grow"></span>${detail?'<button data-sp="enter">Open business desktop</button><button data-sp="maps">Mindmaps</button>':''}<button data-sp="refresh">Refresh</button></div><div class="sp186-layout"><aside class="sp186-side"><small>WORKSPACE</small>${list.map(s=>`<button class="sp186-space ${current===s.id?'on':''}" data-sp="select" data-id="${s.id}"><span>${esc(s.name)}</span><small>${label(s.role)}</small></button>`).join('')||'<p>No business spaces yet.</p>'}<form data-space-form="create">${typePicker}${field('New workspace',input('name','','required maxlength="80" placeholder="Business name"'))}<button class="primary" type="submit">Create private space</button></form><button data-sp="private">Private business desktop ↗</button>${detail?spatialNav31():''}</aside><main class="sp186-main"><div data-space-status role="status" aria-live="polite"></div>${detail?`<div class="sp31-context"><span>${esc(detail.space.name)}</span><small>${label(detail.space.role)} · ${detail.members.length===1?'Private':'Shared'}</small></div>${spatialHeader31()}<nav class="sp186-tabs sp31-mobile-tabs" aria-label="Workspace tabs">${Object.entries(kinds).map(([k,v])=>`<button data-sp="tab" data-tab="${k}" ${k===tab?'aria-current="page"':''}>${v}</button>`).join('')}</nav>${ugc41()&&(tab==='overview'||tab.startsWith('ugc_'))?(tab==='overview'?'<section class="sp186-card"><form data-space-form="brief"><label>JARVIS · workspace command<input name="question" required maxlength="600" placeholder="Dodaj zadanie moodboard jutro / Add task moodboard tomorrow"></label><button>Execute / Ask</button></form><p data-answer role="status" style="white-space:pre-wrap"></p></section>':'')+'<div id="ugc41-module" class="ugc41"></div>':tab==='revenue'?revenuePanel():tab==='members'?settings41()+memberPanel():tab==='overview'?`${overview195()}`:records()}`:'<h1>Business spaces</h1><p>Select a workspace or create a new one. Existing private businesses remain in the private business desktop.</p>'}</main></div>`;mount41();}
 async function load(id=current,{select=false,auto=false}={}){const t=++seq;const spaces=await api('/api/spaces');if(t!==seq||page.hidden)return;list=spaces;const present=spaces.some(s=>s.id===id);if(!choosing&&!present){desktop=false;window.JarvisBusinessDesktop5?.leave();choosing=true;page.classList.remove('rc5-space-panel');document.body.classList.add('sp186-open');current=null;detail=null;edit=null;render();throw Error('Workspace no longer available. Choose another space.');}if(choosing){render();if(!select&&!(auto&&spaces.length===1))return;id=select?id:spaces[0].id;if(!spaces.some(s=>s.id===id))throw Error('Workspace no longer available.');}current=id;const result=await api('/api/spaces/'+current);if(t!==seq||page.hidden)return;detail=result;if(!choosing)publish41();if(!choosing&&desktop)window.JarvisBusinessDesktop5?.enter(detail.space);render();}
 async function run(fn){if(busy)return;busy=true;page.setAttribute('aria-busy','true');try{await fn();}catch(e){if(e.status===401||e.message.startsWith('Account changed')){list=[];detail=null;current=null;edit=null;choosing=true;desktop=false;window.JarvisBusinessDesktop5?.leave();page.classList.remove('rc5-space-panel');document.body.classList.add('sp186-open');render();}else if(e.status===403){detail=null;edit=null;choosing=true;desktop=false;window.JarvisBusinessDesktop5?.leave();page.classList.remove('rc5-space-panel');document.body.classList.add('sp186-open');try{await load();}catch{render();}}error(e);}finally{busy=false;page.removeAttribute('aria-busy');}}
 function publish41(){window.JarvisBusinessDesktop5.publishBackground(detail)}
 async function completeTask(t){
  const id=current,ticket=seq;
  if(!desktop||choosing||!writable()||!detail.records.includes(t))throw Error('Task unavailable');
  let error;
  try{await api('/api/spaces/record',{id,kind:'task',recordId:t.id,version:t.version,data:{...t,status:'done'}})}
  catch(e){if(e.status!==409)throw e;error=e}
  const result=await api('/api/spaces/'+id);
  if(current===id&&desktop&&!choosing&&ticket===seq&&session===window.JarvisSession){detail=result;publish41()}
  if(error)throw error;
 }
 function enterSelected(){if(!detail)return;stop41();publish41();reset28();window.JarvisBusinessDesktop5.enter(detail.space);desktop=true;choosing=false;page.classList.remove('rc6-picker');page.classList.add('rc5-space-panel');page.hidden=true;document.body.classList.remove('sp186-open');}
 function open(){if(desktop){choose();return;}if(busy||!page.hidden)return;focusFrom=document.activeElement;document.getElementById('overlay').hidden=true;page.hidden=false;document.body.classList.add('sp186-open');current=null;detail=null;list=[];edit=null;choosing=true;tab='overview';render();page.querySelector('[data-sp=close]').focus();run(()=>load(current));}
 function close(){if(busy)return;stop41();if(desktop){page.hidden=true;document.body.classList.remove('sp186-open');return;}seq++;page.hidden=true;page.replaceChildren();list=[];detail=null;current=null;edit=null;document.body.classList.remove('sp186-open');focusFrom?.focus();}
 page.addEventListener('click',e=>{const b=e.target.closest('button[data-sp]');if(!b)return;const a=b.dataset.sp;if(a==='close'){close();return;}if(busy)return;
  if(a==='enter'){if(detail){enterSelected();}return;}if(a==='maps'){const space=current;close();window.JarvisMindmaps4?.open(space);return;}
  if(a==='private'){exit();window.JarvisPrivateBusiness?.();return;}
  if(a==='select-private'){const key=b.dataset.key;if(!privateCompanies().some(c=>c.key===key)){render();error(Error('Company no longer available.'));return;}exit();window.JarvisCompanyNavigation?.open(key);return;}
  if(a==='manage-private'){exit();window.JarvisCompanyNavigation?.manage();return;}
  if(a==='refresh'||a==='select'){edit=null;run(async()=>{await load(a==='select'?Number(b.dataset.id):current,{select:a==='select'});if(a==='select'&&detail){enterSelected();}});return;}
  if(a==='focus-lead'){
   tab='revenue';revenueView262='pipeline';edit=null;render();
   const card=Array.from(page.querySelectorAll('[data-lead]')).find(el=>el.dataset.lead===b.dataset.id);
   if(card){card.open=true;card.scrollIntoView({block:'nearest'});}
   return;
  }
  if(a==='refresh-run'){run(async()=>{await load();showRun(b.dataset.id);});return;}
  if(a==='download-run'){downloadRun(b.dataset.id);return;}
  if(a==='payment'&&writable()){
   const lead=detail.revenue.leads.find(r=>r.id===b.dataset.id);
   if(!lead||!detail.revenue.linksEnabled)return;
   tab='finance';edit={kind:tab,opportunityId:lead.id,title:lead.title,direction:'income',date:date(),currency:['PLN','EUR','USD','GBP'].includes(detail.revenue.profile?.currency)?detail.revenue.profile.currency:'USD'};
   render();page.querySelector('[data-space-form="record"] [name="amount"]')?.focus();return;
  }
  if(a==='campaign'){campaignReport();return;}
  if(a==='apply-reply'){analyzeReply(b.closest('[data-inbox]'),true);return;}
  if(a==='catalog'&&session.assistantEnabled){
   const target=page.querySelector('[data-catalog]');
   target.textContent='Checking…';
   run(async()=>{
    const result=await api('/api/owner/catalog',{});
    target.textContent=new Date(result.checked).toLocaleString()+' · '+result.items.map(i=>i.name+' · '+i.state+(i.count!=null?' ('+i.count+')':'')).join(' · ');
   });return;
  }
  if(a==='eml'){
   const lead=detail.revenue.leads.find(r=>r.id===b.dataset.id);
   if(lead?.draft?.trim()&&lead.eligibility!=='Do not contact')draftFile(lead);
   return;
  }
  if(a==='brief'&&Object.hasOwn(topics,b.dataset.topic)){page.querySelector('[data-answer]').textContent=briefing(b.dataset.topic);return;}
  if(a==='report'){
   const link=document.createElement('a');link.download='company-review-'+date()+'.txt';
   link.href=URL.createObjectURL(new Blob([briefing()],{type:'text/plain;charset=utf-8'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return;
  }
  if(a==='handoff'){handoff(b.dataset.id);return;}
  if(a==='export-leads'&&detail?.revenue){exportLeads();return;}
  if(a==='revenue-view'){if(Object.hasOwn(revenueViews262,b.dataset.view)){tab='revenue';edit=null;revenueView262=b.dataset.view;render();}return;}
  if(a==='linked41'){
   const link=detail.taskLinks.find(l=>l.taskId===b.dataset.id);if(!link)return;
   stop41();page.querySelector('main').innerHTML='<button data-sp="tab" data-tab="task">Back to tasks</button><div class="ugc41" id="ugc41-module"></div>';mount41();JarvisUGC41.openRecord(link.kind,link.recordId);return
  }
  if(a==='archive41'){stop41();page.querySelector('main').innerHTML='<button data-sp="tab" data-tab="members">Back</button><div class="ugc41" id="ugc41-module"></div>';mount41();return}
  if(a==='tab'){if(b.dataset.tab==='maps'){module('maps');return}if(!Object.hasOwn(kinds,b.dataset.tab))return;tab=b.dataset.tab;edit=null;if(tab==='revenue')revenueView262='pipeline';render();return;}
  if(a==='cancel'){edit=null;render();return;}
  if(a==='new'){edit={kind:tab};render();return;}
  if(a==='edit'){edit={...detail.records.find(r=>r.id===b.dataset.id)};render();return;}
  if(a==='task-status30'&&writable()){const r=detail.records.find(r=>r.kind==='task'&&r.id===b.dataset.id);if(r)run(async()=>{await api('/api/spaces/record',{id:current,kind:'task',recordId:r.id,version:r.version,data:{...r,status:r.status==='done'?'todo':'done'}});edit=null;await load();const status=page.querySelector('[data-space-status]');if(status)status.textContent='Task saved';});return;}
  if(a==='delete'){const r=detail.records.find(r=>r.id===b.dataset.id);if(r&&confirm('Delete '+r.title+'?'))run(async()=>{await api('/api/spaces/record/delete',{id:current,recordId:r.id,version:r.version});edit=null;await load();});}
  if(a==='remove'&&confirm('Remove access for @'+b.dataset.user+'?'))run(async()=>{await api('/api/spaces/member/remove',{id:current,username:b.dataset.user});await load();});
 });
 page.addEventListener('input',e=>{
  const f=e.target.closest('[data-task-filter30]');if(!f)return;
  const q=f.querySelector('[name=search]').value.trim().toLowerCase(),status=f.querySelector('[name=filter]').value;
  for(const el of page.querySelectorAll('[data-task-row30]')){
   const r=detail.records.find(r=>r.id===el.dataset.taskRow30);
   el.hidden=!r||!(status==='all'||r.status===status)||![r.title,r.details,r.assignee].join(' ').toLowerCase().includes(q);
  }
 });
 page.addEventListener('dragstart',e=>{
  const card=e.target.closest('[data-crm-card]');if(!card||busy||!writable())return;
  const r=detail.revenue.leads.find(r=>r.id===card.dataset.crmCard);if(!r)return;
  e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('application/x-jarvis-crm30',JSON.stringify({space:current,id:r.id,version:r.version}));
 });
 page.addEventListener('dragover',e=>{
  if(!busy&&e.target.closest('[data-crm-stage]')&&e.dataTransfer.types.includes('application/x-jarvis-crm30')){e.preventDefault();e.dataTransfer.dropEffect='move';}
 });
 page.addEventListener('drop',e=>{
  const column=e.target.closest('[data-crm-stage]');if(!column||busy||!writable())return;
  const raw=e.dataTransfer.getData('application/x-jarvis-crm30');if(!raw)return;e.preventDefault();
  let d;try{d=JSON.parse(raw);}catch{return;}
  if(d?.space!==current)return;
  const r=detail.revenue.leads.find(r=>r.id===d.id&&r.version===d.version);if(!r||r.stage===column.dataset.crmStage)return;
  run(async()=>{await api('/api/spaces/revenue',{id:current,action:'stage',recordId:r.id,version:r.version,stage:column.dataset.crmStage});await load();const status=page.querySelector('[data-space-status]');if(status)status.textContent='Opportunity moved · no message sent';});
 });
 page.addEventListener('submit',e=>{const f=e.target.closest('form[data-space-form]');if(!f)return;e.preventDefault();e.stopPropagation();if(busy)return;const p=Object.fromEntries(new FormData(f)),action=f.dataset.spaceForm;
  run(async()=>{if(action==='type'){
    const s=detail.space;if(!confirm('Change workspace type?'))return;
    await api('/api/spaces/type',{id:s.id,type:p.type,typeVersion:s.typeVersion});
    await load(s.id);enterSelected();return;
   }if(action==='create'){const r=await api('/api/spaces',{name:p.name,type:p.type});tab='overview';await load(r.id,{select:true});enterSelected();return;}
   if(action==='reply'){analyzeReply(f.closest('[data-inbox]'));return;}
   if(action==='brief'){if(session.bridge27)return ask27(p.question);page.querySelector('[data-answer]').textContent=answer(p.question);return;}
   if(action==='revenue'){
    if(!detail?.revenue||detail.space.id!==current)throw Error('Refresh this workspace');
    const result=await api('/api/spaces/revenue',{...p,id:current,action:f.dataset.revenueOp,recordId:f.dataset.id,version:Number(f.dataset.version)});
    await load();
    const status=page.querySelector('[data-space-status]');
    if(status)status.textContent=result.created?result.created.length+' added · '+result.skipped+' duplicate domains skipped':'Saved · no message sent';
    if(['enqueue','cancelRun'].includes(f.dataset.revenueOp))showRun(f.dataset.id);
    if(f.dataset.revenueOp==='mission'){
     const card=Array.from(page.querySelectorAll('[data-lead]')).find(el=>el.dataset.lead===f.dataset.id);
     if(card){card.open=true;const mission=card.querySelector('progress')?.closest('details');if(mission){mission.open=true;mission.scrollIntoView({block:'nearest'});}}
    }
    return;
   }
   if(action==='rename'){await api('/api/spaces/rename',{id:current,name:p.name});await load();return;}
   if(action==='member'||action==='role'){await api('/api/spaces/member',{id:current,username:p.username,role:p.role,mode:action==='member'?'add':'change'});await load();return;}
   if(action==='record'&&edit){if(edit.kind==='task'&&edit.opportunityId)p.opportunityId=edit.opportunityId;if(edit.kind==='finance'){const amount=String(p.amount).trim().replace(',','.');if(!/^\d{1,10}(\.\d{1,2})?$/.test(amount))throw Error('Use an amount with up to two decimal places.');const [whole,fraction='']=amount.split('.');p.amountMinor=Number(whole)*100+Number(fraction.padEnd(2,'0'));delete p.amount;}
    await api('/api/spaces/record',{id:current,kind:edit.kind,recordId:edit.id,version:edit.version,data:p});edit=null;await load();}
  });
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!page.hidden){e.stopImmediatePropagation();close();}},true);
 // No records cached in the personal snapshot or passed to the assistant.
 // Reload on explicit refresh or space switch. Clear when returning to desktop.
 function exit(){if(busy)return;reset28();desktop=false;page.classList.remove('rc5-space-panel');close();window.JarvisBusinessDesktop5?.leave();}
 function choose(){if(busy)return;stop41();window.JarvisBusinessDesktop5.publishBackground(null);choosing=true;page.classList.remove('rc5-space-panel');page.hidden=false;document.body.classList.add('sp186-open');render();run(()=>load(current));}
 function module(k,view){if(busy||!desktop||detail?.space.id!==current)return;const log=k==='ugc_log'&&ugc41();if(log)k='ugc_outreach';updateKinds();if(k==='revenue')revenueView262=Object.hasOwn(revenueViews262,view)?view:'pipeline';if(k==='maps'){page.hidden=true;document.body.classList.remove('sp186-open');window.JarvisMindmaps4?.open(current);return;}if(!Object.hasOwn(kinds,k))return;tab=k;edit=null;choosing=false;page.classList.add('rc5-space-panel');page.hidden=false;document.body.classList.remove('sp186-open');if(ugc41()&&(tab==='overview'||tab.startsWith('ugc_'))){render();const id=current;run(async()=>{await load(id);if(log&&current===id&&tab==='ugc_outreach'&&writable())JarvisUGC41.openNew('activity',{direction:'outbound',type:'manual_sent'})});return}render();run(()=>load(current));}
 async function reviewDraft(d){if(busy)throw Error('Wait for the current workspace operation');if(!d||!['shared_task','shared_project'].includes(d.kind)||!Number.isSafeInteger(d.spaceId))throw Error('Invalid shared draft');busy=true;try{const spaces=await api('/api/spaces'),selected=spaces.find(s=>s.id===d.spaceId);if(!selected||!['owner','admin','editor'].includes(selected.role))throw Error('No permission to create records in this workspace');const result=await api('/api/spaces/'+d.spaceId);if(!['owner','admin','editor'].includes(result.space.role))throw Error('No permission to create records in this workspace');if(d.projectId&&!result.records.some(r=>r.kind==='project'&&r.id===d.projectId))throw Error('The proposed project no longer exists in this workspace');if(d.assignee&&!result.members.some(m=>m.username===d.assignee))throw Error('The proposed assignee is not a workspace member');list=spaces;current=d.spaceId;detail=result;choosing=false;tab=d.kind==='shared_task'?'task':'project';edit={kind:tab,title:d.title,details:d.details||'',status:tab==='task'?'todo':'planned',...(tab==='task'?{due:d.due||'',projectId:d.projectId||'',assignee:d.assignee||''}:{})};window.JarvisAssistantUI?.closeChat();enterSelected();page.hidden=false;page.classList.add('rc5-space-panel');render();const status=page.querySelector('[data-space-status]');if(status)status.textContent='AI draft — review all fields and Save to create this record.';page.querySelector('form[data-space-form=record] input[name=title]')?.focus();}finally{busy=false;}}
 let setup28=null,epoch28=0;
 function reset28(){setup28=null;epoch28++}
 async function ask27(question,delta){
   const space=current,trace=delta?.trace||window.JarvisSession.trace27(),zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
   const turn28=++epoch28;
   const valid=()=>turn28===epoch28&&desktop&&!choosing&&current===space&&space===window.JarvisBusinessDesktop5.space()&&session===window.JarvisSession;
   if(!session.bridge27||!valid())throw Error('Select a company first.');
   const team=window.JarvisTeam29?.intent(question);
   const resume=session.team29&&/^(?:let's )?(?:resume|continue) (?:company |project )?(?:setup|setting up)(?: .+)?[.!]?$/i.test(question.trim());
   const setup=resume||session.executive28&&(setup28||/^(?:(?:start|begin) (?:company )?setup|(?:i want to|we need to|our goal is|help me (?:finish|launch|acquire)) .+)[.!]?$/i.test(question.trim()));
   let result;
   if(team){result=await window.JarvisTeam29.request(space,team);result.trace=trace}
   else if(!ugc41()&&setup){
    try{result=await api('/api/spaces/executive',{id:space,question,zone,draft:setup28,action:resume?'resume':undefined});result.trace=trace}
    catch(e){if(valid())reset28();throw e}
    if(valid())setup28=result.draft||null;
   }else result=await api('/api/bridge',{question,space,zone,trace});
   if(!valid()||result.trace!==trace)throw Error('Workspace changed.');
   delta?.timing?.(result);delta?.(result.summary);
   if(result.mutation){
    try{const fresh=await api('/api/spaces/'+space);if(!valid())return {content:result.summary};detail=fresh;publish41();if(delta){tab='overview';edit=null;page.hidden=false;page.classList.add('rc5-space-panel')}render()}
    catch(e){if(!valid())return {content:result.summary};result.summary+=' · Saved, but refresh failed. Use Refresh.'}
   }else if(delta&&!busy){tab='overview';edit=null;page.hidden=false;page.classList.add('rc5-space-panel');render()}
   let out=page.querySelector('[data-answer]');if(!out&&ugc41()){out=document.createElement('section');out.dataset.answer='';out.setAttribute('role','status');out.style.whiteSpace='pre-wrap';page.querySelector('main')?.prepend(out)}
   if(out){
    if(team){out.replaceChildren();window.JarvisTeam29.panel(out,result,space,valid);return {content:result.summary}}
    out.textContent=[result.summary,...result.rows].join('\n');
    if(setup28){
     const draft=setup28;
     const button=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>run(async()=>{
      if(!valid()||setup28!==draft||!b.isConnected)return;
      if(!action){if(session.team29)await api('/api/spaces/executive',{id:space,draft,question:'discard'});reset28();out.textContent='Discarded.';return}
      b.disabled=true;
      const r=await api('/api/spaces/executive',{id:space,action,draft});
      if(!valid())return;
      reset28();out.textContent='Saved project '+r.project+' and '+r.tasks.length+' linked tasks. Open Projects or Tasks to review.';
     });out.append(document.createElement('br'),b)};
     if(draft.plan)button('Approve and save plan','apply');
     button('Discard draft');
    }
    for(const a of result.actions||[]){
     if(!['enqueue','cancelRun'].includes(a.action))continue;
     const button=document.createElement('button');button.type='button';
     button.textContent=(a.action==='enqueue'?'Confirm research for ':'Confirm cancellation for ')+a.title;
     button.onclick=()=>run(async()=>{
      if(!valid()||!button.isConnected)return;
      button.disabled=true;
      const r=await api('/api/spaces/revenue',{id:space,action:a.action,recordId:a.recordId,version:a.version,previous:a.run,run:a.run});
      if(valid())out.textContent=(r.cancelled?'Cancelled ':r.reused?'Existing run ':'Queued ')+(r.cancelled||r.run);
     });out.append(document.createElement('br'),button);
    }
   }
   return {content:result.summary};
 }
 window.JarvisSharedSpaces={hqIcon,completeTask,openTask,newTask:()=>openTask(),reset28,ask27,open,close,exit,choose,module,reviewDraft};

})();
