import test from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {io} from 'socket.io-client';
const delay=m=>new Promise(r=>setTimeout(r,m));const emit=(s,e,...args)=>new Promise((resolve,reject)=>s.timeout(3000).emit(e,...args,(err,r)=>err?reject(err):resolve(r)));
const waitState=(s,fn)=>new Promise((resolve,reject)=>{let t=setTimeout(()=>{s.off('state',cb);reject(new Error('State timeout'));},3000);const cb=st=>{if(fn(st)){clearTimeout(t);s.off('state',cb);resolve(st);}};s.on('state',cb);});
test('guest and computer matches, capacity, host transfer, private practice and lobby reset',async()=>{
 const port=18912,base='http://127.0.0.1:'+port,child=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port)},stdio:'ignore'}),sockets=[];
 async function client(){let s=io(base,{transports:['websocket'],forceNew:true});sockets.push(s);await new Promise((resolve,reject)=>{s.once('connect',resolve);s.once('connect_error',reject);});return s;}
 try{
 for(let i=0;i<50;i++){try{if((await fetch(base+'/healthz')).ok)break;}catch{}await delay(60);}
 const a=await client(),b=await client(),c=await client();
 assert((await emit(a,'join',{name:'Jarrett'})).ok);
 assert.equal((await emit(b,'join',{name:'jarrett',guest:true})).ok,false);
 assert.equal((await emit(b,'join',{name:'<script>',guest:true})).ok,false);
 a.emit('settings',{botCount:7,difficulty:'gentle'});await waitState(a,s=>s.players.length===8);
 assert((await emit(b,'join',{name:'Vicki',guest:true})).ok);
 let st=await waitState(a,s=>s.players.some(p=>p.name==='Vicki'));assert.equal(st.players.length,8);assert.equal(st.players.filter(p=>p.bot).length,6);
 assert.equal((await emit(c,'join',{name:'vicki',guest:true})).ok,false);
 b.emit('settings',{botCount:0});await delay(80);assert.equal((await (await fetch(base+'/healthz')).json()).computers,6);
 a.emit('leave');await waitState(b,s=>!s.players.some(p=>p.name==='Jarrett'));b.emit('settings',{botCount:2});await waitState(b,s=>s.players.length===3);
 b.emit('ready');await waitState(b,s=>s.players.find(p=>p.name==='Vicki').ready);assert((await emit(b,'start')).ok);st=await waitState(b,s=>s.phase==='playing');assert.equal(st.players.filter(p=>p.bot).length,2);
 assert.equal((await emit(c,'join',{name:'Cade',guest:true})).ok,false);
 assert((await emit(c,'join',{name:'Cade',guest:true,practice:true})).ok);st=await waitState(c,s=>s.targets.length===3);assert.equal(st.players.length,1);
 b.emit('leave');await delay(150);assert.deepEqual(await (await fetch(base+'/healthz')).json(),{ok:true,players:0,computers:0});
 }finally{sockets.forEach(s=>s.disconnect());child.kill();}
});
