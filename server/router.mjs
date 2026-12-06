// Routing is deterministic, server-controlled and independent of the assistant persona.
// A model never sees secrets or chooses an unrestricted provider/model ID.
export function routeTask(input,context={}) {
  const t=String(input).trim();
  if(context.scope==='budget education only'||t.length>1200||/strateg|analiz|analy[sz]|research|porówn|compar|scenariusz|scenario|architektur|architecture|optymaliz|optimiz|diagnos|debug|zaplanuj|plan (?:a|the|my|nasz|mój)|decyzj|decision/i.test(t))return 'reasoning';
  if(t.length<350&&/^(?:please\s+|proszę\s+)?(?:add|create|list|show|remind|schedule|start|stop|dodaj|utwórz|stwórz|pokaż|wypisz|przypomnij|zapisz|uruchom|zatrzymaj)\b/i.test(t))return 'fast';
  return 'default';
}
export function selectModel(input,context={},env=process.env){
  const tier=routeTask(input,context);
  const provider=env[`JARVIS_AI_${tier.toUpperCase()}_PROVIDER`]||env.JARVIS_AI_PROVIDER||(env.OPENAI_API_KEY?'openai':'disabled');
  if(provider==='disabled')throw Object.assign(Error('AI is disabled. Configure an AI provider in server settings.'),{status:503});
  if(!['openai','openrouter'].includes(provider))throw Object.assign(Error('Invalid AI provider configuration.'),{status:503});
  const prefix=provider==='openai'?'OPENAI':'OPENROUTER';
  const model=env[`${prefix}_${tier.toUpperCase()}_MODEL`]||env[`${prefix}_DEFAULT_MODEL`]||env[`${prefix}_MODEL`];
  const key=env[`${prefix}_API_KEY`];
  if(!key||!model||model.length>160||!/^[-a-zA-Z0-9._:/]+$/.test(model)||model==='openrouter/auto')throw Object.assign(Error('Configure an explicit model ID and server-side API key.'),{status:503});
  return {provider,tier,model,key};
}
export function boundedPayload(input,context){
  const raw=JSON.stringify(context);
  return JSON.stringify({message:input,context:raw.length<=24000?context:{truncated:true,excerpt:raw.slice(0,24000)}});
}
export async function requestPlan({route,instructions,input,context,schema}){
  const payload=boundedPayload(input,context);
  const common={method:'POST',headers:{Authorization:`Bearer ${route.key}`,'Content-Type':'application/json'},signal:AbortSignal.timeout(45000)};
  let response;
  if(route.provider==='openrouter'){
    response=await fetch('https://openrouter.ai/api/v1/chat/completions',{...common,body:JSON.stringify({model:route.model,messages:[{role:'system',content:instructions},{role:'user',content:payload}],response_format:{type:'json_schema',json_schema:{name:'jarvis_plan',strict:true,schema}},provider:{require_parameters:true,data_collection:'deny',...(process.env.OPENROUTER_REQUIRE_ZDR==='true'?{zdr:true}:{})},max_tokens:2500,stream:false})});
  }else{
    response=await fetch('https://api.openai.com/v1/responses',{...common,body:JSON.stringify({model:route.model,store:false,instructions,input:payload,text:{format:{type:'json_schema',name:'jarvis_plan',strict:true,schema}},max_output_tokens:2500})});
  }
  if(!response.ok)throw Object.assign(Error(`AI provider request failed (${response.status}). Check credits, model ID and provider policy.`),{status:502});
  const data=await response.json();
  const raw=route.provider==='openrouter'?data.choices?.[0]?.message?.content:data.output?.flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('');
  let plan;try{plan=JSON.parse(raw||'null')}catch{throw Object.assign(Error('AI returned an invalid response.'),{status:502})}
  const usage=data.usage||{};
  return {plan,meta:{provider:route.provider,tier:route.tier,model:typeof data.model==='string'?data.model.slice(0,160):route.model,inputTokens:Number(usage.input_tokens??usage.prompt_tokens??0)||0,outputTokens:Number(usage.output_tokens??usage.completion_tokens??0)||0}};
}
