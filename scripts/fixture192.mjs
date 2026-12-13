// Protocol fixture only. Exercises the real authenticated API, no model claims.
import {WebSocketServer} from 'ws';
const server=new WebSocketServer({host:'127.0.0.1',port:8790});
server.on('connection',ws=>{
  const send=event=>ws.send(JSON.stringify(event));
  send({type:'ready',rate:24000,voice:'stuart_bell',engine:'pocket_tts',int8:true});
  ws.on('message',(data,binary)=>{
    if(binary)return;
    const {type,id}=JSON.parse(data);
    if(type!=='speak')return;
    for(let seq=0;seq<8;seq++)send({type:'audio',id,seq,pcm:Buffer.alloc(3840).toString('base64')});
    send({type:'end',id});
  });
});
