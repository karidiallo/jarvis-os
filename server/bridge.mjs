import {executeCommand} from './command-actions.mjs';
import {agenda} from './initiative.mjs';
import {sharedGET,sharedPOST} from './workspaces.mjs';
import {catalog} from './catalog.mjs';

export const normalize=s=>s.trim().toLowerCase().replace(/[’]/g,"'").replace(/[.!?]+$/,'').replace(/^(?:(?:hey|hi|hello|ok|okay) )?jarvis[,!:. ]+/,'').replace(/^please /,'').replace(/\s+/g,' ');
const definitions=[
 ['schedule','client','Review and save internal calendar blocks'],['setup','company','Plan a project and linked tasks'],
 ['workforce','both','Ask MARLON or SCOUT, then approve a scoped tool run. Say team status to review.'],
 ['capabilities','both','Inspect available operations and integrations'],
 ['time','personal','Read local time'],['agenda','personal','Read remaining appointments and deadlines'],
 ['focus','personal','Suggest a task that fits before the next meeting'],
 ['tasks','both','List open and overdue tasks'],['goals','personal','Read personal goals'],
 ['timer','client','Read, start or stop the personal tracker'],['draft','client','Review a task in the editor'],
 ['executive','company','Company profile, goals and priorities'],['sales','company','Pipeline and follow-ups'],
 ['marketing','company','Offer, brand and campaign drafts'],['operations','company','Projects, documents and deliveries'],
 ['people','company','Assignments and roles'],['finance','company','Recorded income, expenses and net by currency'],
 ['research','company','Research status and evidence'],['run','company','Queue or cancel a catalog check'],
 ['hermes','owner','General conversation and reasoning'],['mail','disabled','Live mailbox and sending']
];
export function registry({company,owner,client}){
 return definitions.map(([id,scope,description])=>{
  const write=['timer','draft','run','setup','schedule','workforce'].includes(id);
  const available=scope==='both'||(company?scope==='company':scope==='personal'||scope==='owner'&&owner||scope==='client'&&client);
  const status=id==='workforce'&&company?.space.role==='viewer'?'Writer required':scope==='disabled'?'Not connected':scope==='owner'&&!owner?'Owner only':
   !available?scope==='company'?'Select company':scope==='client'?'Personal client required':'Personal only':
   id==='setup'&&!['owner','admin'].includes(company.space.role)?'Manager required':id==='run'&&company.space.role==='viewer'?'Read only':id==='run'&&!company.revenue.missionEnabled?'Configuration required':
   write?'Review required':id==='hermes'?'Configured':'Available';
  return {id,description,scope,status,permission:scope==='company'?(id==='setup'?'workspace manager':write?'workspace writer':'workspace member'):scope==='owner'?'owner':'account',
   input:write?'explicit selection':'question',output:'summary and text rows',risk:write?'internal action':'read',
   approval:write,method:scope==='client'?'client':id==='setup'?'transaction':id==='run'?'workspace queue':'service',timeoutMs:write?20000:6000,audit:write?'versioned record':'timing only'};
 });
}
const result=(id,summary,rows=[],extra={})=>({id,summary,rows:rows.slice(0,30).map(s=>String(s).slice(0,420)),...extra});
const capability=q=>/\b(capabilit(?:y|ies)|functionality|what can you (actually )?do|integrations?|gmail|connected to|what (?:tools|features) (?:do you have|are available)|co potrafisz)\b/.test(q);
const tasks=q=>/\b(tasks?|to-?dos?|deadlines?|overdue|zadania|zaległe)\b/.test(q);
const business=q=>/\b(crm|sales|pipeline|leads?|company|business|campaigns?|finance|revenue|missions?|sitewarrior|scoutgrid|workspace)\b/.test(q);
const read=q=>/^(?:(?:can|could|would) you )?(?:show|list|tell|read|give|how|what|when|who|which|where|are|is|do|can|check|review|summarize|summarise|my|our|today|focus|agenda|time|tasks?|overdue|pokaż|co|ile|która|jak|jakie)\b/.test(q);
const complex=q=>/\b(why|explain|design|strategy|analy[sz]e|compare|write code|implement|debug|how (?:to|do i|can i)|would happen|hypothetical)\b/.test(q);
function local(now,zone){
 try{return new Intl.DateTimeFormat('en-GB',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(now);}
 catch{return null;}
}
async function abilities(q,options){
 const tools=registry(options),company=options.company;
 const rows=tools.map(t=>t.id+' · '+t.status+' · '+t.description);
 if(options.owner&&!company&&/integrations?|hermes|toolsets/.test(q)){
  const status=await catalog(process.env.HERMES_API_URL,process.env.HERMES_API_KEY);
  for(const item of status.items)rows.unshift(item.name+' · '+item.state+' '+(item.count??''));
 }
 const available=tools.filter(t=>['Available','Review required'].includes(t.status)).map(t=>t.id);
 return result('capabilities',/gmail/.test(q)?'Gmail is not connected. I can help review a pasted reply in Revenue.':
  (company?company.space.name+' has ':'Here I can use ')+available.join(', ')+'. '+(company?'No live email sending.':'Open a shared company for CRM, finance and research.'),rows,{tools});
}
export async function personal({user,question,snapshot,zone='UTC',client=false,owner=false,now=Date.now()}){
 const q=normalize(question);
 if(q.length>230||complex(q)||/\b(?:tradeoffs?|trade-offs?|prioriti[sz]e|strategy|strategic|weigh|recommend|judgment|evaluate|decide between|pros and cons)\b/.test(q))return null;
 if(capability(q))return abilities(q,{owner,client});
 if(/^(?:what (?:version|release)|which version|show (?:my |your )?version|deployed version)\b/.test(q))return result('version','The deployed capability bridge is RC29.');
 if(/^(what(?:'s| is) the time|what time is it(?: now)?|current time|time|która (?:jest )?godzina)$/.test(q))
  return result('time',local(now,zone)||'Check your time zone.');
 if(!read(q)||/\b(?:tomorrow|yesterday|next week|last week|reschedule|create|add|delete|move|complete|update|change|edit|draft|help me|break down|suggest|recommend|difference between)\b/.test(q))return null;
 if(business(q)&&/\b(?:our|my|the company|sitewarrior|scoutgrid|crm|pipeline|leads|workspace)\b/.test(q))return result('scope','Open the company in Business and ask there. I need an authorized workspace to read its records.');
 const focus=/\b(focus|priorit(?:y|ies)|what should i do|next action|skupić)\b/.test(q);
 const calendar=/\b(agenda|calendar|appointments?|meetings?|schedule|plan for today|kalendarz|plan na dziś)\b/.test(q);
 const goals=/\b(my goals|personal goals|moje cele)\b/.test(q);
 if(!focus&&!calendar&&!goals&&!tasks(q))return null;
 const entries=(await snapshot(user.id)).data.entries;
 const day=agenda(entries,now,zone);
 let state={};try{state=JSON.parse(entries['human-sargulis-v1']||'{}').state||{};}catch{}
 const own=items=>Array.isArray(items)?items.filter(t=>t&&(t.ws||t.account||t.company||t.workspaceKey||t.workspace||'Personal')==='Personal'):[];
 if(goals){
  const list=own(state.life?.Goals);
  return result('goals','You have '+list.length+' personal goals.',list.map(g=>String(g.title||g.name)+' · '+(Number(g.progress)||0)+'%'));
 }
 if(focus)return result('focus',day.focus?'Start with '+day.focus.title+'. Allow '+day.focus.estimate+' minutes.':day.gap!==null?'Prepare for your next meeting in '+day.gap+' minutes.':'No unblocked one-off tasks are ready.',day.ready.map(t=>t.title+' · '+t.estimate+' min'));
 if(calendar)return result('agenda',(day.meetings.length?'Next up at '+day.meetings[0].time+', '+day.meetings[0].title+'. ':'No more timed appointments today. ')+day.due+' tasks due or overdue.',[...day.meetings.map(m=>m.time+' · '+m.title),...day.ready.map(t=>(t.due||'Undated')+' · '+t.title)]);
 const overdue=/overdue|late|zaleg/.test(q);
 const list=own(state.tasks).filter(t=>t.status!=='done'&&(!overdue||t.due&&t.due<day.day)).sort((a,b)=>String(a.due||'9999').localeCompare(b.due||'9999'));
 return result('tasks','You have '+list.length+(overdue?' overdue':' open')+' personal tasks.'+(list.length?' First, '+String(list[0].title).slice(0,100)+'.':''),list.map(t=>(t.due||'Undated')+' · '+t.title));
}
export async function companyQuery(uid,id,question,zone='UTC',trace){
 if(!Number.isSafeInteger(id)||id<1)throw Object.assign(Error('Select a workspace'),{status:400});
 const command=await executeCommand(uid,id,question,zone,trace);if(command)return command;
 const company=await sharedGET(uid,'/api/spaces/'+id);
 const {space,members,records,revenue}=company,{profile,leads,jobs,sources}=revenue;
 const q=normalize(question).replace(/^(?:ask|have) (?:leo|scout|jackie|marlon) (?:to )?/,'');
 if(space.type==='ugc_travel'){
  const path='/api/spaces/'+id+'/ugc';
  const info=await sharedGET(uid,path);
  if(info.type!=='ugc_travel')return result('overview','Workspace changed');
  if(capability(q))return result('capabilities','JARVIS can read this workspace and execute explicit internal commands for tasks, properties, follow-ups, outreach logs and proposal preparation. External sending is not connected.', ['Dodaj zadanie [nazwa] jutro','Ukończ zadanie [nazwa]','Dodaj willę [nazwa] w [kraj]','Ustaw lokalizację [nazwa] na [miejsce]','Zaplanuj follow-up dla [nazwa] jutro','Zapisz że wysłałam email do [nazwa]: [treść]','Dodaj moodboard dla [nazwa]']);
  if(/^(overview|workspace overview)$/.test(q))return result('overview',space.name,Object.entries(info.counts).map(([k,v])=>k+' · '+v));
  if(/^(tasks?|task list|open tasks)$/.test(q))return result('tasks',space.name,records.filter(r=>r.kind==='task'&&r.status!=='done').map(t=>t.title+' · '+(t.due||'')));
  if(/^follow[ -]?ups?$/.test(q))return result('tasks','Follow-ups',info.agenda.filter(t=>t.purpose==='follow_up').map(t=>t.title+' · '+(t.due||'')));
  const kind=/^proposals?( needed)?$/.test(q)?'proposal':/^collaboration(s| status)?$/.test(q)?'collaboration':/^properties( summary)?$/.test(q)?'property':null;
  if(kind){
   const {items}=await sharedPOST(uid,'/api/spaces/ugc/query',{id,kind,filter:kind==='proposal'?{subset:'needed'}:{}});
   return result('overview',space.name,items.filter(r=>kind!=='proposal'||['needed','draft'].includes(r.data.status)).map(r=>r.data.title+' · '+(r.data.stage||r.data.status)));
  }
  return result('overview','Overview, tasks, follow-ups, proposals needed, collaboration status, properties summary. For SCOUT open Discovery and select country, destination and property type. Ask what I can do for command examples.');
 }
 const name=space.name;
 if(capability(q))return abilities(q,{company});
 let today;try{today=new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(new Date());}catch{today=new Date().toISOString().slice(0,10);}
 const open=records.filter(t=>t.kind==='task'&&t.status!=='done').sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 const due=leads.filter(l=>l.due&&l.due<=today&&!['Won','Lost'].includes(l.stage)&&l.eligibility!=='Do not contact');
 const person=/\b(?:assigned|tasks?|workload)\b/.test(q)&&members.find(m=>[m.username,m.name].some(n=>n&&(' '+q+' ').includes(' '+n.toLowerCase()+' ')));
 const actions=[];
 const canWrite=['owner','admin','editor'].includes(space.role);
 if(/^(?:start|run|launch|cancel|stop|prepare) (?:a |the |our )?(?:research mission|market research|research check|mission)(?: (?:for|on) .{1,140})?$/.test(q)){
  if(!canWrite)return result('run','You have read-only access to '+name+'.');
  const cancel=/^(cancel|stop)/.test(q),target=q.split(/ (?:for|on) /)[1];
  for(const l of leads){
   if(target&&!l.title.toLowerCase().includes(target))continue;
   const j=jobs.find(x=>x.lead===l.id),running=['queued','checking','planning'].includes(j?.state);
   if(cancel?!running:running||!revenue.missionEnabled||!sources.some(s=>s.url===l.url))continue;
   actions.push({action:cancel?'cancelRun':'enqueue',recordId:l.id,version:l.version,run:j?.run||'',title:l.title});
  }
  return result('run',actions.length?'Review and confirm a specific research action in '+name+'.':'No matching eligible opportunity. Check the catalog or active runs in Revenue.',[],{actions:actions.slice(0,12)});
 }
 if(/\b(missions?|research|evidence|runs?|scout)\b/.test(q)){
  const sorted=[...jobs].sort((a,b)=>b.started-a.started);
  return result('research',sorted.length?'Latest research run in '+name+' is '+sorted[0].state+'.':'No research runs in '+name+'.',sorted.map(j=>[j.url,j.state,j.observation?.status,j.result?.completed!=null?j.result.completed+'/4 milestones':'',j.run].filter(Boolean).join(' · ')));
 }
 if(/\b(finance|financial|revenue|income|expenses|receipts|cash flow|collected|przychody)\b/.test(q)){
  const totals=new Map(),items=records.filter(r=>r.kind==='finance');
  for(const r of items){const t=totals.get(r.currency)||{income:0,expense:0};t[r.direction]+=r.amountMinor;totals.set(r.currency,t);}
  const lines=Array.from(totals,([c,t])=>c+' income '+(t.income/100).toFixed(2)+', expenses '+(t.expense/100).toFixed(2)+', net '+((t.income-t.expense)/100).toFixed(2));
  return result('finance',name+' recorded '+(lines.join('. ')||'no finance entries')+'.',[...lines,...items.map(r=>[r.date,r.direction,r.currency,(r.amountMinor/100).toFixed(2),r.receipt,leads.find(l=>l.id===r.opportunityId)?.title].filter(Boolean).join(' · '))]);
 }
 if(/\b(campaign|campaigns|marketing|offer|brand|approvals?|drafts?)\b/.test(q)){
  const selected=leads.filter(l=>l.draft&&l.eligibility!=='Do not contact'&&!['Lost','Won'].includes(l.stage)&&(!/qualified/.test(q)||l.stage==='Qualified'));
  return result('marketing',name+' has '+selected.length+' matching drafts for review. Nothing was sent.',[profile?.offer,profile?.brand,...selected.map(l=>l.title+' · '+(l.review?.expires>Date.now()?l.review.decision:'Pending')+' · '+l.draft)].filter(Boolean));
 }
 if(/\b(crm|pipeline|leads?|sales|opportunit(?:y|ies)|follow[ -]?ups?)\b/.test(q)){
  const follow=/follow[ -]?up/.test(q);
  const list=follow?due:leads;
  return result('sales',name+' has '+leads.length+' opportunities and '+due.length+' follow-ups due.'+(follow&&due.length?' Start with '+due[0].title+'.':''),list.map(l=>[l.title,l.stage,l.owner,l.due,l.next,l.eligibility].filter(Boolean).join(' · ')));
 }
 if(/\b(team|members|people|roles|workload)\b/.test(q))return result('people',name+' has '+members.length+' members.',members.map(m=>m.name+' · '+m.role+' · '+open.filter(t=>t.assignee===m.username).length+' open tasks'));
 if((tasks(q)||/assigned|delivery|what is due/.test(q))&&!/\b(?:impact|neglecting|focus|most important|priority)\b/.test(q)){
  if(/assigned (?:to )?\w+/.test(q)&&!person&&!/assigned (?:tasks|work)/.test(q))return result('tasks','Specify a current member by username.');
  const list=open.filter(t=>(!person||t.assignee===person.username)&&(!/overdue|what is due/.test(q)||t.due&&(/overdue/.test(q)?t.due<today:t.due<=today)));
  return result('tasks',(person?.name||name)+' has '+list.length+' matching open tasks.',list.map(t=>[t.title,t.due,t.assignee].filter(Boolean).join(' · ')));
 }
 if(/\b(projects?|documents?|knowledge)\b/.test(q)){
  const list=records.filter(r=>r.kind===(/project/.test(q)?'project':'document'));
  return result('operations',name+' has '+list.length+' matching records.',list.map(r=>r.title));
 }
 if(/\b(focus|neglecting|most important|impact|make money|next best|overview|brief|briefing|company|priority|priorities|goals|profile|doing|weekly|performance|next action|executive)\b/.test(q)){
  if(/^how is .+ doing$/.test(q)&&!q.includes(name.toLowerCase())&&!/our company/.test(q))return result('scope','The active company is '+name+'. Switch companies to query another one.');
  const projects=records.filter(r=>r.kind==='project'&&['active','planned'].includes(r.status));
  const empty=projects.find(r=>!open.some(t=>t.projectId===r.id));
  const failed=jobs.filter(j=>j.state==='failed').length;
  const gaps=[!leads.length&&'Empty pipeline · define prospects before qualifying',open.some(t=>!t.due)&&'Open tasks without deadlines',!projects.length&&'No active or planned projects',!open.length&&'No open tasks',empty&&empty.title+' has no open tasks',
    ...['goals','offer','markets','price','brand'].filter(k=>!profile?.[k]).map(k=>'Missing '+k),
    leads.some(l=>!l.due&&!['Won','Lost'].includes(l.stage))&&'Opportunity without a follow-up date',
    open.some(t=>!t.assignee)&&'Unassigned work',failed&&failed+' failed runs'].filter(Boolean);
  const next=open[0]?.due&&open[0].due<today?'Recover overdue work first. Review '+open[0].title+'.':
    due.length?'Review '+due[0].title+' first. Its follow-up is due.':
    !open.length&&!projects.length?'There are no active projects or open tasks. '+(['owner','admin'].includes(space.role)?'Say “Start setup” to build a project.':'Ask a manager to start setup.'):
    empty?'Define the next deliverable for '+empty.title+'.':open.length?'Start with '+open[0].title+(open[0].due?' due '+open[0].due:'. No earlier deadline is recorded.'):'Define a qualified prospect list.';
  return result('executive',name+'. '+next,[...gaps,profile?.description,profile?.goals,profile?.offer,...open.slice(0,5).map(t=>t.title)].filter(Boolean));
 }
 return result('scope','I can check records in '+name+'. Ask about pipeline, finance, team, tasks or research. General Hermes chat is separate.');
}
