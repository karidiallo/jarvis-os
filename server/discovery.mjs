import {lookup} from 'node:dns/promises';
import {get} from 'node:https';
import {publicAddress} from './source-check.mjs';

// Only an explicitly reviewed topic leaves the workspace. No URL from a result is fetched.
async function json(url,signal){
 const {address}=await lookup(url.hostname,{family:4});
 if(signal.aborted||!publicAddress(address))throw Error();
 return new Promise((resolve,reject)=>{
  const req=get(url,{agent:false,signal,family:4,autoSelectFamily:false,lookup:(_,opts,cb)=>cb(null,address,4),
   headers:{'user-agent':'JarvisEvidence/1.0 (https://admin.sitewarrior.eu/)','accept-encoding':'identity',accept:'application/json'}},res=>{
    res.on('error',reject);
    if(res.statusCode!==200||!/^application\/json\b/i.test(res.headers['content-type']||'')||res.headers['content-encoding']){res.destroy();reject(Error());return}
    const parts=[];let size=0;
    res.on('data',b=>{if((size+=b.length)>196608){res.destroy();reject(Error());return}parts.push(b)});
    res.on('end',()=>{try{resolve(JSON.parse(Buffer.concat(parts).toString()))}catch{reject(Error())}});
   });
  req.on('error',reject);
 });
}
export async function discover(topic,signal,read=json){
 const sources=[],failed=[];
 for(const provider of ['Wikipedia','Crossref']){
  signal.throwIfAborted();
  const wiki=provider==='Wikipedia';
  const url=new URL(wiki?'https://en.wikipedia.org/w/api.php':'https://api.crossref.org/works');
  url.search=new URLSearchParams(wiki?{action:'query',list:'search',srsearch:topic,format:'json',srlimit:4,srprop:'size'}:{'query.title':topic,rows:4,select:'title,DOI'});
  try{
   const data=await read(url,AbortSignal.any([signal,AbortSignal.timeout(7500)]));
   const hits=wiki?data.query.search:data.message.items;
   for(const hit of hits.slice(0,4)){
    if(wiki?!Number.isSafeInteger(hit.pageid):!/^10\.\d{4,9}\/[a-z0-9._();:/-]{1,160}$/i.test(hit.DOI))continue;
    const title=wiki?hit.title:hit.title?.[0];
    if(typeof title!=='string'||!title.trim())continue;
    sources.push({provider,at:Date.now(),method:'Search API title match',status:'Metadata only, content unverified',title:title.replace(/\s+/g,' ').slice(0,200),
      url:wiki?'https://en.wikipedia.org/?curid='+hit.pageid:'https://doi.org/'+hit.DOI});
   }
  }catch{failed.push(provider)}
 }
 signal.throwIfAborted();
 if(!sources.length)throw Error('No usable sources');
 return {sources,failed};
}
