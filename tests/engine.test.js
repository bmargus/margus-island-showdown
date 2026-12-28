import test from 'node:test';import assert from 'node:assert/strict';import {Arena} from '../engine.js';import {blocked,BOXES,wallRay,move,WEAPONS} from '../public/world.js';
const game=()=>{const a=new Arena();const p=a.add('b','Brad'),q=a.add('j','Jarrett'),r=a.add('q','Quinn');for(const x of [p,q,r])x.ready=true;assert(a.start());return {a,p,q,r};};
test('three named players, ready gate, settings and all start',()=>{const a=new Arena(),p=a.add('b','Brad'),q=a.add('j','Jarrett');a.configure({speed:.4,health:300,goal:5,radar:'always'});assert.equal(a.start(),false);p.ready=q.ready=true;assert(a.start());assert.equal(p.hp,300);assert.equal(a.settings.speed,.4);assert.equal(a.phase,'playing');});
test('solid cover blocks moving and line of sight',()=>{const b=BOXES.find(x=>x.kind==='container');const p={x:b.x,z:b.z-b.d/2-1};move(p,0,4);assert.equal(blocked(p.x,p.z),false);assert(p.z<b.z-b.d/2);assert(wallRay({x:b.x,y:1.5,z:b.z-6},{x:0,y:0,z:1},12));});
test('continuous projectile tags opponent; respawn restores health',()=>{const {a,p,q,r}=game();Object.assign(p,{x:0,z:6,yaw:0,pitch:0,shield:0,weapon:0});Object.assign(q,{x:0,z:2,hp:25,shield:0});Object.assign(r,{x:35,z:30,shield:0});a.shoot(p);for(let i=0;i<12;i++)a.tick(.025);assert.equal(q.hp,0);assert.equal(p.score,1);for(let i=0;i<210;i++)a.tick(.025);assert.equal(q.hp,200);assert(q.shield>0);});
test('walls stop projectiles before opponent',()=>{const {a,p,q,r}=game();Object.assign(p,{x:-10,z:-11,yaw:Math.PI,pitch:0,shield:0,weapon:0});Object.assign(q,{x:-10,z:-3,shield:0});Object.assign(r,{x:35,z:30,shield:0});a.shoot(p);for(let i=0;i<30;i++)a.tick(.025);assert.equal(q.hp,200);});
test('ammo and health replenish on respective stations',()=>{const {a,p,q}=game();Object.assign(p,{x:0,z:-10,ammo:[-1,0,0,0,0]});Object.assign(q,{x:23,z:20,hp:100});for(let i=0;i<80;i++)a.tick(.025);assert(p.ammo[1]>0);assert(q.hp>100);});
test('practice has stationary targets and no AI',()=>{const a=new Arena(true),p=a.add('b','Brad');assert.equal(a.players.size,1);assert.equal(a.targets.length,3);assert.equal(a.phase,'playing');assert(a.targets.every(t=>t.hp===100));});
test('first to goal ends match and resets scores',()=>{const {a,p,q}=game();p.score=9;q.hp=1;q.shield=0;a.damage({owner:p.id},q,25);assert.equal(a.phase,'ended');assert.equal(a.winner,p.id);a.reset();assert.equal(p.score,0);assert.equal(a.phase,'lobby');});
test('all spawn points clear of collision',()=>{const a=new Arena(true);for(let i=0;i<30;i++){let p=a.add(String(i),'Brad');assert(!blocked(p.x,p.z));}});
test('solo human with computers starts, bots are simulated without network input, and last human leaving clears them',()=>{
 const a=new Arena(),p=a.add('host','Quinn');a.setBots(2);assert.equal(a.botCount,2);assert.equal(a.host,p.id);assert.equal(a.start(),false);p.ready=true;assert(a.start());
 const bots=[...a.players.values()].filter(q=>q.bot),before=bots.map(q=>({x:q.x,z:q.z}));for(let i=0;i<1600;i++){a.tick(.025);assert(bots.every(q=>!blocked(q.x,q.z)));}assert(bots.some((q,i)=>Math.hypot(q.x-before[i].x,q.z-before[i].z)>1));assert(a.snapshot().players.filter(q=>q.bot).length===2);
 a.remove(p.id);assert.equal(a.players.size,0);assert.equal(a.phase,'lobby');assert.equal(a.botCount,0);
});
test('analog movement is bounded and supports backwards and sideways',()=>{
 const {a,p}=game();Object.assign(p,{x:0,z:10,yaw:0});a.input(p,{moveForward:-99,moveStrafe:99});assert(Math.abs(Math.hypot(p.moveForward,p.moveStrafe)-1)<.00001);let old={x:p.x,z:p.z};a.tick(.1);assert(p.x>old.x&&p.z>old.z);
 a.input(p,{move:true});assert.equal(p.moveForward,1);assert.equal(p.moveStrafe,0);
});
