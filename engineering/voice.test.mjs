import test from 'node:test';
import assert from 'node:assert/strict';
import {buildContext} from '../server/context.mjs';
import {continuity} from '../server/continuity.mjs';

test('Private lesson bypasses personal retrieval and is excluded from continuation',async()=>{
 const entries={'jarvis-assistant-history-v1':JSON.stringify([{id:'personal',messages:[]},
   {id:'academy-fr-FR',messages:[{role:'user',content:'synthetic lesson material'}]}])};
 assert(!JSON.stringify(continuity(entries,'personal','continue synthetic lesson material')).includes('synthetic lesson'));
 const input=await buildContext({conversationId:'academy-fr-FR',messages:[{role:'user',content:'practice'}]});
 assert.equal(input.length,2);
 assert.deepEqual(input.sources,[]);
});
test('Voice sessions expire, reject replay and scope room grants',async t=>{
 process.env.JARVIS_VOICE_URL='http://127.0.0.1:8787';
 process.env.LIVEKIT_PUBLIC_URL='ws://127.0.0.1:7880';
 process.env.LIVEKIT_API_KEY='fixture';
 process.env.LIVEKIT_API_SECRET='temporary'.repeat(5);
 const {voiceRequest}=await import('../server/voice.mjs');
 let release;
 t.mock.method(globalThis,'fetch',async url=>{
   if(url.endsWith('/tts'))await new Promise(r=>release=r);
   return Response.json({voices:[],stt:true});
 });
 const call=(op,p,now=100000)=>voiceRequest('a',op,p,new AbortController().signal,now);
 const {session}=await call('open',{});
 const auth=await call('room',{session,seq:1});
 const grant=JSON.parse(Buffer.from(auth.token.split('.')[1],'base64url'));
 assert.equal(grant.exp-grant.iat,60);
 assert(!grant.video.canPublish&&!grant.video.canSubscribe&&grant.video.canPublishData);
 assert(!JSON.stringify(auth).includes(process.env.LIVEKIT_API_SECRET));
 await assert.rejects(call('room',{session,seq:1}),{status:409});
 const request={session,seq:2,voice:'test',rate:1,text:'hello'};
 const pending=call('tts',request);
 await assert.rejects(call('tts',{...request,seq:3}),{status:429});
 release();await pending;
 await assert.rejects(call('tts',request),{status:409});
 await assert.rejects(call('tts',{...request,seq:4},700000),{status:403});
});
