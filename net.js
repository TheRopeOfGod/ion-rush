// Connections between the host and the guests of a private room.
//
// A guest tries two routes at once and the first good one carries the race:
//  1. direct: WebRTC through PeerJS. Fastest, but many networks (mobile data, shared or strict routers) block it.
//  2. relay:  small encrypted notes through free public MQTT relays over secure WebSocket. Works wherever websites do.
// Both give the game the same link: send (always arrives, in order), cast (fast, only the newest matters), close.

// All of them carry every message, so a room goes on when one is down. shiftr.io uses the ordinary web port (443), which
// also gets through school and work networks that close all other ports. Its name and password are public and the same for all.
// EMQX limits how much one player may send, so it only gets every other fast message.
const RELAYS=[{url:'wss://public.cloud.shiftr.io/',login:'public'},{url:'wss://broker.hivemq.com:8884/mqtt'},{url:'wss://broker.emqx.io:8084/mqtt',thin:true}]
const ICE=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}]
const DIRECT_FIRST=5000 // how long a guest waits for a direct route before taking the relay
const SILENT=12000 // a link that says nothing for this long is gone
const MOST_LINKS=40

const now=()=>performance.now()
const enc=new TextEncoder(),dec=new TextDecoder()
const token=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>'abcdefghijkmnpqrstuvwxyz23456789'[b&31]).join('')
const glue=(...parts)=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length}return out}

// Browsers slow page timers to one tick a second in a hidden tab. A worker keeps time, so a race goes on when the host looks away.
export function ticker(fn,ms){
 let worker,timer,url,last=0,over=false
 const beat=()=>{const t=now();if(over||t-last<ms*.5)return;last=t;fn()}
 const plain=()=>{worker?.terminate();worker=null;if(!over&&!timer)timer=setInterval(beat,ms)}
 try{
  url=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),'+ms+')'],{type:'text/javascript'}))
  worker=new Worker(url);worker.onmessage=beat;worker.onerror=plain
 }catch{plain()}
 return ()=>{over=true;worker?.terminate();clearInterval(timer);if(url)URL.revokeObjectURL(url)}
}

class Link{
 constructor(){this.open=true;this.heard=now();this.said=0;this.onmessage=this.onclose=()=>{}}
 take(m){this.heard=now();if(this.open&&m&&m.type!=='~')this.onmessage(m)}
 // The other side is gone, or this side is done with it.
 close(){if(!this.open)return;this.open=false;this.end();this.onclose()}
}

class Direct extends Link{
 constructor(c){super();this.kind='direct';this.c=c;c.on('data',m=>this.take(m));c.on('close',()=>this.close());c.on('error',()=>this.close())}
 send(m){this.said=now();if(this.c.open)this.c.send(m)}
 cast(m){this.said=now();if(this.c.open&&!(this.c.dataChannel?.bufferedAmount>64000))this.c.send(m)}
 ping(){this.cast({type:'~'})}
 end(){try{this.c.close()}catch{}}
}

class Relayed extends Link{
 constructor(hub,peer){super();this.kind='relay';this.hub=hub;this.peer=peer;this.out=[];this.sent=this.got=this.fresh=0;this.early=new Map()}
 send(d){const m={k:'d',t:this.peer,n:++this.sent,d,at:now()};this.out.push(m);this.post(m)}
 post({k,t,n,d}){this.said=now();this.hub.publish({k,t,n,d})}
 cast(d){this.said=now();this.hub.publish({k:'u',t:this.peer,n:++this.hub.count,d},true)}
 ping(){this.hub.publish({k:'p',t:this.peer})}
 // Repeat whatever has not been confirmed yet.
 retry(){if(this.out.length>200){this.close();return}for(const m of this.out.slice(0,12))if(now()-m.at>600){m.at=now();this.post(m)}}
 hear(m){
  this.heard=now()
  if(m.k==='a')this.out=this.out.filter(o=>o.n>m.n)
  else if(m.k==='x')this.close()
  else if(m.k==='u'){if(m.n>this.fresh){this.fresh=m.n;this.take(m.d)}}
  else if(m.k==='d'){
   if(m.n>this.got&&this.early.size<200)this.early.set(m.n,m.d)
   while(this.early.has(this.got+1)){const d=this.early.get(++this.got);this.early.delete(this.got);this.take(d)}
   this.hub.publish({k:'a',t:this.peer,n:this.got})
  }
 }
 end(){this.hub.publish({k:'x',t:this.peer});this.hub.links.delete(this.peer)}
}

