// Operator-only. Launch a fresh browser without a persistent profile or network.
import {createRequire} from 'node:module';
import {lookup} from 'node:dns/promises';
import {get} from 'node:https';
import {createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import {publicAddress} from '../server/source-check.mjs';
const {chromium}=createRequire(import.meta.url)('../.private/browser/node_modules/playwright-core');
const pages=['https://community-landscape.com/','https://www.happygreenservices.com/hum','https://www.e-lectricians.com/'];
const dir=new URL('../.private/research/',import.meta.url);
await mkdir(dir,{recursive:true});
async function fetchPage(url){
 const {address}=await lookup(new URL(url).hostname,{family:4});
 if(!publicAddress(address))throw Error('Nonpublic address');
 return new Promise((resolve,reject)=>{
  const req=get(url,{agent:false,family:4,autoSelectFamily:false,lookup:(_h,_o,cb)=>cb(null,address,4),
   signal:AbortSignal.timeout(10000),headers:{'user-agent':'JarvisEvidence/1.0','accept-encoding':'identity'}},r=>{
   r.on('error',reject);
   if(r.statusCode!==200||!/^text\/html\b/i.test(r.headers['content-type']||'')||r.headers['content-encoding']){
    r.destroy();reject(Error('Expected uncompressed HTML'));return;
   }
   const chunks=[];let bytes=0;
   r.on('data',chunk=>{
    bytes+=chunk.length;
    if(bytes>1048576){r.destroy();reject(Error('Page exceeds limit'));return;}
    chunks.push(chunk);
   });
   r.once('end',()=>resolve(Buffer.concat(chunks)));
  });
  req.on('error',reject);
 });
}
const hash=data=>createHash('sha256').update(data).digest('hex');
const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true,headless:true,
 args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
try{
 for(const url of pages.filter(u=>!process.argv[2]||new URL(u).hostname===process.argv[2])){
  const host=new URL(url).hostname,body=await fetchPage(url);
  const context=await browser.newContext({javaScriptEnabled:false,offline:true,serviceWorkers:'block',
   acceptDownloads:false,viewport:{width:390,height:844},isMobile:true});
  try{
   const page=await context.newPage();
   page.setDefaultTimeout(7500);
   let served=false;
   await context.route('**/*',route=>{
    if(served||route.request().url()!==url||route.request().resourceType()!=='document')return route.abort();
    served=true;
    return route.fulfill({status:200,body,contentType:'text/html; charset=utf-8',headers:{
     'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; frame-src 'none'"}});
   });
   await page.goto(url,{waitUntil:'domcontentloaded'});
   const info=await page.evaluate(()=>({
    construction:/under construction/i.test(document.body.innerText),
    viewport:!!document.querySelector('meta[name=viewport]'),
    headings:document.querySelectorAll('h1').length,links:document.links.length,
    callLinks:document.querySelectorAll('a[href^="tel:" i]').length,
    forms:document.forms.length,imagesWithoutAlt:document.querySelectorAll('img:not([alt])').length
   }));
   const png=await page.screenshot({animations:'disabled',timeout:6000});
   const result={url,checked:new Date().toISOString(),method:'Offline Chromium · HTML and inline styles only',
    sha256:hash(body),screenshot:hash(png),...info};
   await writeFile(new URL(host+'.png',dir),png);
   await writeFile(new URL(host+'.json',dir),JSON.stringify(result,null,2));
   console.log(JSON.stringify(result));
  }finally{await context.close();}
 }
}finally{await browser.close();}
