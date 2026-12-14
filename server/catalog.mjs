// Owner-only. Aggregate catalog health, never expose tool names, URLs or skills.
export async function catalog(url,key){
 const checked=Date.now();
 const items=await Promise.all(['toolsets','skills'].map(async name=>{
  try{
   const response=await fetch(url.replace(/\/$/,'')+'/v1/'+name,{
    headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.timeout(4500)});
   if(!response.ok){await response.body?.cancel();return {name,state:response.status===401?'Authorization failed':'Unavailable'};}
   let bytes=0;
   const parts=[];
   for await(const part of response.body){
    bytes+=part.length;
    if(bytes>1048576)throw Error();
    parts.push(part);
   }
   const {data}=JSON.parse(Buffer.concat(parts).toString('utf8'));
   if(!Array.isArray(data))throw Error();
   return {name,state:'Catalog verified',count:data.length,
    ...(name==='toolsets'?{enabled:data.filter(t=>t.enabled===true).length}:{} )};
  }catch{return {name,state:'Unavailable'};}
 }));
 return {checked,items};
}
