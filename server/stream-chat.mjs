import {once} from 'node:events';
// OpenAI-compatible SSE, with a bounded parser and a private upstream credential.
export async function* events(body){
 const decoder=new TextDecoder();let buf='';
 for await(const chunk of body){buf+=decoder.decode(chunk,{stream:true});let match;
  while((match=/\r?\n\r?\n/.exec(buf))){const frame=buf.slice(0,match.index);buf=buf.slice(match.index+match[0].length);const data=frame.split(/\r?\n/).filter(x=>x.startsWith('data:')).map(x=>x.slice(5).trimStart()).join('\n');if(data)yield {data,event:frame.split(/\r?\n/).find(x=>x.startsWith('event:'))?.slice(6).trim()};}
  if(buf.length>1_000_000)throw Error('Oversized upstream event');
 }
}
export async function streamChat(res,prepare,{url,key,signal,usage,timing={},mode='auto'}){
 const upstream=new AbortController();
 signal=AbortSignal.any([signal,upstream.signal]);
 let watchdog;
 function deadline(ms){clearTimeout(watchdog);watchdog=setTimeout(()=>upstream.abort(),ms)}
 const start=performance.now();
 const trace={trace:timing.trace,route:timing.route,dispatchMs:Math.round(start-(timing.received??start))};
 const first=async()=>emit({type:'timing',...trace,contextMs,memoryMs:timing.memoryMs,firstTokenMs,upstreamFirstMs:firstTokenMs-contextMs});let contextChars=null,contextMs=null,headersMs=null,firstTokenMs=null;
 const emit=async data=>{if(res.destroyed||signal.aborted)throw Error('Disconnected');if(!res.write('data: '+JSON.stringify(data)+'\n\n'))await once(res,'drain',{signal});};
 res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-store, no-transform','X-Accel-Buffering':'no','X-Content-Type-Options':'nosniff'});res.flushHeaders();
 let timer=setInterval(()=>{if(!res.destroyed&&!res.writableNeedDrain)res.write(': keepalive\n\n');},10000);
 try{
 await emit({type:'status',message:'Loading account context…'});const clean=await prepare();contextChars=clean[0]?.content?.length;contextMs=Math.round(performance.now()-start);if(signal.aborted)throw Error('Disconnected');await emit({type:'status',message:'Connecting to JARVIS…',contextMs});
 deadline(30000);let r;try{r=await fetch(url.replace(/\/$/,'')+'/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({model:'hermes-agent',messages:clean,stream:true,...(timing.route==='compact'?{model_options:{reasoning_effort:'low'}}:{})}),signal});}catch(e){if(signal.aborted)throw e;throw Object.assign(Error('Hermes connection failed'),{publicMessage:'Cannot connect to Hermes. Retry when ready.'});}
 if(!r.ok){await r.body?.cancel();throw Object.assign(Error('Hermes rejected request'),{publicMessage:r.status===429?'AI provider limit reached. Retry later.':r.status===401||r.status===403?'AI provider authentication failed.':'Hermes HTTP '+r.status});}
 deadline(180000);headersMs=Math.round(performance.now()-start);await emit({type:'status',message:'Hermes connected · waiting for response…'});let result='',stats={},done=false;
 if(!r.headers.get('content-type')?.includes('text/event-stream')){const j=await r.json();result=j.choices?.[0]?.message?.content||'';if(typeof result!=='string')throw Error('Invalid response');if(result.length>16000)throw Error('Response exceeds history limit');if(result){firstTokenMs=Math.round(performance.now()-start);await first();await emit({type:'status',message:'Generating response…'});await emit({type:'delta',text:result});}stats=j.usage||{};done=true;}
 else for await(const {data:raw,event} of events(r.body)){deadline(180000);if(raw==='[DONE]'){done=true;break;}let j;try{j=JSON.parse(raw)}catch{throw Error('Invalid stream event');}if(j.error||j.choices?.[0]?.finish_reason==='error')throw Error('Hermes stream error');if(j.usage)stats=j.usage;const delta=j.choices?.[0]?.delta?.content;if(typeof delta==='string'&&delta){if(result.length+delta.length>16000)throw Object.assign(Error('Response exceeds history limit'),{publicMessage:'Response exceeded the conversation limit. Ask to continue in sections.'});const part=delta;result+=part;if(part){if(firstTokenMs===null){firstTokenMs=Math.round(performance.now()-start);await first();await emit({type:'status',message:'Generating response…'});}await emit({type:'delta',text:part});}}if(event==='hermes.tool.progress'||j.type==='hermes.tool.progress'||j.object==='hermes.tool.progress')await emit({type:'status',message:'Using tools…'});}
 if(!done||!result.trim())throw Error('Incomplete or empty response');await usage(stats);if(clean.sources?.length)await emit({type:'sources',sources:clean.sources});
 await emit({type:'done'});
 }catch(e){if(!res.destroyed){try{res.write('data: '+JSON.stringify({type:'error',message:e.publicMessage||(signal.aborted?'Request timed out.':'AI response interrupted. Retry when ready.')})+'\n\n')}catch{}}}
 finally{clearTimeout(watchdog);clearInterval(timer);console.info('jarvis_chat_timing',JSON.stringify({...trace,memoryMs:timing.memoryMs,mode,contextMs,contextChars,headersMs,firstTokenMs,upstreamFirstMs:firstTokenMs===null?null:firstTokenMs-contextMs,totalMs:Math.round(performance.now()-start)}));res.end();}
}