// One relay: just enough MQTT 3.1.1 to join a topic, send and receive, and come back after a drop.
const text=s=>{const b=enc.encode(s);return glue([b.length>>8,b.length&255],b)}
const packet=(head,...body)=>{const b=glue(...body),size=[];let n=b.length;do{size.push(n%128|(n>127?128:0));n>>=7}while(n);return glue([head],size,b)}
function line({url,login,thin},listen,heard,changed){
 let ws,buf=new Uint8Array(0),up=false,over=false,wait=1000,last=0,timer
 const drop=()=>{if(up){up=false;changed()}if(over)return;clearTimeout(timer);timer=setTimeout(dial,wait*(.7+Math.random()*.6));wait=Math.min(15000,wait*1.7)}
 function dial(){
  if(over)return
  let sock;buf=new Uint8Array(0);last=now()
  try{sock=ws=new WebSocket(url,'mqtt')}catch{drop();return}
  sock.binaryType='arraybuffer'
  sock.onopen=()=>sock.send(packet(0x10,text('MQTT'),[4,login?0xc2:2,0,40],text('ir'+token(14)),...(login?[text(login),text(login)]:[])))
  sock.onmessage=e=>{if(sock!==ws)return;last=now();buf=glue(buf,new Uint8Array(e.data));read(sock)}
  sock.onclose=()=>{if(sock===ws){ws=null;drop()}}
 }
 function read(sock){
  for(;;){
   let n=0,k=1,byte,shift=0
   do{if(k>=buf.length)return;byte=buf[k++];n+=(byte&127)*2**shift;shift+=7}while(byte&128&&shift<28)
   if(n>20000){sock.close();return}
   if(buf.length<k+n)return
   const kind=buf[0]>>4,body=buf.slice(k,k+n);buf=buf.slice(k+n)
   if(kind===2){if(body[1]){sock.close();return}sock.send(packet(0x82,[0,1],text(listen),[0]))}
   else if(kind===9){if(body[2]>2){sock.close();return}up=true;wait=1000;changed()}
   else if(kind===3)heard(body.slice(2+(body[0]<<8|body[1])))
  }
 }
 dial()
 return {
  thin,
  up:()=>up,
  send(topic,bytes){if(up&&ws?.readyState===1&&ws.bufferedAmount<64000)ws.send(packet(0x30,text(topic),bytes))},
  check(){
   if(!ws)return
   if(ws.readyState===1&&up)ws.send(new Uint8Array([0xc0,0]))
   if(now()-last>(up?35000:12000)){const old=ws;ws=null;old.close();drop()}
  },
  end(){over=true;up=false;clearTimeout(timer);try{ws?.close()}catch{}}
 }
}

// Everything one player says and hears through the relays. Notes are encrypted with a key made from the room code.
class Hub{
 constructor(code,host,events){
  this.id=token(12);this.host=host;this.events=events;this.links=new Map();this.lines=[];this.count=this.turn=0;this.upAt=0;this.over=false
  this.start(code).catch(()=>{})
 }
 async start(code){
  const base=await crypto.subtle.importKey('raw',enc.encode(code),'PBKDF2',false,['deriveBits'])
  const bits=new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('ion rush room 2'),iterations:100000},base,384))
  this.key=await crypto.subtle.importKey('raw',bits.slice(0,32),'AES-GCM',false,['encrypt','decrypt'])
  if(this.over)return
  const topic='ion-rush/'+Array.from(bits.slice(32),b=>b.toString(16).padStart(2,'0')).join('')
  this.to=topic+(this.host?'/g':'/h')
  this.lines=RELAYS.map(relay=>line(relay,topic+(this.host?'/h':'/g'),b=>this.hear(b),()=>this.changed()))
 }
 changed(){
  const up=this.lines.some(l=>l.up())
  if(up&&!this.upAt){this.upAt=now();this.events.up?.()}else if(!up)this.upAt=0
 }
 async publish(m,fast=false){
  if(!this.key||!this.upAt)return
  const turn=fast?++this.turn:0,iv=crypto.getRandomValues(new Uint8Array(12))
  const bytes=glue(iv,new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},this.key,enc.encode(JSON.stringify({f:this.id,...m})))))
  for(const l of this.lines)if(!fast||!l.thin||turn%2)l.send(this.to,bytes)
 }
 async hear(bytes){
  if(this.over||bytes.length<29||bytes.length>16000)return
  let m
  try{m=JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},this.key,bytes.slice(12))))}catch{return}
  if(this.over||!m||typeof m.f!=='string'||m.f===this.id||m.t&&m.t!=='*'&&m.t!==this.id)return
  if(m.k==='hi'||m.k==='yo'){this.events.greet(m);return}
  this.links.get(m.f)?.hear(m)
 }
 link(peer){const l=new Relayed(this,peer);this.links.set(peer,l);return l}
 castAll(d){for(const l of this.links.values())l.said=now();this.publish({k:'u',t:'*',n:++this.count,d},true)}
 retry(){for(const l of [...this.links.values()])l.retry()}
 check(){for(const l of this.lines)l.check()}
 end(){this.over=true;for(const l of this.lines)l.end()}
}

