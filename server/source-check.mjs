import {lookup} from 'node:dns/promises';
import {get} from 'node:https';
import {BlockList,isIPv4} from 'node:net';
import {createHash} from 'node:crypto';

// Only the two reviewed catalog entries can reach this adapter. No redirects,
// browser, cookies, custom headers, user-supplied paths or response text.
const blocked=new BlockList();
for(const cidr of ['0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16',
 '172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16','198.18.0.0/15',
 '198.51.100.0/24','203.0.113.0/24','224.0.0.0/4','240.0.0.0/4']){
 const [ip,bits]=cidr.split('/');
 blocked.addSubnet(ip,Number(bits));
}
export const publicAddress=ip=>isIPv4(ip)&&!blocked.check(ip);
let active=false;
const cooldown=new Map();
export async function inspectSource(url,cancellation){
 if(!['https://community-landscape.com/','https://www.happygreenservices.com/hum','https://www.e-lectricians.com/'].includes(url))
  throw Object.assign(Error('Only reviewed sources can be checked'),{status:400});
 if(active||Date.now()<(cooldown.get(url)||0))throw Object.assign(Error('Source check busy or cooling down. Retry in a minute.'),{status:429});
 active=true;
 cooldown.set(url,Date.now()+60000);
 const start=Date.now(),controller=new AbortController();
 let timer;
 try{
  const result=await Promise.race([
   new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error());},8000);}),
   read(url,cancellation?AbortSignal.any([controller.signal,cancellation]):controller.signal)
  ]);
  return {...result,at:Date.now(),ms:Date.now()-start};
 }catch{
  return {at:Date.now(),ms:Date.now()-start,error:'Check incomplete. No availability conclusion.'};
 }finally{clearTimeout(timer);active=false;}
}
async function read(url,signal){
 const {address}=await lookup(new URL(url).hostname,{family:4});
 if(signal.aborted||!publicAddress(address))throw Error();
 return new Promise((resolve,reject)=>{
  const req=get(url,{agent:false,signal,family:4,autoSelectFamily:false,
   lookup:(_host,_opts,cb)=>cb(null,address,4),
   headers:{'user-agent':'JarvisEvidence/1.0',accept:'text/html','accept-encoding':'identity'}},res=>{
    const status=res.statusCode;
    res.on('error',reject);
    if(status!==200||!/^text\/html\b/i.test(res.headers['content-type']||'')||res.headers['content-encoding']){
     resolve({status,scanned:false});res.destroy();return;
    }
    const chunks=[];
    let size=0;
    res.on('data',chunk=>{
     size+=chunk.length;
     if(size>1048576){reject(Error());res.destroy();return;}
     chunks.push(chunk);
    });
    res.on('end',()=>{
     const body=Buffer.concat(chunks),html=body.toString('utf8');
     resolve({status,scanned:true,size,sha256:createHash('sha256').update(body).digest('hex'),
      notice:/under construction/i.test(html),viewport:/<meta\b[^>]{0,512}\bname\s*=\s*["']viewport["']/i.test(html)});
    });
  });
  req.on('error',reject);
 });
}
