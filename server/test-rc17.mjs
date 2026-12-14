import assert from 'node:assert/strict';
import {evaluate,initiative,localTime,agenda} from './initiative.mjs';

const now=Date.parse('2026-03-08T14:00:00Z');
const p={zone:'America/New_York',initiative:2,quiet:'22:00',wake:'07:00',cooldown:5,limit:4,
 morning:'10:00',lesson:'10:00',immersion:true};
const s={tasks:[{id:1,title:'report',due:'2026-03-07'},{id:2,ws:'Company',due:'2026-03-06',title:'secret'}],
 events:[{id:3,date:'2026-03-08',time:'10:02',title:'Call'}]};
const entries=()=>({'jarvis-voice17':JSON.stringify(p),'human-sargulis-v1':JSON.stringify({state:s})});
assert.equal(localTime(Date.parse('2026-03-08T07:01Z'),p.zone).minute,181);
const events=()=>evaluate('a',entries(),now);
assert.deepEqual(events().map(e=>e.type),['Calendar','Tasks','Morning','Lesson']);
assert(!JSON.stringify(events()).includes('secret'));
s.tasks[0].blocks16={'2026-03-08':'10:15'};
assert.match(events().find(e=>e.type==='Morning').text,/overlapping/);
delete s.tasks[0].blocks16;
assert.match(events().find(e=>e.type==='Morning').text,/no task blocks/);
assert(!evaluate('a',entries(),now-10*3600000).length);
p.dnd=true;assert(!events().length);p.dnd=false;
s.dailyOS4={focus16:{start:now}};assert(!events().length);delete s.dailyOS4;
p.initiative=1;assert.equal(events().length,1);p.initiative=2;
p.skipTasks=true;assert(!events().some(x=>x.type==='Tasks'));p.skipTasks=false;
assert(!evaluate('a',entries(),now+16*60000).some(x=>x.type==='Calendar'));
const preview=agenda(entries(),now);
assert.equal(preview.due,1);assert.equal(preview.gap,2);
assert.equal(preview.focus,null);assert(!JSON.stringify(preview).includes('secret'));
s.events.push({id:4,date:'2026-03-08',time:'10:40',title:'Prep'});
assert(!events().some(e=>e.type==='Preparation'));
p.meetingPrep=true;
assert.equal(events().filter(e=>e.type==='Preparation').length,1);
p.skipCalendar=true;assert(!events().some(e=>e.type==='Preparation'));
delete p.skipCalendar;delete p.meetingPrep;s.events.pop();
export async function testDelivery(db,a,b){
const call=(uid,action,x={},dt=0)=>initiative(db,uid,entries(),{action,...x},now+dt);
const race=await Promise.all([call(a,'poll'),call(a,'poll')]);
assert.equal(race.filter(x=>x.event).length,1);
const {event,lease}=race.find(x=>x.event);
const receipt={id:event.id,lease};
assert.deepEqual(await call(b,'ack',receipt),{});
assert.equal((await call(a,'delivered',receipt)).ok,true);
assert.equal((await call(a,'ack',receipt)).ok,true);
assert.deepEqual(await call(a,'poll'),{});
assert.equal((await call(b,'poll')).event.type,'Calendar');
const second=await call(a,'poll',{},301000);
assert.equal(second.event.type,'Tasks');
await call(a,'snooze',{id:second.event.id,lease:second.lease},301000);
assert.equal((await call(a,'poll',{},302000)).event.type,'Morning');
assert.equal((await call(a,'poll',{},902000)).event.type,'Tasks');

console.log('PASS initiative · DST, priority, quiet, focus, isolation, CAS, cooldown, ACK and snooze');
}
