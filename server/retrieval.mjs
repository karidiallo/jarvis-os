// Bounded multilingual lexical retrieval. No external embeddings or personal-data network calls.
const normalize=v=>String(v||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/ł/g,'l').replace(/Ł/g,'L').toLowerCase();
const stop=new Set('the this that there here have has with from for about and what how who when which please can could you your our are was were will would tell know more make want need into not all any get use only also just mam masz jest jak jaka jaki jakie kim czym czy co to ze ten ta te tego tym tak nie sie oraz dla nas mnie moje moim moja moj twoj twoje twoim twoja twojego swoje swoich prosze powiedz wiesz wiedza informacje temat teraz jeszcze raz bez tylko bardzo zrob zrobic ogarnij jarvis chcialabym chcialbym chcial chce miec wymarzonej wymarzony opowiedz sobie moich ktora ktory ktore ktorych osoba osobie stac wyobrazam znam'.split(' '));
const words=s=>normalize(s).match(/[\p{L}\p{N}]+/gu)||[];
const terms=s=>[...new Set(words(s).filter(w=>(w.length>=3||['ai','os','ui','ux','crm'].includes(w))&&!stop.has(w)))].slice(0,40);
// Generic domain aliases, not user facts. The roots cover common Polish inflections.
const aliases=[['samoch','auta','auto','motoryzac','gara','car','cars','automotive','vehicle','porsche','mercedes','garage'],['kolekc','collection','collecting'],['finans','majatek','bogact','dochod','zarob','pieniad','income','wealth','financial','money','billionaire','capital','investment'],['biznes','przedsieb','firm','business','entrepreneur','company','founder'],['nauk','edukac','polimat','learning','education','polymath'],['jezyk','language','french','francusk','spanish','hiszpan'],['zainteres','interest','hobby','curiosity'],['zdrow','trening','silown','cwicz','fitness','health','training','exercise','gym'],['relac','przyjaz','rodzin','relationship','friend','family'],['emocj','przeciaz','overload','emotional','crashout','recovery'],['styl','lifestyle','fashion','aesthetic'],['podroz','travel','destination'],['muzyk','music','dj'],['dzien','rutyn','harmonogram','daily','routine','schedule'],['wizj','ambicj','marzen','dream','vision','aspiration','ambition','target','long-term'],['praca','rekrutac','karier','employment','recruitment','career'],['zadani','obowiaz','task','checklist']];
function similar(a,b){return a===b||a.length>=4&&b.length>=4&&a.slice(0,Math.min(5,a.length,b.length))===b.slice(0,Math.min(5,a.length,b.length));}
function groups(q){return q.map(t=>[t,...(aliases.find(g=>g.some(x=>similar(t,x)))||[])]);}
function matches(tokens,g){return tokens.some(w=>g.some(t=>similar(w,t)));}
function cleanHeading(h){return h.split(/\s[—–]\s/)[0];} // broad repeated tag suffix must not dominate the section title
const iso=v=>Number.isFinite(v)&&Math.abs(v)<8.64e15?new Date(v).toISOString():null;
const timing=d=>({...(Number.isFinite(d.updated)?{sourceModifiedAt:iso(d.updated)}:{}),...(d.timeline?{timeline:{sourceModifiedAt:iso(d.timeline.sourceModifiedAt),firstObservedAt:iso(d.timeline.firstObservedAt),lastObservedChangeAt:iso(d.timeline.lastObservedChangeAt),previousSourceModifiedAt:iso(d.timeline.previousSourceModifiedAt),previousHash:d.timeline.previousHash||null}}:{})});
function chunks(d){const out=[];let current=[],len=0,heading='',start=1;const lines=d.content.split('\n');
 function flush(){const content=current.join('\n').trim();if(content&&!/^#{1,6}\s[^\n]+$/.test(content))out.push({path:d.path,source:d.source,heading,line:start,content,...timing(d)});current=[];len=0;}
 for(let i=0;i<lines.length;i++){
  const line=lines[i];if(/^\s*<!--.*-->\s*$/.test(line))continue;if(/^#{1,6}\s/.test(line)){flush();heading=line.replace(/^#+\s*/,'').slice(0,160);continue;}
  const parts=line.match(/[\s\S]{1,1900}/g)||[''];for(const part of parts){if(len+part.length+1>2200)flush();if(!current.length)start=i+1;current.push(part);len+=part.length+1;}
 }flush();return out;
}
export function retrieveKnowledge(documents,query,{coreBudget=8000,excerptBudget=8500,maxExcerpts=7}={}){
 const pinned=[],excerpts=[];let coreUsed=0,excerptUsed=0,omittedCore=0;
 const docs=Array.isArray(documents)?documents:[];
 for(const d of docs.filter(d=>d.pinned).sort((a,b)=>a.path.localeCompare(b.path,'en'))){const size=d.content.length;if(coreUsed+size>coreBudget){omittedCore++;continue;}pinned.push({path:d.path,source:d.source,content:d.content,...timing(d)});coreUsed+=size;}
 const q=groups(terms(query)),rank=[],normalizedQuery=normalize(query);
 const exact=docs.filter(d=>!d.pinned&&normalizedQuery.includes(normalize(d.path.split('/').at(-1))));
 for(const d of exact){const size=d.content.length;if(size<=excerptBudget-excerptUsed&&excerpts.length<maxExcerpts){excerpts.push({path:d.path,source:d.source,heading:'Complete selected document',line:1,content:d.content,...timing(d)});excerptUsed+=size;}}
 const whole=new Set(excerpts.map(d=>d.path));
 const personalVision=/osob|person|kim|identity/.test(normalizedQuery)&&/stac|become|future|przyszl/.test(normalizedQuery);
 const financialTargets=/finans|wealth|income|dochod|majatek|zarob|bogact|financial/.test(normalizedQuery)&&/ambicj|aspir|target|goal|cel|wizj|vision|dream/.test(normalizedQuery);
 if(q.length)for(const d of docs.filter(d=>!d.pinned&&!whole.has(d.path))){
  const filename=words(d.path);for(const chunk of chunks(d)){
   const body=words(chunk.content),head=words(cleanHeading(chunk.heading));
   const coverage=q.map((g,i)=>matches(body,g)||matches(head,g)?i:-1).filter(i=>i>=0);
   // Do not return headings/irrelevant sections solely because a file name matches.
   if(!coverage.length)continue;
   const procedural=/^(?:.*\/)?(?:Playbooks|Governance)\//i.test(d.path);const wantsProcedure=/\b(?:how|plan|protocol|jak|pomoz|procedur|strateg)/.test(normalize(query))&&!/\bjakie\b/.test(normalize(query));const targetBonus=financialTargets&&/\b(targets?|ambitions?|goals?)\b/.test(normalize(cleanHeading(chunk.heading)))&&matches(body,aliases[2])?12:0;const identityBonus=personalVision&&/intellectual identity|personal identity|personal development/.test(normalize(cleanHeading(chunk.heading)))?12:0;const score=q.reduce((n,g)=>n+(matches(body,g)?3:0)+(matches(head,g)?7:0)+(matches(filename,g)?2:0)+(matches(body,[g[0]])?1:0),0)-(procedural&&!wantsProcedure?4:0)+targetBonus+identityBonus;
   rank.push({...chunk,score,coverage});
  }
 }
 const perFile=new Map(),covered=new Set();while(rank.length&&excerpts.length<maxExcerpts){
  rank.sort((a,b)=>{const weight=x=>x.score+x.coverage.filter(i=>!covered.has(i)).length*4-(perFile.get(x.path)||0)*3;return weight(b)-weight(a)||a.path.localeCompare(b.path,'en')||a.line-b.line;});
  const {score,coverage,...chunk}=rank.shift();const key=chunk.path;const size=chunk.content.length+chunk.heading.length;
  if((perFile.get(key)||0)>=3||excerptUsed+size>excerptBudget)continue;
  excerpts.push(chunk);excerptUsed+=size;perFile.set(key,(perFile.get(key)||0)+1);coverage.forEach(i=>covered.add(i));
 }
 return {documentCount:docs.length,pinned,excerpts,omittedCore,selection:'Multilingual lexical retrieval with section ranking and coverage; excerpts are not the complete library'};
}
// Keep recent memory continuity; also select older relevant approved entries.
// This is read-only selection, never an automatic merge or memory write.
export function selectMemories(rows,query,limit=12,projectId=null,relevantOnly=false){
 const seen=new Set(), ranked=[], termsToMatch=groups(terms(query.slice(0,2000))).slice(0,24);
 for(const m of rows.slice(0,500)){
  if(typeof m?.content!=='string'||(m.status&&m.status!=='confirmed')||(m.projectId&&m.projectId!==projectId))continue;
  const key=m.content.trim().toLowerCase().replace(/\s+/g,' ');
  if(!key||seen.has(key))continue;
  seen.add(key);
  const tokens=words(m.content),hits=termsToMatch.filter(g=>matches(tokens,g)).length;
  if(relevantOnly&&!hits&&!m.projectId&&!['profile','communication','instructions'].includes(m.category)
    &&!(m.source==='legacy'&&ranked.length<2))continue;
  const score=hits*12+(m.projectId?8:0)+(Number(m.importance)||2)+4/(1+ranked.length/5);
  ranked.push({m,score});
 }
 const picked=ranked.sort((a,b)=>b.score-a.score).slice(0,limit).map(r=>r.m);
 return {count:ranked.length,shown:picked.length,items:picked,truncated:ranked.length>picked.length};
}
