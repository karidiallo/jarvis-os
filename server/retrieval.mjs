// Small, deterministic local retrieval. No embedding service or network calls.
// Unicode normalization, heading-aware excerpts, source paths and bounded context.
const normalize=v=>String(v||'').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/ł/g,'l').replace(/Ł/g,'L').toLowerCase();
const stop=new Set('the this that there here have has with from for about and what how who when which please can could you your our are was were will would tell know more make want need into not all any get use only also just mam masz jest jak jaka jaki jakie kim czym czy co to ze ten ta te tego tym tak nie sie oraz dla nas mnie moje moim moja moj twoj twoje twoim twoja twojego swoje swoich prosze powiedz wiesz wiedza informacje temat teraz jeszcze raz bez tylko bardzo zrob zrobic ogarnij'.split(' '));
const words=s=>normalize(s).match(/[\p{L}\p{N}]+/gu)||[];
const terms=s=>[...new Set(words(s).filter(w=>(w.length>=3||['ai','os','ui','ux','crm'].includes(w))&&!stop.has(w)))].slice(0,35);
function similar(a,b){return a===b||a.length>=5&&b.length>=5&&a.slice(0,Math.min(6,a.length,b.length))===b.slice(0,Math.min(6,a.length,b.length));}
function count(tokens,query){return query.reduce((sum,t)=>sum+Math.min(2,tokens.filter(w=>similar(w,t)).length),0);}
function chunks(d){const out=[];let current=[],len=0,heading='',start=1;const lines=d.content.split('\n');
 function flush(){if(current.length){const content=current.join('\n').trim();if(content)out.push({path:d.path,source:d.source,heading,line:start,content});current=[];len=0;}}
 for(let i=0;i<lines.length;i++){
  const line=lines[i];if(/^#{1,6}\s/.test(line)){flush();heading=line.replace(/^#+\s*/,'').slice(0,160);}
  const parts=line.match(/[\s\S]{1,1400}/g)||[''];for(const part of parts){if(len+part.length+1>1600)flush();if(!current.length)start=i+1;current.push(part);len+=part.length+1;}
 }flush();return out;
}
export function retrieveKnowledge(documents,query,{coreBudget=8000,excerptBudget=6500,maxExcerpts=5}={}){
 const pinned=[],excerpts=[];let coreUsed=0,excerptUsed=0,omittedCore=0;
 const docs=Array.isArray(documents)?documents:[];
 for(const d of docs.filter(d=>d.pinned).sort((a,b)=>a.path.localeCompare(b.path,'en'))){const size=d.content.length;if(coreUsed+size>coreBudget){omittedCore++;continue;}pinned.push({path:d.path,source:d.source,content:d.content});coreUsed+=size;}
 const q=terms(query),rank=[];
 if(q.length){for(const d of docs.filter(d=>!d.pinned)){
  const filename=words(d.path.replace(/[-_/.]/g,' '));const nameScore=count(filename,q);
  for(const chunk of chunks(d)){
   const body=count(words(chunk.content),q),head=count(words(chunk.heading),q);
   if(!body&&!head&&!nameScore)continue;
   const score=body+head*2+nameScore*3;
   rank.push({...chunk,score});
  }
 }}
 rank.sort((a,b)=>b.score-a.score||a.path.localeCompare(b.path,'en')||a.line-b.line);
 const perFile=new Map();for(const {score,...chunk} of rank){const key=chunk.source+':'+chunk.path;if((perFile.get(key)||0)>=2)continue;if(excerpts.length>=maxExcerpts)break;const size=chunk.content.length;if(excerptUsed+size>excerptBudget)continue;excerpts.push(chunk);excerptUsed+=size;perFile.set(key,(perFile.get(key)||0)+1);}
 return {documentCount:docs.length,pinned,excerpts,omittedCore,selection:'Local keyword retrieval; excerpts are not the complete library'};
}
