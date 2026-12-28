export const NAMES=['Brad','Jarrett','Quinn'];
export const COLORS={Brad:0x42bfff,Jarrett:0xff6468,Quinn:0x64e39c};
export const LIMIT=37, EYE=1.65;
export const WEAPONS=[
 {name:'Laser Pistol',color:0x65eaff,damage:25,ammo:Infinity,delay:.48,speed:55,range:60,spread:0,pellets:1},
 {name:'Plasma Rifle',color:0xffa743,damage:13,ammo:70,delay:.20,speed:38,range:52,spread:.012,pellets:1},
 {name:'Scatter Blaster',color:0xffe65e,damage:14,ammo:24,delay:.72,speed:38,range:23,spread:.12,pellets:6},
 {name:'Rocket Blaster',color:0xff7755,damage:58,ammo:10,delay:1.25,speed:17,range:60,blast:3.5,spread:0,pellets:1},
 {name:'Ricochet Blaster',color:0xce92ff,damage:32,ammo:32,delay:.62,speed:36,range:90,bounce:2,spread:0,pellets:1}
];
// Ground rectangles are shared between the authoritative simulation and renderer.
export const BOXES=[];
const box=(x,z,w,d,h,kind='crate',color=null)=>BOXES.push({x,z,w,d,h,kind,color});
const hut=(x,z,w,d,doorSide,color,label)=>{
 const t=.65, h=3.6, door=3.4;
 if(doorSide==='south'||doorSide==='north'){
  box(x-w/2,z,t,d,h,'wall',color);box(x+w/2,z,t,d,h,'wall',color);
  const front=z+(doorSide==='south'?d/2:-d/2),back=z-(doorSide==='south'?d/2:-d/2);
  box(x,back,w,t,h,'wall',color);
  for(const s of [-1,1])box(x+s*(w+door)/4,front,(w-door)/2,t,h,'wall',color);
 }else{
  box(x,z-d/2,w,t,h,'wall',color);box(x,z+d/2,w,t,h,'wall',color);
  const front=x+(doorSide==='east'?w/2:-w/2),back=x-(doorSide==='east'?w/2:-w/2);
  box(back,z,t,d,h,'wall',color);
  for(const s of [-1,1])box(front,z+s*(d+door)/4,t,(d-door)/2,h,'wall',color);
 }
 return {x,z,w,d,doorSide,color,label};
};
export const HUTS=[
 hut(-22,-20,12,11,'south',0x5f858a,"BRAD’S BUNKER"),
 hut(23,-21,13,10,'south',0xd25846,"JARRETT’S ARMORY"),
 hut(-23,20,13,10,'east',0x36a39d,"VICKI’S TIKI BAR"),
 hut(23,20,12,10,'west',0x447da4,"QUINN’S MARINA")
];
// Cover: spaced apart, with multiple approaches.
for(const [x,z,w,d,h,kind,c] of [
 [-10,-7,5,2.6,2.4,'container',0xe07d43],[10,-7,5,2.6,2.4,'container',0x487d91],
 [-10,8,3,3,1.6,'crate'],[11,8,3,3,1.6,'crate'],[-17,0,2.3,6,2.2,'hedge'],[17,0,2.3,6,2.2,'hedge'],
 [-2,-19,4,3,2.0,'crate'],[3,20,4,3,2.0,'crate'],[-30,0,3,3,2.2,'crate'],[30,0,3,3,2.2,'crate'],
 [-6,29,4,2,1.6,'crate'],[7,-29,3,2,1.6,'crate'],[-8,-25,2,3,1.6,'crate'],[9,25,2,3,1.6,'crate'],
 [-5,0,2.3,2.3,1.2,'planter'],[5,0,2.3,2.3,1.2,'planter'],
 [-25,-9,2,2,1.8,'crate'],[25,-9,2,2,1.8,'crate'],[-25,9,2,2,1.8,'crate'],[25,9,2,2,1.8,'crate']
])box(x,z,w,d,h,kind,c);
export const STATIONS=[
 {id:'a',x:0,z:-10,type:'ammo'}, {id:'b',x:0,z:12,type:'ammo'},
 {id:'c',x:-23,z:20,type:'health'}, {id:'d',x:23,z:-21,type:'ammo'},
 {id:'e',x:23,z:20,type:'health'}, {id:'f',x:-22,z:-20,type:'health'},
 {id:'g',x:-30,z:-30,type:'ammo'},{id:'h',x:30,z:30,type:'ammo'}
];
export const SPAWNS=[[-31,-28],[31,-28],[31,28],[-31,28],[0,31],[0,-33],[-31,8],[31,-8]];
export const TARGETS=[{id:'target1',x:0,z:-28},{id:'target2',x:-14,z:16},{id:'target3',x:17,z:-14}];
export const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function blocked(x,z,r=.54){
 if(Math.abs(x)>LIMIT-r||Math.abs(z)>LIMIT-r)return true;
 return BOXES.some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(z-b.z)<b.d/2+r);
}
export function move(p,dx,dz){
 // Axis sliding and small substeps prevent slipping through thin walls.
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.2));
 for(let i=0;i<n;i++){if(!blocked(p.x+dx/n,p.z))p.x+=dx/n;if(!blocked(p.x,p.z+dz/n))p.z+=dz/n;}
}
export function direction(yaw,pitch=0){return {x:Math.sin(yaw)*Math.cos(pitch),y:Math.sin(pitch),z:-Math.cos(yaw)*Math.cos(pitch)};}
export function boxRay(o,d,b,range){
 let t0=0,t1=range,axis='';
 for(const [k,lo,hi] of [['x',b.x-b.w/2,b.x+b.w/2],['y',0,b.h],['z',b.z-b.d/2,b.z+b.d/2]]){
  if(Math.abs(d[k])<1e-8){if(o[k]<lo||o[k]>hi)return null;continue;}
  let a=(lo-o[k])/d[k],z=(hi-o[k])/d[k];if(a>z)[a,z]=[z,a];
  if(a>t0){t0=a;axis=k;} t1=Math.min(t1,z);if(t0>t1)return null;
 }
 if(t1<0||t0>range)return null;return {t:t0,axis};
}
export function wallRay(o,d,range){
 let hit=null;
 for(const b of BOXES){const r=boxRay(o,d,b,range);if(r&&(!hit||r.t<hit.t))hit=r;}
 if(d.y<0){let t=-o.y/d.y;if(t>=0&&t<=range&&(!hit||t<hit.t))hit={t,axis:'y'};}
 return hit;
}
export function visible(a,b){
 const o={x:a.x,y:1.4,z:a.z};const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
 return len<.01||!wallRay(o,{x:dx/len,y:0,z:dz/len},len);
}
const EXTRA_COLORS=[0xe9b74e,0xc7a5ff,0xfa97cb,0x86e3e7,0xffa367,0x9bc8ff,0xb5e17e,0xeab9a4];
export function playerColor(name){if(Object.hasOwn(COLORS,name))return COLORS[name];const match=/^Computer (\d+)$/.exec(name);if(match)return EXTRA_COLORS[(Number(match[1])-1)%EXTRA_COLORS.length];let hash=0;for(const c of String(name))hash=(hash*31+c.codePointAt(0))>>>0;return EXTRA_COLORS[hash%EXTRA_COLORS.length];}
