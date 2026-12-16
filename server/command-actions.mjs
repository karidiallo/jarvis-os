/* Explicit, scoped workspace commands. No model-generated SQL or external sends. */
import {createHash,randomUUID} from 'node:crypto';
import {transaction} from './db.mjs';
import {space,cleanRecord} from './workspaces.mjs';
import {ugcAction} from './ugc.mjs';

const fold=s=>String(s).normalize('NFC').trim().toLowerCase().replace(/\s+/g,' ');
const uuid=s=>{const h=createHash('sha256').update(s).digest('hex');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20,32)].join('-')};
const problem=message=>({id:'command',summary:message,rows:[],mutation:false});
const saved=(message,r)=>({id:'command',summary:message,rows:r.warning?[r.warning]:[],mutation:true,receipt:{id:r.id,version:r.version}});
const strip=s=>s.trim().replace(/^["„“]|["””]$/g,'').trim();
function deadline(s,zone){
 if(!s)return '';
 s=fold(s);if(/^\d{4}-\d\d-\d\d$/.test(s)){
  if(!Number.isFinite(Date.parse(s))||new Date(s).toISOString().slice(0,10)!==s)throw Error('Niepoprawna data / Invalid date');
  return s;
 }
 let day;
 try{day=new Intl.DateTimeFormat('sv-SE',{timeZone:zone}).format(new Date())}catch{throw Error('Invalid time zone')}
 const m=s.match(/^(?:in|za) (\d{1,3}) (?:days?|dni|dzień)$/);
 const offset=s==='today'||s==='dzisiaj'||s==='dziś'?0:s==='tomorrow'||s==='jutro'?1:s==='pojutrze'||s==='day after tomorrow'?2:m?Number(m[1]):NaN;
 if(!Number.isFinite(offset))throw Error('Podaj datę YYYY-MM-DD, jutro lub za N dni.');
 return new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10);
}
const dated=s=>{
 const m=s.match(/^(.*?)\s+(?:(?:due|na)\s+)?(\d{4}-\d\d-\d\d|today|tomorrow|day after tomorrow|dziś|dzisiaj|jutro|pojutrze|(?:in|za) \d{1,3} (?:days?|dni|dzień))$/iu);
 return m?[strip(m[1]),m[2]]:[strip(s),''];
};
export function parseCommand(question){
 const q=question.trim().replace(/^(?:(?:hey|hi|hej|ok|okay)\s+)?jarvis[,!:. ]+/iu,'').replace(/^(?:please|proszę)\s+/iu,'').replace(/[.!?]+$/u,'');
 let m;
 if((m=q.match(/^(?:add|create|dodaj|utwórz|stwórz) (?:a |new )?(?:task|zadanie)[: ]+(.+)$/iu))){const [title,due]=dated(m[1]);return {op:'task',title,due}}
 if((m=q.match(/^(?:complete|finish|reopen|ukończ|zakończ|otwórz ponownie) (?:task|zadanie)[: ]+(.+)$/iu)))return {op:'status',title:strip(m[1]),status:/^(?:reopen|otwórz)/iu.test(q)?'todo':'done'};
 if((m=q.match(/^(?:add|create|dodaj) (?:a )?(villa|hotel|resort|guesthouse|willę|wille|willa|pensjonat) (.+?) (?:in|w|na) (.+)$/iu)))return {op:'property',propertyType:/^will/iu.test(m[1])?'villa':fold(m[1])==='pensjonat'?'guesthouse':fold(m[1]),title:strip(m[2]),country:strip(m[3])};
 if((m=q.match(/^(?:set|update|ustaw|zmień) (website|instagram|locality|region|country|notes|stronę|lokalizację|region|kraj|notatkę) (?:for |dla )?(.+?) (?:to|na) (.+)$/iu))){
  const aliases={'stronę':'website','lokalizację':'locality','kraj':'country','notatkę':'notes'};
  return {op:'propertyUpdate',field:aliases[fold(m[1])]||fold(m[1]),title:strip(m[2]),value:strip(m[3])}
 }
 if((m=q.match(/^(?:add|create|schedule|dodaj|zaplanuj|ustaw) (?:a )?follow[ -]?up (?:for|dla|do) (.+)$/iu))){const [title,due]=dated(m[1]);return {op:'followup',title,due}}
 if((m=q.match(/^(?:log|record|zapisz|odnotuj) (?:that |że )?(?:i sent|sent|wysłałam|wysłałem) (?:an? )?(email|e-mail|maila|mail|instagram|whatsapp|dm) (?:to|do) (.+?)(?:\s*[:;]\s*(.+))?$/iu)))return {op:'sent',channel:/^(?:dm|instagram)$/iu.test(m[1])?'instagram':/^(?:e-?mail|maila?)$/iu.test(m[1])?'email':'whatsapp',title:strip(m[2]),body:m[3]?.trim()};
 if((m=q.match(/^(?:add|create|dodaj|utwórz) (?:a )?(moodboard|proposal|propozycję) (?:for|dla) (.+)$/iu)))return {op:'proposal',kind:fold(m[1])==='moodboard'?'moodboard':'proposal',title:strip(m[2])};
 if(/^(?:add|create|schedule|complete|finish|reopen|log|record|dodaj|utwórz|stwórz|zaplanuj|ustaw|ukończ|zakończ|zapisz|odnotuj)\b/iu.test(q)&&/task|zadani|follow|villa|will|hotel|resort|guesthouse|pensjonat|outreach|email|instagram|whatsapp|moodboard|proposal|propozyc|wysła/iu.test(q))return {op:'clarify'};
 return null;
}
export async function executeCommand(uid,id,question,zone,trace){
 const c=parseCommand(question);if(!c)return null;
 if(!trace||!(/^(?:[a-f0-9]{36}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(trace)))return problem('Command needs a valid request ID. Retry from JARVIS.');
 return transaction(async tx=>{
  const s=await space(tx,id,uid);
  if(!['owner','admin','editor'].includes(s.role))return problem('Workspace is read-only. Nie masz uprawnień do zapisu.');
  const key=uuid('bridge:'+trace),hash=createHash('sha256').update(JSON.stringify([question,zone])).digest('hex');
  const prior=await tx.prepare('SELECT request_hash,response FROM ugc_receipts WHERE space_id=? AND actor_id=? AND request_id=?').get(id,uid,key);
  if(prior){if(prior.request_hash!==hash)throw Object.assign(Error('Request ID reused'),{status:409});return JSON.parse(prior.response)}
  if(c.op==='clarify')return problem('Podaj konkretną komendę: dodaj zadanie [nazwa] jutro; ukończ zadanie [nazwa]; dodaj willę [nazwa] w [kraj]; zaplanuj follow-up dla [nazwa] jutro; zapisz że wysłałam email do [nazwa]: [treść]; dodaj moodboard dla [nazwa].');
  if(!c.title||c.title.length>150)return problem('Podaj nazwę (1–150 znaków).');
  let due;try{due=deadline(c.due,zone)}catch(e){return problem(e.message)}
  const same=(a,b)=>fold(a)===fold(b);
  let out;
  if(c.op==='task'||c.op==='status'){
   const rows=(await tx.prepare("SELECT * FROM space_records WHERE space_id=? AND kind='task'").all(id)).map(r=>({...r,d:JSON.parse(r.data)})).filter(r=>!r.d.extension);
   const matches=rows.filter(r=>same(r.d.title,c.title));
   if(c.op==='status'){
    if(matches.length!==1)return problem(matches.length?'Kilka zadań o tej nazwie. Zmień status w Tasks.':'Nie znaleziono zadania o dokładnej nazwie.');
    const r=matches[0];
    if(r.d.status===c.status)return problem('Zadanie już ma ten status.');
    if(c.status==='todo'){
     const link=await tx.prepare("SELECT u.* FROM ugc_task_links l JOIN ugc_records u ON u.space_id=l.space_id AND u.id=l.record_id WHERE l.space_id=? AND l.task_id=? AND l.purpose='follow_up'").get(id,r.id);
     if(link){
      const target=JSON.parse(link.data),propertyId=link.kind==='property'?link.id:link.property_id;
      const contacts=await tx.prepare("SELECT id,data FROM ugc_records WHERE space_id=? AND property_id=? AND kind='contact' AND archived=0").all(id,propertyId);
      const selected=link.kind==='contact'?link.id:target.contactId;
      if(Number(link.archived)||contacts.some(x=>(!selected||x.id===selected)&&JSON.parse(x.data).eligibility==='do_not_contact'))return problem('Nie otwarto follow-upu: sprawdź status kontaktu lub archiwum.');
     }
    }
    const {data}=await cleanRecord(tx,s,'task',{...r.d,projectId:r.project_id,status:c.status},r.id);
    const changed=await tx.prepare('UPDATE space_records SET data=?,version=version+1,updated=? WHERE space_id=? AND id=? AND version=? RETURNING id,version').get(data,Date.now(),id,r.id,r.version);
    if(!changed)throw Object.assign(Error('Task changed'),{status:409});
    out=saved('Zapisano status: '+r.d.title+' → '+c.status,changed);
   }else{
    if(matches.some(r=>r.d.status!=='done'))return problem('Otwarte zadanie o tej nazwie już istnieje.');
    const {data}=await cleanRecord(tx,s,'task',{title:c.title,status:'todo',due});
    const usage=await tx.prepare('SELECT COUNT(*) AS n,COALESCE(SUM(length(data)),0) AS size FROM space_records WHERE space_id=?').get(id);
    if(Number(usage.n)>=500||Number(usage.size)+[...data].length>1500000)throw Object.assign(Error('Workspace limit reached'),{status:409});
    const rid=randomUUID(),now=Date.now();
    await tx.prepare("INSERT INTO space_records(space_id,id,kind,data,version,created,updated) VALUES(?,?,'task',?,1,?,?)").run(id,rid,data,now,now);
    out=saved('Dodano zadanie: '+c.title+(due?' · '+due:''),{id:rid,version:1});
   }
  }else{
   if(s.type!=='ugc_travel')return problem('Ta komenda wymaga workspace UGC Travel.');
   const rows=(await tx.prepare('SELECT * FROM ugc_records WHERE space_id=? AND archived=0').all(id)).map(r=>({...r,d:JSON.parse(r.data)}));
   const properties=rows.filter(r=>r.kind==='property'&&same(r.d.title,c.title));
   const action=(kind,data,extra={})=>ugcAction(tx,s,uid,{id,requestId:uuid('bridge-ugc:'+trace),kind,action:'save',data,...extra});
   if(c.op==='property'){
    if(properties.length)return problem('Obiekt o tej nazwie już istnieje. Otwórz Properties.');
    out=saved('Dodano obiekt: '+c.title+' · '+c.country,await action('property',{title:c.title,propertyType:c.propertyType,country:c.country}));
   }else{
    if(properties.length!==1)return problem(properties.length?'Kilka obiektów o tej nazwie. Wybierz rekord w Properties.':'Nie znaleziono obiektu o dokładnej nazwie. Najpierw dodaj go w Properties.');
    const p=properties[0];
    if(c.op==='propertyUpdate'){
     if(!c.value)return problem('Podaj nową wartość pola.');
     if(['website','instagram'].includes(c.field)&&!/^https:\/\//i.test(c.value))return problem('Podaj pełny adres HTTPS.');
     out=saved('Zaktualizowano '+p.d.title+' · '+c.field,await action('property',{...p.d,[c.field]:c.value},{recordId:p.id,version:Number(p.version),reviewed:true}));
    }else if(c.op==='followup'){
     if(!due)return problem('Podaj termin follow-upu, np. jutro.');
     const existing=await tx.prepare("SELECT t.data FROM ugc_task_links l JOIN space_records t ON l.space_id=t.space_id AND l.task_id=t.id WHERE l.space_id=? AND l.record_id=? AND l.purpose='follow_up'").get(id,p.id);
     if(existing)return problem('Follow-up już istnieje. Zmień termin lub otwórz ponownie zadanie w Tasks.');
     out=saved('Dodano follow-up: '+p.d.title+' · '+due,await action('property',{title:'Follow-up · '+p.d.title,due,purpose:'follow_up'},{action:'create_followup',recordId:p.id}));
    }else if(c.op==='sent'){
     if(!c.body)return problem('Podaj treść lub krótki opis wysłanej wiadomości po dwukropku.');
     const contacts=rows.filter(r=>r.kind==='contact'&&r.property_id===p.id);
     if(contacts.some(x=>x.d.eligibility==='do_not_contact')||contacts.length>1)return problem('Wybierz konkretny kontakt w Outreach (weryfikacja uprawnień do kontaktu).');
     out=saved('Zapisano wysłaną wcześniej wiadomość do '+p.d.title+'. Niczego nie wysłano.',await action('activity',{propertyId:p.id,contactId:contacts[0]?.id,direction:'outbound',channel:c.channel,type:'manual_sent',occurredAt:new Date().toISOString(),timezone:zone,body:c.body},{action:'activity',sentConfirmed:true}));
    }else if(c.op==='proposal'){
     const collabs=rows.filter(r=>r.kind==='collaboration'&&r.property_id===p.id&&!['completed','declined','no_response','cancelled'].includes(r.d.stage));
     if(collabs.length!==1)return problem('Wymagana dokładnie jedna aktywna współpraca. Wybierz ją w Collaborations.');
     if(rows.some(r=>r.kind==='proposal'&&r.collaboration_id===collabs[0].id&&r.d.kind===c.kind&&!['declined','superseded'].includes(r.d.status)))return problem('Taki moodboard/proposal już istnieje.');
     out=saved('Dodano do przygotowania: '+c.kind+' · '+p.d.title,await action('proposal',{propertyId:p.id,collaborationId:collabs[0].id,title:c.kind+' · '+p.d.title,kind:c.kind,status:'needed'}));
    }
   }
  }
  if(!out)return problem('Nie wykonano komendy.');
  const count=await tx.prepare('SELECT COUNT(*) AS n FROM ugc_receipts WHERE space_id=?').get(id);
  if(Number(count.n)>=10000){
   const stale=await tx.prepare('SELECT actor_id,request_id FROM ugc_receipts WHERE space_id=? AND created<? ORDER BY created LIMIT 100').all(id,Date.now()-30*86400000);
   if(!stale.length)throw Object.assign(Error('Receipt limit reached'),{status:409});
   for(const r of stale)await tx.prepare('DELETE FROM ugc_receipts WHERE space_id=? AND actor_id=? AND request_id=?').run(id,r.actor_id,r.request_id);
  }
  await tx.prepare('INSERT INTO ugc_receipts(space_id,actor_id,request_id,request_hash,response,created) VALUES(?,?,?,?,?,?)').run(id,uid,key,hash,JSON.stringify(out),Date.now());
  return out;
 });
}
