import {createHmac,randomUUID} from 'node:crypto';

const sessions=new Map();
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const worker=process.env.JARVIS_VOICE_URL;
export function ownsVoice(uid,key){
  const s=sessions.get(key);
  return !!uid&&s?.uid===uid&&s.expires>Date.now();
}
const ttl=600_000;
let active=0;

function roomToken(room,sub,now){
  const key=process.env.LIVEKIT_API_KEY,secret=process.env.LIVEKIT_API_SECRET;
  if(!key||!secret||secret.length<32)fail(503,'Room credentials unavailable');
  const encode=data=>Buffer.from(JSON.stringify(data)).toString('base64url');
  const iat=Math.floor(now/1000);
  const claims={iss:key,sub,jti:randomUUID(),iat,nbf:iat-5,exp:iat+60,
    video:{roomJoin:true,room,canPublish:false,canSubscribe:false,canPublishData:true,canUpdateOwnMetadata:false}};
  const data=encode({alg:'HS256',typ:'JWT'})+'.'+encode(claims);
  return data+'.'+createHmac('sha256',secret).update(data).digest('base64url');
}

export async function voiceRequest(uid,op,p,signal,now=Date.now()){
  if(!worker)return fail(503,'Local voice service disabled');
  if(!['http://127.0.0.1:8787','http://voice:8787'].includes(worker))fail(503,'Invalid voice service');
  for(const [key,s] of sessions)if(s.expires<=now)sessions.delete(key);
  if(op==='close'){
    if(sessions.get(p.session)?.uid===uid)sessions.delete(p.session);
    return {};
  }
  if(op==='open'){
    if(sessions.size>=64)fail(429,'Voice session limit');
    const info=await fetch(worker+'/health',{redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(3500)])});
    if(!info.ok)fail(503,'Voice offline');
    const caps=await info.json(),session=randomUUID(),expires=now+ttl;
    sessions.set(session,{uid,expires,seq:0});
    return {session,expires,realtime:!!process.env.JARVIS_REALTIME_URL,livekit:!!process.env.LIVEKIT_PUBLIC_URL,stt:caps.stt,voices:caps.voices,languages:caps.languages};
  }
  const s=sessions.get(p.session);
  if(!s||s.uid!==uid)fail(403,'Voice session expired');
  if(!Number.isSafeInteger(p.seq)||p.seq<=s.seq)fail(409,'Repeated voice request');
  if(op==='room'){
    const url=process.env.LIVEKIT_PUBLIC_URL;
    if(!['ws://127.0.0.1:7880','wss://voice.sitewarrior.eu'].includes(url)||s.room)fail(503,'Room unavailable');
    const room='voice-'+randomUUID();
    s.room=room;s.seq=p.seq;
    const token=roomToken(room,'worker',now);
    const r=await fetch(worker+'/room',{method:'POST',redirect:'error',body:JSON.stringify({token}),
      signal:AbortSignal.any([signal,AbortSignal.timeout(10000)])});
    if(!r.ok)fail(503,'Voice room unavailable');
    return {url,token:roomToken(room,'browser',Date.now())};
  }
  if(op==='stt'){
    if(typeof p.pcm!=='string'||p.pcm.length>1280000||p.pcm.length<8536||
       !/^[a-zA-Z0-9+/]+={0,2}$/.test(p.pcm)||!/^([a-z]{2}|auto)$/.test(p.lang))fail(400,'Invalid audio');
  }else if(op==='tts'){
    if(typeof p.text!=='string'||!p.text.trim()||p.text.length>280||
        typeof p.voice!=='string'||!/^[a-zA-Z0-9_-]{2,90}$/.test(p.voice)||
        !(Number.isFinite(p.rate)&&p.rate>=.65&&p.rate<=1.6))fail(400,'Invalid synthesis request');
  }else fail(404,'Unknown operation');
  if(active>=1)fail(429,'Voice worker busy');
  active++;
  s.seq=p.seq;
  try{
    const body=op==='stt'?{pcm:p.pcm,lang:p.lang}:{voice:p.voice,text:p.text,rate:p.rate};
    const r=await fetch(worker+'/'+op,{method:'POST',redirect:'error',body:JSON.stringify(body),
      signal:AbortSignal.any([signal,AbortSignal.timeout(30000)])});
    if(!r.ok)fail(r.status===429?429:503,'Voice provider unavailable');
    return await r.json();
  }finally{active--}
}
