import {NAMES,COLORS,WEAPONS,SPAWNS,STATIONS,TARGETS,clamp,dist,move,wallRay,boxRay,direction,visible,EYE,LIMIT} from './public/world.js';
import {driveBot} from './bots.js';
export const MAX_PLAYERS=8;
export const DEFAULT={speed:.6,health:200,goal:10,radar:'always',difficulty:'gentle'};
const rand=(a,b)=>a+Math.random()*(b-a);
const ammos=()=>WEAPONS.map(w=>Number.isFinite(w.ammo)?w.ammo:-1);
export class Arena {
 constructor(practice=false){this.practice=practice;this.players=new Map();this.phase=practice?'playing':'lobby';this.settings={...DEFAULT};this.bullets=[];this.events=[];this.elapsed=0;this.winner=null;this.targets=practice?TARGETS.map(t=>({...t,hp:100})):[];this.bseq=0;}
 add(id,name,bot=false){const p={id,name,bot,x:0,z:0,yaw:0,pitch:0,hp:this.settings.health,ammo:ammos(),weapon:1,score:0,deaths:0,shots:0,hits:0,damage:0,ready:bot,shield:0,respawn:0,cooldown:0,assist:.18,move:false,moveForward:0,moveStrafe:0,fire:false,autoFire:false,charging:null};this.players.set(id,p);this.spawn(p);return p;}
 spawn(p){
 const others=[...this.players.values()].filter(q=>q.id!==p.id&&q.hp>0);
 const options=SPAWNS.map(([x,z])=>({x,z})).sort((a,b)=>(Math.min(100,...others.map(q=>dist(b,q)))-Math.min(100,...others.map(q=>dist(a,q)))));
 const best=options[Math.floor(Math.random()*Math.min(2,options.length))];
 Object.assign(p,best,{yaw:Math.atan2(-best.x,best.z),pitch:0,hp:this.settings.health,ammo:ammos(),shield:3,respawn:0,cooldown:0,fire:false,move:false,moveForward:0,moveStrafe:0,autoFire:false,brain:null,charging:null});p.spawnId=(p.spawnId||0)+1;
 }
 get humans(){return [...this.players.values()].filter(p=>!p.bot);}
 get host(){return this.humans.find(p=>p.connected!==false)?.id||null;}
 get botCount(){return this.players.size-this.humans.length;}
 setBots(n){if(this.practice||this.phase!=='lobby'||!Number.isInteger(n))return; n=clamp(n,0,Math.min(7,MAX_PLAYERS-this.humans.length));for(let i=7;i>n;i--)this.players.delete('bot-'+i);for(let i=1;i<=n;i++)if(!this.players.has('bot-'+i))this.add('bot-'+i,'Computer '+i,true);}
 remove(id){this.players.delete(id);this.bullets=this.bullets.filter(b=>b.owner!==id);if(!this.humans.length){this.players.clear();this.settings={...DEFAULT};this.reset();}else if(!this.practice&&this.phase==='playing'&&this.players.size<2){this.reset();this.events.push({type:'notice',text:'A player left. Return to the lobby.'});}}
 reset(){this.phase=this.practice?'playing':'lobby';this.elapsed=0;this.winner=null;this.bullets=[];for(const p of this.players.values()){Object.assign(p,{ready:p.bot,score:0,deaths:0,shots:0,hits:0,damage:0});this.spawn(p);}}
 configure(s){if(this.phase==='playing'&&!this.practice)return;this.settings={speed:[.4,.6,.8,1].includes(s.speed)?s.speed:this.settings.speed,health:[100,200,300].includes(s.health)?s.health:this.settings.health,goal:[5,10,15].includes(s.goal)?s.goal:this.settings.goal,radar:['always','periodic','off'].includes(s.radar)?s.radar:this.settings.radar,difficulty:['gentle','standard','challenging'].includes(s.difficulty)?s.difficulty:this.settings.difficulty};}
 start(){if(this.phase!=='lobby'||!this.humans.length||this.players.size<2||!this.humans.every(p=>p.ready&&p.connected!==false))return false;this.reset();this.phase='playing';this.events.push({type:'notice',text:'Island Showdown! First to '+this.settings.goal+' wins.'});return true;}
 input(p,s){ if(!p||!s)return;
 if(Number.isFinite(s.yaw))p.yaw=((s.yaw%(Math.PI*2))+Math.PI*2)%(Math.PI*2);
 if(Number.isFinite(s.pitch))p.pitch=clamp(s.pitch,-1.05,1.05);
 if(Number.isInteger(s.weapon))p.weapon=clamp(s.weapon,0,WEAPONS.length-1);
 let f=Number.isFinite(s.moveForward)?clamp(s.moveForward,-1,1):(s.move===true?1:0),strafe=Number.isFinite(s.moveStrafe)?clamp(s.moveStrafe,-1,1):0;
 const norm=Math.max(1,Math.hypot(f,strafe));p.moveForward=f/norm;p.moveStrafe=strafe/norm;p.move=!!(f||strafe);p.fire=s.fire===true;p.autoFire=s.autoFire===true;
 if(Number.isFinite(s.assist))p.assist=clamp(s.assist,0,.32);
 p.lastInput=Date.now();
 }
 chooseAim(p,assist=p.assist){
 const raw=direction(p.yaw,p.pitch),origin={x:p.x,y:EYE,z:p.z};
 let best=null,bestAngle=Infinity;
 for(const q of [...this.players.values(),...this.targets]){
 if(q.id===p.id||q.hp<=0||q.shield>0)continue;
 const dx=q.x-p.x,dz=q.z-p.z,dy=1.25-EYE,len=Math.hypot(dx,dy,dz);if(len<.1||len>50)continue;
 const v={x:dx/len,y:dy/len,z:dz/len};
 const angle=Math.acos(clamp(v.x*raw.x+v.y*raw.y+v.z*raw.z,-1,1));
 if(angle<=assist&&angle<bestAngle&&!wallRay(origin,v,len)){best=v;bestAngle=angle;}
 }
 return best;
 }
 shoot(p){
 const w=WEAPONS[p.weapon];if(p.ammo[p.weapon]===0){p.weapon=0;return;}if(p.ammo[p.weapon]>0)p.ammo[p.weapon]--;
 p.cooldown=w.delay;p.shots++;const chosen=this.chooseAim(p);
 const base=chosen||direction(p.yaw,p.pitch);const yaw=Math.atan2(base.x,-base.z),pitch=Math.asin(base.y);
 for(let i=0;i<w.pellets;i++){const d=direction(yaw+rand(-w.spread,w.spread),pitch+rand(-w.spread,w.spread));
 this.bullets.push({id:++this.bseq,owner:p.id,weapon:p.weapon,x:p.x,y:EYE,z:p.z,d,range:w.range,bounces:w.bounce||0});}
 this.events.push({type:'fire',id:p.id,weapon:p.weapon,x:p.x,z:p.z});
 }
 damage(b,q,amount){
 const p=this.players.get(b.owner);if(!p||q.id===b.owner||q.hp<=0||q.shield>0)return;
 q.hp=Math.max(0,q.hp-amount);p.hits++;p.damage+=amount;this.events.push({type:'hit',from:p.id,to:q.id,x:q.x,z:q.z});
 if(q.hp===0){
  if(this.targets.includes(q)){q.hp=100;p.score++;this.events.push({type:'notice',text:'Target hit! '+p.score+' cleared.'});return;}
  q.deaths++;q.respawn=5;q.fire=false;q.move=false;p.score++;
  this.events.push({type:'tag',from:p.id,to:q.id,text:p.name+' tagged '+q.name+'!'});
  if(p.score===this.settings.goal-1)this.events.push({type:'notice',text:p.name+' is ONE TAG from victory!'});
  if(!this.practice&&p.score>=this.settings.goal){this.phase='ended';this.winner=p.id;this.events.push({type:'victory',id:p.id,text:p.name+' wins!'});}
 }
 }
 explode(b,directId=null){const w=WEAPONS[b.weapon];if(!w.blast)return;this.events.push({type:'explosion',x:b.x,y:b.y,z:b.z});
 for(const q of [...this.players.values(),...this.targets]){if(q.id===b.owner||q.id===directId||q.hp<=0)continue;const len=Math.hypot(q.x-b.x,1.1-b.y,q.z-b.z);if(len>w.blast)continue;const d={x:(q.x-b.x)/Math.max(.001,len),y:(1.1-b.y)/Math.max(.001,len),z:(q.z-b.z)/Math.max(.001,len)};if(len>.05&&wallRay(b,d,len-.05))continue;this.damage(b,q,Math.round(w.damage*(.55+.45*(1-len/w.blast))));}
 }
 tick(real){
 if(this.phase!=='playing')return;const dt=real*this.settings.speed;this.elapsed+=real;
 for(const p of this.players.values()){
 if(p.respawn>0){p.respawn-=real;if(p.respawn<=0)this.spawn(p);continue;}
 if(p.shield>0)p.shield=Math.max(0,p.shield-real);
 if(p.bot)driveBot(p,this,dt);else if(!p.lastInput||Date.now()-p.lastInput>900){p.move=false;p.moveForward=p.moveStrafe=0;p.fire=false;p.autoFire=false;}
 if(p.move){const d=direction(p.yaw),r=direction(p.yaw+Math.PI/2);move(p,(d.x*p.moveForward+r.x*p.moveStrafe)*dt*7.5,(d.z*p.moveForward+r.z*p.moveStrafe)*dt*7.5);}
 p.cooldown=Math.max(0,p.cooldown-dt);
 const station=STATIONS.find(s=>dist(p,s)<2.5);p.charging=station?.type||null;
 if(station?.type==='health'&&p.hp<this.settings.health)p.hp=Math.min(this.settings.health,p.hp+dt*46);
 if(station?.type==='ammo'){p.refill=(p.refill||0)+dt; if(p.refill>.38){p.refill=0;for(let i=1;i<WEAPONS.length;i++)p.ammo[i]=Math.min(WEAPONS[i].ammo,p.ammo[i]+Math.ceil(WEAPONS[i].ammo*.20));}}
 else p.refill=0;
 if(p.cooldown===0&&(p.fire||(p.autoFire&&this.chooseAim(p,Math.max(.055,p.assist)))))this.shoot(p);
 }
 const kept=[];
 for(const b of this.bullets){
  if(this.phase!=='playing')break;
  const w=WEAPONS[b.weapon],travel=Math.min(b.range,w.speed*dt);let hit=wallRay(b,b.d,travel),victim=null;
  for(const q of [...this.players.values(),...this.targets]){
   if(q.id===b.owner||q.hp<=0||q.shield>0)continue;
   const r=boxRay(b,b.d,{x:q.x,z:q.z,w:1.3,d:1.3,h:2.25},travel);
   if(r&&(!hit||r.t<hit.t)){hit=r;victim=q;}
  }
  const step=hit?hit.t:travel;
  b.x+=b.d.x*step;b.y+=b.d.y*step;b.z+=b.d.z*step;b.range-=step;
  if(victim){if(w.blast){this.damage(b,victim,w.damage);this.explode(b,victim.id);}else this.damage(b,victim,w.damage);continue;}
  if(hit){if(b.bounces>0&&hit.axis&&hit.axis!=='y'){b.d[hit.axis]*=-1;b.bounces--;b.x+=b.d.x*.035;b.z+=b.d.z*.035;kept.push(b);}else{if(w.blast){b.x-=b.d.x*.04;b.y-=b.d.y*.04;b.z-=b.d.z*.04;this.explode(b);}else this.events.push({type:'impact',x:b.x,y:b.y,z:b.z,weapon:b.weapon});}continue;}
  if(b.range>0&&b.y<15&&Math.abs(b.x)<LIMIT+5&&Math.abs(b.z)<LIMIT+5)kept.push(b);
  else if(w.blast)this.explode(b);
 }
 this.bullets=kept.slice(-180);
 }
 snapshot(){return {phase:this.phase,settings:this.settings,elapsed:this.elapsed,winner:this.winner,players:[...this.players.values()].map(({id,name,bot,x,z,yaw,pitch,hp,ammo,weapon,score,deaths,shots,hits,damage,shield,respawn,ready,charging,spawnId})=>({id,name,bot,x,z,yaw,pitch,hp:Math.ceil(hp),ammo,weapon,score,deaths,shots,hits,damage,shield,respawn,ready,charging,spawnId})),bullets:this.bullets.map(({id,owner,weapon,x,y,z,d})=>({id,owner,weapon,x,y,z,d})),targets:this.targets};}
 drain(){const e=this.events;this.events=[];return e;}
}
