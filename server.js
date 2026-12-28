import express from 'express';import {createServer} from 'node:http';import {Server} from 'socket.io';import {Arena,MAX_PLAYERS} from './engine.js';import {NAMES} from './public/world.js';
const app=express(), server=createServer(app), io=new Server(server,{maxHttpBufferSize:20000});
app.use(express.static('public'));app.use('/vendor/three',express.static('node_modules/three/build'));
app.get('/healthz',(_,res)=>res.json({ok:true,players:arena.humans.length,computers:arena.botCount}));
const arena=new Arena(), sessions=new Map(), practices=new Map();
const lobby=()=>({phase:arena.phase,host:arena.host,players:[...arena.players.values()].map(({id,name,ready,bot})=>({id,name,ready:bot||ready,bot})),settings:arena.settings,botCount:arena.botCount,max:MAX_PLAYERS});
const publishLobby=()=>io.emit('lobby',lobby());
function detach(socket){const a=sessions.get(socket.id);if(a){a.remove(socket.id);sessions.delete(socket.id);if(a.practice)practices.delete(socket.id);publishLobby();}}
function validName(data){
 if(typeof data?.name!=='string')return null;
 const name=data.name.trim().replace(/\s+/g,' ');
 if(data.guest===true){if(name.length<1||name.length>24||!/^\p{L}[\p{L}\p{M}\p{N} .’'_-]*$/u.test(name)||NAMES.some(n=>n.toLowerCase()===name.toLowerCase())||/^computer(?:\s|$)/i.test(name))return null;return name;}
 return NAMES.includes(name)?name:null;
}
io.on('connection',socket=>{
 socket.emit('lobby',lobby());
 socket.on('join',(data,cb=()=>{})=>{
 if(typeof cb!=='function')return;const name=validName(data);if(!name)return cb({ok:false,error:'Choose a family name or enter a unique guest name (up to 24 letters or numbers).'});
 if(data.practice!==true){
  if(arena.phase==='playing')return cb({ok:false,error:'A match is in progress. Join when the players return to the lobby.'});
  if(arena.humans.some(p=>p.name.toLowerCase()===name.toLowerCase()&&p.id!==socket.id))return cb({ok:false,error:'That name is already in use.'});
  if(arena.humans.filter(p=>p.id!==socket.id).length>=MAX_PLAYERS)return cb({ok:false,error:'The lobby is full (8 human players).'});
 }
 detach(socket);let a=arena;
 if(data.practice===true){a=new Arena(true);a.configure(data.settings||{});practices.set(socket.id,a);}
 else {if(arena.phase==='ended')arena.reset();if(arena.players.size>=MAX_PLAYERS)arena.setBots(arena.botCount-1);}
 a.add(socket.id,name);sessions.set(socket.id,a);cb({ok:true,id:socket.id,state:a.snapshot()});publishLobby();
 });
 socket.on('input',s=>{const a=sessions.get(socket.id);if(a)a.input(a.players.get(socket.id),s);});
 socket.on('practiceSettings',s=>{const a=sessions.get(socket.id);if(a?.practice&&s)a.configure(s);});
 socket.on('settings',s=>{const a=sessions.get(socket.id);if(a===arena&&s&&a.phase==='lobby'&&a.host===socket.id){a.configure(s);if(Number.isInteger(s.botCount))a.setBots(s.botCount);for(const p of a.humans)p.ready=false;publishLobby();}});
 socket.on('ready',()=>{const a=sessions.get(socket.id);if(a===arena&&a.phase==='lobby'){const p=a.players.get(socket.id);p.ready=!p.ready;publishLobby();}});
 socket.on('start',(cb=()=>{})=>{if(typeof cb!=='function')return;const a=sessions.get(socket.id);if(a!==arena||a.host!==socket.id||!a.start())cb({ok:false,error:'The host can start when all human players are ready and at least two players (including computers) are present.'});else{cb({ok:true});publishLobby();}});
 socket.on('rematch',()=>{const a=sessions.get(socket.id);if(a===arena&&a.phase==='ended'){a.reset();publishLobby();}});
 socket.on('leave',()=>detach(socket));socket.on('disconnect',()=>detach(socket));
});
let prev=Date.now();setInterval(()=>{const now=Date.now(),dt=Math.min(.075,(now-prev)/1000);prev=now;arena.tick(dt);for(const a of practices.values())a.tick(dt);},1000/40);
setInterval(()=>{for(const a of [arena,...practices.values()]){if(!a.humans.length)continue;const s=a.snapshot(),events=a.drain();for(const {id} of a.humans){io.to(id).volatile.emit('state',s);if(events.length)io.to(id).emit('events',events);}}},50);
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Margus Island Showdown ready'));
