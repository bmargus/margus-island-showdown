import express from 'express';import {createServer} from 'node:http';import {Server} from 'socket.io';import {Arena} from './engine.js';import {NAMES} from './public/world.js';
const app=express(), server=createServer(app), io=new Server(server,{maxHttpBufferSize:20000});
app.use(express.static('public'));app.use('/vendor/three',express.static('node_modules/three/build'));
app.get('/healthz',(_,res)=>res.json({ok:true,players:arena.players.size}));
const arena=new Arena(), sessions=new Map(), practices=new Map();
const publishLobby=()=>io.emit('lobby',{phase:arena.phase,players:[...arena.players.values()].map(p=>({name:p.name,ready:p.ready})),settings:arena.settings});
function detach(socket){const a=sessions.get(socket.id);if(a){a.remove(socket.id);sessions.delete(socket.id);if(a.practice)practices.delete(socket.id);publishLobby();}}
io.on('connection',socket=>{
 socket.emit('lobby',{phase:arena.phase,players:[...arena.players.values()].map(p=>({name:p.name,ready:p.ready})),settings:arena.settings});
 socket.on('join',(data,cb=()=>{})=>{
 if(typeof cb!=='function')return;if(!data||!NAMES.includes(data.name))return cb({ok:false,error:'Choose a family name.'});
 if(!data.practice&&(arena.phase==='playing'||[...arena.players.values()].some(p=>p.name===data.name&&p.id!==socket.id)))return cb({ok:false,error:'That name is in use or a match is in progress.'});
 detach(socket);let a=arena;
 if(data.practice){a=new Arena(true);a.configure(data.settings||{});practices.set(socket.id,a);}
 else if(arena.phase==='ended')arena.reset();
 a.add(socket.id,data.name);sessions.set(socket.id,a);cb({ok:true,id:socket.id,state:a.snapshot()});publishLobby();
 });
 socket.on('input',s=>{const a=sessions.get(socket.id);if(a)a.input(a.players.get(socket.id),s);});
 socket.on('practiceSettings',s=>{const a=sessions.get(socket.id);if(a?.practice&&s)a.configure(s);});
 socket.on('settings',s=>{const a=sessions.get(socket.id);if(a&&s&&a.phase==='lobby'&&a.players.keys().next().value===socket.id){a.configure(s);for(const p of a.players.values())p.ready=false;publishLobby();}});
 socket.on('ready',()=>{const a=sessions.get(socket.id);if(a===arena&&a.phase==='lobby'){const p=a.players.get(socket.id);p.ready=!p.ready;publishLobby();}});
 socket.on('start',(cb=()=>{})=>{if(typeof cb!=='function')return;const a=sessions.get(socket.id);if(a!==arena||!a.start())cb({ok:false,error:'At least two players must join and mark Ready.'});else{cb({ok:true});publishLobby();}});
 socket.on('rematch',()=>{const a=sessions.get(socket.id);if(a===arena&&a.phase==='ended'){a.reset();publishLobby();}});
 socket.on('leave',()=>detach(socket));socket.on('disconnect',()=>detach(socket));
});
let prev=Date.now();setInterval(()=>{const now=Date.now(),dt=Math.min(.075,(now-prev)/1000);prev=now;arena.tick(dt);for(const a of practices.values())a.tick(dt);},1000/40);
setInterval(()=>{for(const a of [arena,...practices.values()]){if(!a.players.size)continue;const s=a.snapshot(),events=a.drain();for(const id of a.players.keys()){io.to(id).volatile.emit('state',s);if(events.length)io.to(id).emit('events',events);}}},50);
server.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Margus Island Showdown ready'));