// Heartbeats for every link. If this device itself froze for a while, the others get a fresh chance instead of the blame.
function care(hub,links){
 let last=now(),beats=0
 return ticker(()=>{
  const t=now(),froze=t-last>3000;last=t
  hub.retry();if(++beats%4)return
  for(const l of [...links]){
   if(!l.open){links.delete(l);continue}
   if(froze)l.heard=t
   if(t-l.said>900)l.ping()
   if(t-l.heard>SILENT)l.close()
  }
  if(beats%20===0||froze)hub.check()
 },250)
}

const address=code=>'ionrush-v2-'+code
// PeerJS only introduces the players to each other. If its server is away, keep trying quietly: open links and the relay go on.
async function introduce(name,alive,handlers){
 await import('./peerjs.min.js')
 let peer,wait=1000,timer
 const again=()=>{clearTimeout(timer);if(!alive())return;timer=setTimeout(()=>{if(alive())peer.destroyed?begin():peer.disconnected&&peer.reconnect()},wait);wait=Math.min(15000,wait*1.7)}
 const begin=()=>{
  peer=new window.Peer(name,{config:{iceServers:ICE}})
  peer.on('open',()=>{wait=1000;handlers.open?.(peer)})
  peer.on('connection',c=>handlers.connection?.(c))
  peer.on('error',e=>{handlers.error?.(e.type);if(e.type!=='browser-incompatible'&&(peer.destroyed||peer.disconnected))again()})
  peer.on('disconnected',again)
 }
 if(alive())begin()
 return ()=>{clearTimeout(timer);peer?.destroy()}
}

const farewell=400 // time for the last messages to leave
export function openHost(code,{ready,link}){
 let over=false,stopPeer
 const links=new Set(),add=l=>{if(over||links.size>=MOST_LINKS){l.close();return false}links.add(l);link(l);return true}
 const hub=new Hub(code,true,{up:ready,greet(m){
  if(m.k!=='hi')return
  if(hub.links.has(m.f)||add(hub.link(m.f)))hub.publish({k:'yo',t:m.f})
 }})
 introduce(address(code),()=>!over,{open:ready,connection:c=>c.on('open',()=>add(new Direct(c)))}).then(f=>{stopPeer=f;if(over)f()}).catch(()=>{})
 const rest=care(hub,links)
 return {
  reachable:()=>hub.upAt>0,
  castRelay:m=>hub.castAll(m),
  close(){if(over)return;over=true;rest();setTimeout(()=>{for(const l of links)l.close();setTimeout(()=>{hub.end();stopPeer?.()},farewell)},farewell)}
 }
}

export function openGuest(code,{link,missing}){
 let over=false,attempt=0,stopDirect=()=>{},greeting,onYo=()=>{}
 const links=new Set()
 const hub=new Hub(code,false,{greet(m){if(m.k==='yo')onYo(m.f)}})
 function dial(first=false){
  const mine=++attempt,at=now();let done=false,relay,gone=false,hurried=false,stop,late
  const alive=()=>!over&&!done&&mine===attempt
  stopDirect();clearInterval(greeting);clearTimeout(late)
  const win=l=>{
   if(!alive()){l.close();return}
   done=true;clearInterval(greeting);clearTimeout(late)
   if(l!==relay)relay?.close();else stop?.()
   links.add(l);link(l)
  }
  const hurry=()=>{hurried=true;if(relay&&alive())win(relay)}
  stopDirect=()=>stop?.()
  introduce('ionguest-'+token(12),()=>!over&&mine===attempt&&!(done&&relay?.open),{
   open(peer){
    if(!alive())return
    const c=peer.connect(address(code),{reliable:true,serialization:'json'})
    c.on('open',()=>win(new Direct(c)));c.on('error',hurry)
   },
   error(type){if(type==='peer-unavailable')gone=true;hurry()}
  }).then(f=>{stop=f;if(over||mine!==attempt||done&&relay?.open)f()}).catch(hurry)
  late=setTimeout(hurry,DIRECT_FIRST)
  // The relay may know this guest from an earlier try, so each try says hello under a new name.
  hub.id=token(12)
  onYo=host=>{if(!alive()||relay)return;relay=hub.link(host);if(hurried)win(relay)}
  const hello=()=>{
   if(!alive()){clearInterval(greeting);return}
   if(!relay)hub.publish({k:'hi'})
   // The introduction server does not know the room, and neither does anyone on the relays.
   if(first&&gone&&!relay&&(hub.upAt?now()-hub.upAt>7000:now()-at>10000)){clearInterval(greeting);missing()}
  }
  greeting=setInterval(hello,600);hello()
 }
 dial(true)
 const rest=care(hub,links)
 return {
  dial,
  reachable:()=>hub.upAt>0,
  close(){if(over)return;over=true;rest();clearInterval(greeting);setTimeout(()=>{for(const l of links)l.close();setTimeout(()=>{hub.end();stopDirect()},farewell)},farewell)}
 }
}
