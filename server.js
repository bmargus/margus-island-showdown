import express from 'express';import {createServer} from 'node:http';import {randomUUID} from 'node:crypto';import {Server} from 'socket.io';import {Arena,MAX_PLAYERS} from './engine.js';import {NAMES} from './public/world.js';
const app=express(), server=createServer(app), io=new Server(server,{maxHttpBufferSize:20000});
app.use(express.static('public',{maxAge:0}));app.use('/vendor/three',express.static('node_modules/three/build'));
app.get('/healthz',(_,res)=>res.json({ok:true,players:arena.humans.length,computers:arena.botCount}));
const arena=new Arena(), sessions=new Map(), connections=new Map(), practices=new Map();
const matchGrace=Number(process.env.RECONNECT_MATCH_MS)||300000,lobbyGrace=Number(process.env.RECONNECT_LOBBY_MS)||60000;
const lobby=()=>({phase:arena.phase,host:arena.host,players:[...arena.players.values()].map(({id,name,ready,bot,connected})=>({id,name,ready:bot||ready,bot,connected:connected!==false})),settings:arena.settings,botCount:arena.botCount,max:MAX_PLAYERS});
const publishLobby=()=>io.emit('lobby',lobby());
const validToken=t=>typeof t==='string'&&/^[a-f0-9]{32,64}$/i.test(t);
function stop(p){if(p){p.move=p.fire=p.autoFire=false;p.moveForward=p.moveStrafe=0;p.lastInput=0;}}
function current(socket){const s=connections.get(socket.id);return s?.socketId===socket.id?s:null;}
function remove(s){if(!s)return;clearTimeout(s.timer);if(s.socketId)connections.delete(s.socketId);sessions.delete(s.token);s.a.remove(s.id);if(s.a.practice)practices.delete(s.id);publishLobby();}
function expire(s){
 if(s.socketId)return;
 const grace=s.a.phase==='lobby'?lobbyGrace:matchGrace;
 const remaining=grace-(Date.now()-s.offlineAt);
 if(remaining>0){s.timer=setTimeout(()=>expire(s),remaining);return;}
 remove(s);
}
function attach(socket,s){
 const other=current(socket);if(other&&other!==s)remove(other);
 if(s.socketId&&s.socketId!==socket.id){
  const old=io.sockets.sockets.get(s.socketId);connections.delete(s.socketId);
  old?.emit('sessionReplaced');
 }
 clearTimeout(s.timer);s.socketId=socket.id;s.offlineAt=0;connections.set(socket.id,s);
 const p=s.a.players.get(s.id);p.connected=true;stop(p);
 return {ok:true,id:s.id,token:s.token,state:s.a.snapshot()};
}
function validName(data){
 if(typeof data?.name!=='string')return null;
 const name=data.name.trim().replace(/\s+/g,' ');
 if(data.guest===true){if(name.length<1||name.length>24||!/^\p{L}[\p{L}\p{M}\p{N} .’'_-]*$/u.test(name)||NAMES.some(n=>n.toLowerCase()===name.toLowerCase())||/^computer(?:\s|$)/i.test(name))return null;return name;}
 return NAMES.includes(name)?name:null;
}
io.on('connection',socket=>{
 socket.emit('lobby',lobby());
 socket.on('resume',(data,cb=()=>{})=>{
  if(typeof cb!=='function')return;
  const s=validToken(data?.token)&&sessions.get(data.token);
  if(!s)return cb({ok:false,error:'Your previous session has ended. Choose your name to join again.'});
  cb(attach(socket,s));publishLobby();
 });
 socket.on('join',(data,cb=()=>{})=>{
  if(typeof cb!=='function')return;const name=validName(data);if(!name)return cb({ok:false,error:'Choose a family name or enter a unique guest name (up to 24 letters or numbers).'});
  const existing=validToken(data.token)&&sessions.get(data.token);
  if(existing){
   if(existing.a.players.get(existing.id)?.name!==name||existing.a.practice!==(data.practice===true))return cb({ok:false,error:'This browser already has a game session. Resume it first.'});
   cb(attach(socket,existing));publishLobby();return;
  }
  const old=current(socket);
  if(data.practice!==true){
   if(arena.phase==='playing')return cb({ok:false,error:'A match is in progress. Join when the players return to the lobby.'});
   if(arena.humans.some(p=>p.name.toLowerCase()===name.toLowerCase()&&p.id!==old?.id))return cb({ok:false,error:'That name is already in use.'});
   if(arena.humans.filter(p=>p.id!==old?.id).length>=MAX_PLAYERS)return cb({ok:false,error:'The lobby is full (8 human players).'});
  }
  remove(old);let a=arena;const id=randomUUID(),token=validToken(data.token)?data.token:randomUUID().replaceAll('-','');
  if(data.practice===true){a=new Arena(true);a.configure(data.settings||{});practices.set(id,a);}
  else {if(arena.phase==='ended')arena.reset();if(arena.players.size>=MAX_PLAYERS)arena.setBots(arena.botCount-1);}
  a.add(id,name);const s={id,token,a,socketId:null};sessions.set(token,s);cb(attach(socket,s));publishLobby();
 });
 socket.on('input',input=>{const s=current(socket);if(s)s.a.input(s.a.players.get(s.id),input);});
 socket.on('practiceSettings',settings=>{const s=current(socket);if(s?.a.practice&&settings)s.a.configure(settings);});
 socket.on('settings',settings=>{const s=current(socket);if(s?.a===arena&&settings&&arena.phase==='lobby'&&arena.host===s.id){arena.configure(settings);if(Number.isInteger(settings.botCount))arena.setBots(settings.botCount);for(const p of arena.humans)p.ready=false;publishLobby();}});
 socket.on('ready',()=>{const s=current(socket);if(s?.a===arena&&arena.phase==='lobby'){const p=arena.players.get(s.id);p.ready=!p.ready;publishLobby();}});
 socket.on('start',(cb=()=>{})=>{if(typeof cb!=='function')return;const s=current(socket);if(s?.a!==arena||arena.host!==s.id||!arena.start())cb({ok:false,error:'The host can start when all human players are connected and ready and at least two players (including computers) are present.'});else{cb({ok:true});publishLobby();}});
 socket.on('rematch',()=>{const s=current(socket);if(s?.a===arena&&arena.phase==='ended'){arena.reset();publishLobby();}});
 socket.on('leave',data=>{const s=current(socket)||(validToken(data?.token)&&sessions.get(data.token));if(s&&(!s.socketId||s.socketId===socket.id))remove(s);});
 socket.on('disconnect',()=>{const s=current(socket);if(!s)return;connections.delete(socket.id);s.socketId=null;s.offlineAt=Date.now();const p=s.a.players.get(s.id);p.connected=false;stop(p);if(s.a.phase==='lobby')p.ready=false;expire(s);publishLobby();});
});
let prev=Date.now();setInterval(()=>{const now=Date.now(),dt=Math.min(.075,(now-prev)/1000);prev=now;arena.tick(dt);for(const a of practices.values())a.tick(dt);},1000/40);
setInterval(()=>{for(const a of [arena,...practices.values()]){if(!a.humans.length)continue;const s=a.snapshot(),events=a.drain();for(const player of a.humans){if(player.connected===false)continue;const session=[...connections.values()].find(c=>c.id===player.id);if(!session)continue;io.to(session.socketId).volatile.emit('state',s);if(events.length)io.to(session.socketId).emit('events',events);}}},50);
// Re-evaluate reservations when a match ends or returns to the lobby.
setInterval(()=>{for(const s of sessions.values()){if(!s.socketId){clearTimeout(s.timer);expire(s);}}},1000);
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Margus Island Showdown ready'));
