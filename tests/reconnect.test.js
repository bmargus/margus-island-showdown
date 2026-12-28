import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {io} from 'socket.io-client';
const delay=m=>new Promise(r=>setTimeout(r,m));
const emit=(s,e,...args)=>new Promise((resolve,reject)=>s.timeout(3000).emit(e,...args,(err,r)=>err?reject(err):resolve(r)));
const waitState=(s,fn)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>{s.off('state',cb);reject(new Error('State timeout'));},3000);function cb(st){if(fn(st)){clearTimeout(timer);s.off('state',cb);resolve(st);}}s.on('state',cb);});
test('refresh, dropped connection, stale socket replacement, practice and expiry',async()=>{
 const port=18913,base='http://127.0.0.1:'+port,child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),RECONNECT_MATCH_MS:'2500',RECONNECT_LOBBY_MS:'300'},stdio:'ignore'}),sockets=[];
 async function client(){const s=io(base,{transports:['websocket'],forceNew:true,reconnection:false});sockets.push(s);await new Promise((r,j)=>{s.once('connect',r);s.once('connect_error',j);});return s;}
 try{
  for(let i=0;i<50;i++){try{if((await fetch(base+'/healthz')).ok)break;}catch{}await delay(60);}
  const a=await client(),b=await client(),intruder=await client();
  const one=await emit(a,'join',{name:'Brad'}),two=await emit(b,'join',{name:'Quinn'});assert(one.ok&&two.ok);
  a.emit('ready');b.emit('ready');await waitState(a,s=>s.players.every(p=>p.ready));assert((await emit(a,'start')).ok);
  await waitState(b,s=>s.phase==='playing');
  a.emit('input',{yaw:1,pitch:.15,weapon:0,fire:true});await waitState(b,s=>s.players.find(p=>p.id===one.id).shots>0);
  const before=(await waitState(b,s=>s.phase==='playing')).players.find(p=>p.id===one.id);
  a.disconnect();await delay(120);
  assert.equal((await emit(intruder,'join',{name:'Brad'})).ok,false);
  assert.equal((await emit(intruder,'resume',{token:'0'.repeat(48)})).ok,false);
  const a2=await client(),resumed=await emit(a2,'resume',{token:one.token});
  assert(resumed.ok);assert.equal(resumed.id,one.id);assert.equal(resumed.state.phase,'playing');
  const restored=resumed.state.players.find(p=>p.id===one.id);
  assert.equal(restored.x,before.x);assert.equal(restored.z,before.z);assert.equal(restored.hp,before.hp);assert.equal(restored.score,before.score);assert(restored.shots>=before.shots);
  assert(resumed.state.players.some(p=>p.id===two.id));
  // A reload can arrive before the previous connection has timed out.
  const a3=await client(),replaced=new Promise(r=>a2.once('sessionReplaced',r));
  assert.equal((await emit(a3,'resume',{token:one.token})).id,one.id);await replaced;
  a2.emit('leave');a2.emit('input',{yaw:3,moveForward:1,fire:true});
  const st=await waitState(a3,s=>s.phase==='playing');assert.equal(st.players.length,2);assert.equal(st.players.find(p=>p.id===one.id).yaw,1);
  a3.disconnect();await waitState(b,s=>s.phase==='lobby'&&s.players.length===1);
  assert.equal((await emit(intruder,'resume',{token:one.token})).ok,false);
  b.emit('leave');await delay(100);
  const practice=await emit(intruder,'join',{name:'Jarrett',practice:true});assert(practice.ok);intruder.disconnect();
  const c=await client(),p=await emit(c,'resume',{token:practice.token});assert(p.ok&&p.state.targets.length===3&&p.id===practice.id);c.emit('leave');
  const d=await client();const lobby=await emit(d,'join',{name:'Quinn'});assert(lobby.ok);d.disconnect();await delay(500);
  const e=await client();assert.equal((await emit(e,'resume',{token:lobby.token})).ok,false);assert((await emit(e,'join',{name:'Quinn'})).ok);
 }finally{sockets.forEach(s=>s.disconnect());child.kill();}
});
