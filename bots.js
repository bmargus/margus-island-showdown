import {blocked,dist,clamp,visible} from './public/world.js';
// A coarse walkable grid and shortest routes around the island's structures.
const grid=[],step=2.5;
for(let x=-35;x<=35;x+=step)for(let z=-35;z<=35;z+=step)if(!blocked(x,z,.8))grid.push({x,z});
const key=(x,z)=>x+','+z,lookup=new Map(grid.map((p,i)=>[key(p.x,p.z),i]));
const links=grid.map(p=>[[step,0],[-step,0],[0,step],[0,-step]].filter(([dx,dz])=>[.25,.5,.75].every(t=>!blocked(p.x+dx*t,p.z+dz*t,.7))).map(([dx,dz])=>lookup.get(key(p.x+dx,p.z+dz))).filter(i=>i!==undefined));
function nearest(p){let n=0,best=Infinity;for(let i=0;i<grid.length;i++){const d=dist(p,grid[i]);if(d<best){best=d;n=i;}}return n;}
function path(from,to){let start=nearest(from),end=nearest(to),q=[start],prev=new Map([[start,-1]]);for(let i=0;i<q.length;i++){let n=q[i];if(n===end)break;for(let nx of links[n])if(!prev.has(nx)){prev.set(nx,n);q.push(nx);}}if(!prev.has(end))return [];let route=[];for(let n=end;n!==-1;n=prev.get(n))route.push(grid[n]);return route.reverse();}
const levels={gentle:{speed:.42,turn:1.3,range:14,error:.21,delay:1.5,fire:.45},standard:{speed:.69,turn:2.0,range:23,error:.105,delay:.75,fire:.7},challenging:{speed:.91,turn:2.8,range:30,error:.05,delay:.35,fire:.88}};
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const facing=(p,q)=>Math.atan2(q.x-p.x,-(q.z-p.z));
export function driveBot(p,arena,dt){
 const d=levels[arena.settings.difficulty]||levels.gentle;
 const brain=p.brain??=( {think:0,route:[],target:null,aimError:0,reaction:0} );
 brain.think-=dt;brain.reaction-=dt;
 if(brain.think<=0){
  brain.think=.35+Math.random()*.3;
  const choices=[...arena.players.values()].filter(q=>q.id!==p.id&&q.hp>0&&q.shield<=0&&dist(p,q)<d.range&&visible(p,q)).sort((a,b)=>dist(p,a)-dist(p,b));
  const target=choices[0]||null;
  if(target?.id!==brain.target){brain.reaction=d.delay;brain.target=target?.id||null;}
  brain.aimError=(Math.random()*2-1)*d.error;
  if(!target&&(!brain.route.length||brain.stuck>1)){brain.route=path(p,grid[Math.floor(Math.random()*grid.length)]);brain.stuck=0;}
 }
 const target=arena.players.get(brain.target);
 const seen=target&&target.hp>0&&target.shield<=0&&visible(p,target)&&dist(p,target)<d.range;
 while(brain.route.length&&dist(p,brain.route[0])<1.3)brain.route.shift();
 const goal=seen?target:brain.route[0];
 const desired=goal?facing(p,goal)+(seen?brain.aimError:0):p.yaw;
 p.yaw+=clamp(angle(p.yaw,desired),-d.turn*dt,d.turn*dt);
 p.pitch=seen?-.04:0;
 p.moveForward=goal&&Math.abs(angle(p.yaw,desired))<.85&&(!seen||dist(p,target)>7)?d.speed:0;
 p.moveStrafe=0;p.move=p.moveForward!==0;
 p.assist=0;p.autoFire=false;
 p.fire=!!(seen&&brain.reaction<=0&&Math.abs(angle(p.yaw,desired))<.11&&Math.random()<d.fire);
 if(p.ammo[p.weapon]===0)p.weapon=0;
 // The next waypoint is discarded if terrain has pinned the bot.
 if(brain.last&&dist(brain.last,p)<.015&&p.move)brain.stuck=(brain.stuck||0)+dt;else brain.stuck=0;
 brain.last={x:p.x,z:p.z};
}
