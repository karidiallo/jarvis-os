import {WebSocketServer, WebSocket} from 'ws';
import {ownsVoice} from './voice.mjs';

export function attachRealtime(server,{origins,authenticate,url}){
  if(!['ws://realtime:8790','ws://127.0.0.1:8790'].includes(url))throw Error('Invalid realtime endpoint');
  const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
  server.on('upgrade',(req,socket,head)=>{
    if(req.url!=='/api/voice/live'||!origins.has(req.headers.origin)||wss.clients.size>=8)
      return socket.destroy();
    wss.handleUpgrade(req,socket,head,client=>{
      let worker,session,uid,checking=false,last=Date.now(),credit=32;
      const close=(code=1011)=>{
        clearInterval(check);
        clearTimeout(deadline);
        client.close(code);
        worker?.close();
      };
      const deadline=setTimeout(()=>close(1008),6000);
      const check=setInterval(async()=>{
        if(checking||!ownsVoice(uid,session))return close(1008);
        checking=true;
        try{if((await authenticate(req))?.id!==uid)close(1008)}
        catch{close()}
        finally{checking=false}
      },10000);
      client.on('close',()=>close(1000)).on('error',()=>close());
      client.once('message',async(data,binary)=>{
        try{
          if(binary)return close(1008);
          session=JSON.parse(data).session;
          uid=(await authenticate(req))?.id;
          if(client.readyState!==1||!ownsVoice(uid,session))return close(1008);
          worker=new WebSocket(url,{maxPayload:65536,perMessageDeflate:false,handshakeTimeout:4000});
          worker.on('error',()=>close()).on('close',code=>close(code===1013?1013:1011));
          worker.on('open',()=>clearTimeout(deadline));
          worker.on('message',(buf,isBinary)=>{
            if(client.bufferedAmount>131072)return close(1013);
            client.send(buf,{binary:isBinary});
          });
          client.on('message',(buf,isBinary)=>{
            const now=Date.now();
            credit=Math.min(32,credit+(now-last)*0.04)-1;
            last=now;
            if(credit<0||worker.readyState!==1||worker.bufferedAmount>65536)return close(1013);
            if(!ownsVoice(uid,session)||(isBinary&&buf.length!==2048))return close(1008);
            worker.send(buf,{binary:isBinary});
          });
        }catch{close(1008)}
      });
    });
  });
}
