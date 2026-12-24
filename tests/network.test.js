import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {io} from 'socket.io-client';
const delay=m=>new Promise(r=>setTimeout(r,m));const emit=(s,e,...args)=>new Promise((resolve,reject)=>s.timeout(3000).emit(e,...args,(err,r)=>err?reject(err):resolve(r)));
test('three separate browser clients share match and cannot claim duplicate names',async()=>{const port=18911;const child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port)},stdio:'ignore'});const sockets=[];try{
 for(let i=0;i<50;i++){try{if((await fetch('http://127.0.0.1:'+port+'/healthz')).ok)break;}catch{}await delay(60);}
 for(let i=0;i<4;i++){const s=io('http://127.0.0.1:'+port,{transports:['websocket'],forceNew:true});sockets.push(s);await new Promise((resolve,reject)=>{s.once('connect',resolve);s.once('connect_error',reject);});}
 for(let i=0;i<3;i++)assert((await emit(sockets[i],'join',{name:['Brad','Jarrett','Quinn'][i]})).ok);
 assert.equal((await emit(sockets[3],'join',{name:'Brad'})).ok,false);
 for(let i=0;i<3;i++)sockets[i].emit('ready');
 await delay(120);assert((await emit(sockets[0],'start')).ok);
 const snapshots=await Promise.all(sockets.slice(0,3).map(s=>new Promise(resolve=>s.on('state',st=>{if(st.phase==='playing')resolve(st)}))));
 for(const s of snapshots){assert.equal(s.players.length,3);assert.equal(s.settings.speed,.6);assert(s.players.every(p=>p.score===0));}
 assert((await emit(sockets[3],'join',{name:'Brad',practice:true})).ok);
 const practice=await new Promise(resolve=>sockets[3].once('state',resolve));assert.equal(practice.players.length,1);assert.equal(practice.targets.length,3);
 }finally{sockets.forEach(s=>s.disconnect());child.kill();}});
