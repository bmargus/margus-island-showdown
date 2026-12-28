import * as T from '/vendor/three/three.module.js';
import {NAMES,playerColor,WEAPONS,BOXES,HUTS,STATIONS,SPAWNS,TARGETS,LIMIT,EYE,clamp,move,direction,dist} from './world.js';
const $=id=>document.getElementById(id), el=(tag,cls)=>Object.assign(document.createElement(tag),cls?{className:cls}:{});
import {PAD_DEFAULTS,isPadDevice,reading,down} from './controller.js';
const col=n=>'#'+playerColor(n).toString(16).padStart(6,'0');
let renderer,scene,camera,weaponRoot,island,water,shadowLight;
try{
 renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;$('scene').append(renderer.domElement);
}catch(e){$('joinError').textContent='WebGL is unavailable. Try another browser or enable hardware acceleration.';throw e;}
scene=new T.Scene();scene.background=new T.Color(0x92d5e9);scene.fog=new T.Fog(0xaedce8,62,130);
camera=new T.PerspectiveCamera(75,innerWidth/innerHeight,.08,160);camera.rotation.order='YXZ';scene.add(camera);
scene.add(new T.HemisphereLight(0xe2f8ff,0xa18f59,2.65));
shadowLight=new T.DirectionalLight(0xffedc6,3.4);shadowLight.position.set(-35,60,25);shadowLight.castShadow=true;shadowLight.shadow.mapSize.set(2048,2048);Object.assign(shadowLight.shadow.camera,{left:-50,right:50,top:50,bottom:-50,near:1,far:120});shadowLight.shadow.bias=-.00035;scene.add(shadowLight);
const mats=new Map();function mat(c,rough=.85,metal=0){const k=[c,rough,metal].join(',');if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,roughness:rough,metalness:metal}));return mats.get(k);}
const glow=(c)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1.5,roughness:.35});
const geometries=new Map();function cubeGeom(w,h,d){const k=[w,h,d].join(',');if(!geometries.has(k))geometries.set(k,new T.BoxGeometry(w,h,d));return geometries.get(k);}
function mesh(geom,material,x,y,z,group=scene,shadow=true){const m=new T.Mesh(geom,material);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=shadow;group.add(m);return m;}
function box(x,y,z,w,h,d,c,group=scene,shadow=true){return mesh(cubeGeom(w,h,d),typeof c==='number'?mat(c):c,x,y,z,group,shadow);}
function cylinder(x,y,z,r1,r2,h,c,group=scene,segments=12){return mesh(new T.CylinderGeometry(r1,r2,h,segments),typeof c==='number'?mat(c):c,x,y,z,group);}
function sphere(x,y,z,r,c,group=scene,scale=null){let m=mesh(new T.SphereGeometry(r,12,8),typeof c==='number'?mat(c):c,x,y,z,group);if(scale)m.scale.set(...scale);return m;}
let seed=761;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647;}
function texture(w,h,fn){let c=document.createElement('canvas');c.width=w;c.height=h;let g=c.getContext('2d');fn(g,w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
const sandTex=texture(256,256,(g,w,h)=>{g.fillStyle='#d9c28c';g.fillRect(0,0,w,h);for(let i=0;i<19000;i++){const v=Math.floor(165+rnd()*65);g.fillStyle='rgba('+v+','+(v-17)+','+(v-49)+',0.16)';g.fillRect(rnd()*256,rnd()*256,1+rnd()*2,1+rnd()*2);}});sandTex.wrapS=sandTex.wrapT=T.RepeatWrapping;sandTex.repeat.set(25,25);
const sand=new T.MeshStandardMaterial({map:sandTex,color:0xfff1d8,roughness:1});
const dirt=new T.MeshStandardMaterial({map:sandTex,color:0xb0a579,roughness:1});
water=box(0,-.44,0,250,.2,250,new T.MeshStandardMaterial({color:0x27a6bb,roughness:.38,metalness:.18}),scene,false);
box(0,-.18,0,80,.36,80,sand,scene,false).receiveShadow=true;
// Beach edge, boardwalks and central courtyard.
for(const z of [-39,39])box(0,.006,z,78,.02,2.5,0xf4dba3,scene,false);
for(const x of [-39,39])box(x,.008,0,2.5,.02,78,0xf4dba3,scene,false);
box(0,.022,0,13,.04,73,dirt,scene,false).receiveShadow=true;
box(0,.023,0,73,.04,12,dirt,scene,false).receiveShadow=true;
box(0,.046,0,16,.05,16,0xb5c6b9,scene,false).receiveShadow=true;
for(let n=-7;n<=7;n+=2){box(n,.078,0,.045,.01,16,0x779b98,scene,false);box(0,.079,n,16,.01,.045,0x779b98,scene,false);}
const wood=mat(0x9b6947),dark=mat(0x263a43),metalTrim=mat(0xaac7c8,.4,.38);
function wall(b){const {x,z,w,d,h,kind,color}=b;
 let c=color||({crate:0xa8794c,hedge:0x4b8e60,planter:0xd8b99a}[kind])||0xd5b992;
 box(x,h/2,z,w,h,d,kind==='container'?mat(c,.55,.13):mat(c));
 if(kind==='wall'){
  box(x,h-.10,z,w+.12,.20,d+.12,0xf7e3bd);
  box(x,.16,z,w+.07,.32,d+.07,0x435e5f);
  const long=w>d;
  const len=long?w:d;
  for(let i=-len/2+.7;i<len/2-.25;i+=1.45){if(long)box(x+i,h*.53,z,.055,h*.70,d+.018,0x273a3a);else box(x,h*.53,z+i,w+.018,h*.70,.055,0x273a3a);}
 }
 if(kind==='crate'){for(const s of [-1,1]){box(x+s*(w/2-.10),h/2,z,.17,h,d+.08,wood);box(x,h/2,z+s*(d/2-.10),w+.07,h,.17,wood);}
  box(x,h*.73,z,w+.05,.15,d+.05,0xc49b63);box(x,h*.26,z,w+.05,.15,d+.05,0xc49b63);}
 if(kind==='container'){for(let i=-w/2+.22;i<w/2;i+=.45)box(x+i,h/2,z,.085,h-.2,d+.05,mat(c,.47,.10));box(x,h-.06,z,w+.08,.12,d+.08,metalTrim);box(x,.06,z,w+.06,.12,d+.06,metalTrim);for(const s of [-1,1])box(x+s*(w/2-.05),h/2,z,.12,h,d+.08,metalTrim);}
 if(kind==='hedge'){for(let i=-d/2+.4;i<d/2;i+=.65)sphere(x,h-.18,z+i,.65,0x447b4b,scene,[1.6,.7,1]);}
 if(kind==='planter')sphere(x,h+.35,z,.65,0x2e805d,scene,[1.4,.9,1.4]);
}
BOXES.forEach(wall);
function sign(text,width,x,y,z,rot=0,c='#163b44'){
 const t=texture(768,160,(g,w,h)=>{g.fillStyle=c;g.fillRect(0,0,w,h);g.strokeStyle='#f4d47b';g.lineWidth=7;g.strokeRect(10,10,w-20,h-20);g.fillStyle='#f8efd9';g.font='bold 54px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,w/2,h/2+2,w-45);});
 const m=mesh(new T.PlaneGeometry(width,width*160/768),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}),x,y,z,scene,false);m.rotation.y=rot;return m;
}
function roof(h){
 const {x,z,w,d,doorSide,label,color}=h;
 // Gabled resort rooftops, solid walls with a broad open front entrance.
 const roofC=label.includes('TIKI')?0xb38a4c:label.includes('BUNKER')?0x385e64:label.includes('ARMORY')?0xa24d40:0x3a677c;
 const roofMat=mat(roofC);
 const rise=1.05, half=(d+.65)/2, angle=Math.atan(rise/half), sideLen=Math.hypot(half,rise);
 for(const s of [-1,1]){const m=box(x,3.6+rise/2,z+s*half/2,w+.8,.16,sideLen,roofMat);m.rotation.x=s*angle;}
 const coords={south:[x,3.13,z+d/2+.40,0],north:[x,3.13,z-d/2-.4,Math.PI],east:[x+w/2+.4,3.13,z,Math.PI/2],west:[x-w/2-.4,3.13,z,-Math.PI/2]}[doorSide];
 const [sx,sy,sz,rot]=coords;
 sign(label,Math.min(w,d)-.8,sx,sy,sz,rot);
 // Secondary roof trim and welcome deck.
 box(x,3.64,z,w+.55,.16,d+.55,0xf0d9b3);
 let floor=box(x,.014,z,w-.3,.03,d-.3,label.includes('TIKI')?0xb78e63:0x91a5a2,scene,false);floor.receiveShadow=true;
 for(const s of [-1,1]){const pos=doorSide==='south'||doorSide==='north'?[x+s*2.1,sz]:[sx,z+s*2.1];
  box(pos[0],1.55,pos[1],.18,3.1,.18,0xf9d9a4);}
}
HUTS.forEach(roof);
sign("PEARY’S BEACH",7,-1,2.2,-35,0);sign("CENTRAL PLAZA",6,0,3.1,-4,0); // elevated signs are decorative
function palm(x,z,scale=1){const g=new T.Group();g.position.set(x,0,z);g.scale.setScalar(scale);scene.add(g);const count=5;
 for(let i=0;i<count;i++){let t=cylinder(.11*i,(i+.5)*.84,0,.17-i*.013,.20-i*.013,.89, i%2?0xa67b50:0x96704d,g,8);t.rotation.z=-.09;}
 for(let i=0;i<7;i++){const a=i*Math.PI*2/7;const frond=new T.Group();frond.rotation.y=a;frond.position.set(.45,4.25,0);g.add(frond);
  const blade=mesh(new T.SphereGeometry(1,10,6),mat(i%2?0x247a52:0x39945d),0,-.17,1.02,frond);blade.scale.set(.44,.10,1.45);blade.rotation.x=.14;
  const tip=mesh(new T.SphereGeometry(1,8,5),mat(0x247951),0,-.55,2.02,frond);tip.scale.set(.25,.08,.65);tip.rotation.x=.5;
 }
 sphere(.45,4.16,0,.22,0x795138,g);
}
for(const [x,z,s] of [[-35,-35,1.25],[35,-35,1.2],[-35,35,1.32],[35,35,1.05],[-35,-14,.9],[35,-14,.98],[-35,15,1.0],[35,15,1.15],[-14,-34,1.1],[14,-34,1.13],[-15,35,1],[15,35,1.1],[-29,-25,.8],[30,28,.85],[-28,27,.9],[29,-26,.88],[-12,4,.78],[12,-3,.85]])palm(x,z,s);
// Decorative island perimeter grasses.
for(let i=0;i<42;i++){const side=i%4;const t=-34+rnd()*68;let x=side===0?-38:side===1?38:t,z=side===2?-38:side===3?38:t;const m=sphere(x,.17,z,.35,0x5f9a59,scene,[1.3,.6,1]);m.castShadow=false;}
// Marina docks and Quinn's actual black/gray double-Bimini pontoon stylization.
for(let i=0;i<16;i++){box(27,.18,38+i*.62,5,.26,.57,wood);if(i%4===0){cylinder(24.7,.38,38+i*.62,.12,.14,1.5,0x70523a);cylinder(29.3,.38,38+i*.62,.12,.14,1.5,0x70523a);}}
const boat=new T.Group();boat.position.set(32,0,43.5);scene.add(boat);
for(const x of [-1.35,1.35]){const p=cylinder(x,.12,0,.36,.36,8.6,0x8c9ba0,boat,14);p.rotation.x=Math.PI/2;sphere(x,.12,-4.3,.36,0xa8b6ba,boat);}
box(0,.51,0,3.4,.3,8.6,0x1e292e,boat);box(0,.70,0,3.26,.08,8.38,0x697378,boat);
for(const s of [-1,1]){box(s*1.62,1.08,0,.08,.70,8.1,0x38444b,boat);box(s*1.59,1.48,0,.09,.09,8.2,0xb7c2c5,boat);}
for(const z of [-2.0,2.0]){for(const x of [-1.40,1.40])for(const dz of [-1.65,1.65])box(x,1.82,z+dz,.07,1.9,.07,metalTrim,boat);box(0,2.78,z,3.15,.14,3.9,0x343e45,boat);box(0,2.84,z,2.8,.13,3.5,0x555e63,boat);}
for(const z of [-2.8,.8,3]){box(-.72,.91,z,1.26,.5,1.22,0x959c9e,boat);box(-1.17,1.20,z,.3,.70,1.25,0x3b454b,boat);}sign('WAIT. WHAT?',4,31.4,1.25,38.9,Math.PI);
sign('QUINN’S MARINA',7,26.8,2.8,34.4,0);
// Harmless little white shepherd statue at Peary's Beach.
const dog=new T.Group();dog.position.set(-4,0,-32);dog.rotation.y=.6;scene.add(dog);
sphere(0,.70,0,.47,0xf8f6ea,dog,[.7,.83,1.4]);sphere(0,.97,-.53,.32,0xfffdf3,dog,[.85,1.0,1.2]);sphere(0,.9,-.82,.17,0xebe9da,dog,[1,.75,1.3]);sphere(0,.9,-.98,.075,0x323a3b,dog);for(const x of [-.22,.22]){for(const z of [-.40,.42])box(x,.31,z,.14,.60,.15,0xfbf9eb,dog);let ear=mesh(new T.ConeGeometry(.12,.33,4),mat(0xfbf7e9),x*.74,1.28,-.50,dog);ear.rotation.z=-x;}const tail=cylinder(0,.92,.64,.08,.13,.65,0xfff9ea,dog);tail.rotation.x=-.9;
// Recharge stations.
const rings=[];for(const s of STATIONS){const c=s.type==='ammo'?0x4dddff:0x75f6a0;
 cylinder(s.x,.14,s.z,1.25,1.6,.28,0x2a4d55);cylinder(s.x,.32,s.z,1.16,1.24,.12,glow(c));
 cylinder(s.x,.70,s.z,.58,.73,.66,0x29444a);cylinder(s.x,1.05,s.z,.8,.65,.12,glow(c));
 const crystal=mesh(new T.OctahedronGeometry(.49),glow(c),s.x,1.62,s.z);rings.push(crystal);
 const r=mesh(new T.TorusGeometry(2.1,.035,6,48),glow(c),s.x,.11,s.z,scene,false);r.rotation.x=Math.PI/2;
 sign(s.type==='ammo'?'AMMO':'HEALTH',2.6,s.x,2.35,s.z+.05,0,s.type==='ammo'?'#164457':'#245641');
}
// Sky clouds and offshore islands.
for(let i=0;i<12;i++){const a=rnd()*Math.PI*2,r=65+rnd()*50,y=25+rnd()*12;for(let j=0;j<3;j++){let m=sphere(Math.sin(a)*r+j*5,y+rnd()*2,Math.cos(a)*r,4+rnd()*3,0xfff9ee,scene,[1.7,.45,.85]);m.castShadow=false;m.receiveShadow=false;}}
for(let i=0;i<9;i++){const a=i*.72+.3,r=90+rnd()*35;let m=sphere(Math.sin(a)*r,-2,Math.cos(a)*r,12,0x85bda9,scene,[1.8,.36,1]);m.castShadow=false;}

const actors=new Map(), bulletMeshes=new Map(), effects=[];
function textSprite(name,color){const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;const ctx=canvas.getContext('2d');const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthTest:true,depthWrite:false}));sprite.scale.set(3.2,1.2,1);sprite.position.y=2.84;
 function update(hp,cap,shield){ctx.clearRect(0,0,256,96);ctx.fillStyle='#0c2638db';ctx.beginPath();ctx.roundRect(13,8,230,68,15);ctx.fill();ctx.textAlign='center';ctx.font='bold 34px system-ui';ctx.fillStyle=color;ctx.fillText(name,128,43,220);ctx.fillStyle='#32494f';ctx.fillRect(35,53,186,12);ctx.fillStyle=shield?'#8aeeff':'#7befa2';ctx.fillRect(35,53,186*clamp(hp/cap,0,1),12);tex.needsUpdate=true;}update(100,100,false);return {sprite,update};}
function actor(id,name,target=false){const g=new T.Group();scene.add(g);const c=target?0xffcb55:playerColor(name);
 if(target){cylinder(0,.4,0,.35,.5,.8,0x4a686f,g);const a=cylinder(0,1.45,0,.67,.67,.14,0xeaa647,g,24);a.rotation.x=Math.PI/2;const b=cylinder(0,1.45,-.09,.47,.47,.11,0xffed9c,g,24);b.rotation.x=Math.PI/2;const q=cylinder(0,1.45,-.17,.25,.25,.10,0xe55c50,g,24);q.rotation.x=Math.PI/2;g.rotation.y=Math.PI/2;}
 else{const cMat=mat(c,.5,.12);box(0,1.29,0,.89,.92,.63,cMat,g);box(0,1.49,-.34,.62,.37,.12,0x18343f,g);box(0,1.50,-.414,.39,.07,.04,glow(c),g);sphere(0,2.05,0,.37,cMat,g,[1.15,1.05,1]);box(0,2.05,-.31,.59,.20,.17,0x183840,g);box(0,2.07,-.412,.42,.055,.03,glow(c),g);for(const x of [-.26,.26]){box(x,.53,0,.36,.78,.38,0x233944,g);box(x,.13,-.07,.43,.24,.58,0x142b35,g);}for(const x of [-.64,.64]){sphere(x,1.56,0,.25,cMat,g);box(x,1.25,-.08,.30,.64,.35,cMat,g);}box(.48,1.32,-.74,.29,.27,.72,0x182d3b,g);box(.48,1.33,-1.02,.14,.10,.30,glow(c),g);}
 const label=textSprite(target?'PRACTICE TARGET':name,target?'#ffdb82':col(name));g.add(label.sprite);const shield=sphere(0,1.16,0,1,new T.MeshBasicMaterial({color:0x69dbff,transparent:true,opacity:.16,wireframe:true}),g,[.95,1.3,.9]);shield.visible=false;
 const a={g,label,shield,lastHp:null};actors.set(id,a);return a;
}
function removeActor(id){let a=actors.get(id);if(a){scene.remove(a.g);actors.delete(id);}}
weaponRoot=new T.Group();camera.add(weaponRoot);weaponRoot.position.set(.48,-.45,-.8);
let currentWeapon=-1, recoil=0;
function buildWeapon(i){
 if(i===currentWeapon)return;currentWeapon=i;weaponRoot.clear();const w=WEAPONS[i],c=w.color;
 box(.01,-.05,.05,.36,.34,.82,mat(0x263a46,.45,.3),weaponRoot,false);
 box(.02,.12,-.06,.30,.10,.52,mat(0x657781,.4,.35),weaponRoot,false);
 box(.02,-.04,-.46,.24,.23,.36,0x1b2a34,weaponRoot,false);
 box(.02,-.05,-.68,.29,.26,.17,0x384e5c,weaponRoot,false);
 box(.02,-.04,-.78,.19,.17,.055,glow(c),weaponRoot,false);
 for(const s of [-1,1])box(.195*s,.005,-.10,.035,.10,.45,glow(c),weaponRoot,false);
 box(.03,-.33,.19,.20,.36,.22,0x1b303d,weaponRoot,false);
 if(i===2||i===3){box(.02,.07,-.37,.47,.28,.48,mat(0x49565e,.4,.3),weaponRoot,false);box(.02,.07,-.66,.32,.20,.08,glow(c),weaponRoot,false);}
 if(i===0)weaponRoot.scale.set(.75,.78,.72);else if(i===3)weaponRoot.scale.set(1.14,1.17,1.14);else weaponRoot.scale.set(1,1,1);
}
buildWeapon(1);weaponRoot.visible=false;

const socket=io({transports:['websocket','polling']});let myId=null,joined=false,practice=false,state=null,lobbyData={players:[],settings:{speed:.6,health:200,goal:10,radar:'always',difficulty:'gentle'},botCount:0,max:8},active=false,paused=true,phase='lobby',lastSpawn=0,selectedName=localStorage.getItem('island-name')||'Brad',myPos={x:0,z:0},yaw=0,pitch=0,weapon=1,forward=false,firing=false,mouseDX=0,mouseDY=0,edgeX=0,edgeY=0,lastStateAt=0,gameVisible=false,noticeUntil=0,hitUntil=0,damageUntil=0,wasCharging=false,openedSettings=false,winShown=false,helpShown=false;
const SESSION_KEY='island-recovery-v1';
let recoveryToken=null,recovering=false,requestVersion=0,retryTimer;
try{recoveryToken=localStorage.getItem(SESSION_KEY);}catch{}
function storeToken(token){recoveryToken=token;try{if(token)localStorage.setItem(SESSION_KEY,token);else localStorage.removeItem(SESSION_KEY);}catch{}}
function newToken(){return Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');}
let saved={};try{saved=JSON.parse(localStorage.getItem('island-config')||'{}')||{};}catch{}
const config={sensitivity:40,assist:.18,look:'lock',walk:'hold',autofire:false,smooth:true,graphics:'high',sound:true,...PAD_DEFAULTS,...saved};
let activeLook=config.look,held=new Set(),walkAmount=0,strafeAmount=0,padToggle=false,filtered={},lastButtons={},lastPadId=null,lastKnownPad=null,padListSignature='',lastPadCheck=0,deviceProfiles=saved.deviceProfiles||{};
const controlsPanel=$('personalSettings'),setupArea=$('setupArea'),originalParent=setupArea.parentElement;
function persist(){config.deviceProfiles=deviceProfiles;localStorage.setItem('island-config',JSON.stringify(config));}
function clearInput(){forward=firing=false;walkAmount=strafeAmount=0;padToggle=false;held.clear();filtered={};mouseDX=mouseDY=edgeX=edgeY=0;}
function applyGraphics(){renderer.shadowMap.enabled=config.graphics==='high';renderer.setPixelRatio(Math.min(devicePixelRatio,config.graphics==='high'?1.5:1));scene.traverse(m=>{if(m.isMesh&&m.material)m.material.needsUpdate=true;});}
const padKeys=['deadzone','padSmoothing','invertY','adaptiveWalk','lookX','lookY','moveX','moveY','fireBtn','walkBtn','weaponBtn','menuBtn','padCenter','padSelect','autofire','assist'];
const numeric=['sensitivity','assist','deadzone','padSmoothing','lookX','lookY','moveX','moveY','fireBtn','walkBtn','weaponBtn','menuBtn','padSelect'];
const opts=(id,entries)=>{const select=$(id);select.replaceChildren(...entries.map(([v,n])=>new Option(n,String(v))));};
const axisNames=['Left X / Axis 0','Left Y / Axis 1','Right X / Axis 2','Right Y / Axis 3'];
for(const id of ['lookX','lookY','moveX','moveY'])opts(id,[[-1,'Disabled'],...Array.from({length:12},(_,i)=>[i,axisNames[i]||'Axis '+i])]);
const btnNames=['A','B','X','Y','LB','RB','LT','RT','View','Menu','Left stick','Right stick','D-pad up','D-pad down','D-pad left','D-pad right','Guide'];
for(const id of ['fireBtn','walkBtn','weaponBtn','menuBtn'])opts(id,[[-1,'Disabled'],...Array.from({length:32},(_,i)=>[i,(btnNames[i]||'Switch')+' / B'+i])]);
const keys=['sensitivity','assist','look','walk','autofire','smooth','graphics','device','deadzone','padSmoothing','invertY','adaptiveWalk','lookX','lookY','moveX','moveY','fireBtn','walkBtn','weaponBtn','menuBtn','padSelect'];
function syncFields(){for(const key of keys){const element=$(key);if(element.type==='checkbox')element.checked=!!config[key];else if(element.tagName==='SELECT'&&numeric.includes(key)){element.value=[...element.options].find(o=>Number(o.value)===Number(config[key]))?.value??String(config[key]);}else element.value=String(config[key]);}updateSetup();}
function controlsGuide(){const pad=isPadDevice(config.device),adaptive=config.device==='adaptive';if(pad)return [[adaptive?'JOYSTICK':'RIGHT STICK','Look & aim'],[adaptive?'WALK SWITCH':'LEFT STICK',adaptive?config.adaptiveWalk==='auto'?'Automatic walking':config.adaptiveWalk==='toggle'?'Press to walk / stop':'Hold to walk':'Walk in any direction'],['FIRE BUTTON',config.autofire?'Auto-fire enabled':'Hold to fire'],['BLASTER BUTTON','Cycle blasters'],['MENU BUTTON','Menu / resume']];if(config.device==='keyboard')return [['MOUSE','Look & aim'],['W A S D / ARROWS','Move'],['LEFT CLICK / SPACE','Hold to fire'],['TAB KEY','Change blaster'],['ESC / MIDDLE CLICK','Menu']];return [['MOVE MOUSE','Aim & look'],['LEFT CLICK','Shoot'],['RIGHT BUTTON',config.walk==='toggle'?'Click to walk / stop':'Hold to walk'],['TAB KEY','Change blaster'],['MIDDLE CLICK','Menu']];}
function guideHTML(){return controlsGuide().map(([title,detail])=>'<span><b>'+title+'</b>'+detail+'</span>').join('');}
function updateSetup(){
 const pad=isPadDevice(config.device),adaptive=config.device==='adaptive';
 $('sensNumber').textContent=config.sensitivity+'%';$('deadOut').textContent=config.deadzone+'%';$('smoothingOut').textContent=config.padSmoothing+' ms';
 for(const e of document.querySelectorAll('.mouse-pref'))e.classList.toggle('hidden',pad);
 for(const e of document.querySelectorAll('.dual-pref'))e.classList.toggle('hidden',adaptive);
 $('adaptiveWalkRow').classList.toggle('hidden',!adaptive);$('walkBtnRow').classList.toggle('hidden',!adaptive);
 $('controllerSettings').classList.toggle('hidden',!pad);$('padStatus').classList.toggle('hidden',!pad);
 $('controlQuick').innerHTML=guideHTML();$('weaponHint').textContent=pad?'BLASTER BUTTON TO SWITCH':'TAB TO SWITCH';
}
for(const key of keys){const element=$(key);element.addEventListener('input',()=>{
 if(key==='device'){
  deviceProfiles[config.device]=Object.fromEntries(padKeys.map(k=>[k,config[k]]));
  const device=element.value;Object.assign(config,PAD_DEFAULTS,{device},device==='gamepad'?{lookX:2,lookY:3,autofire:false,assist:.18}:device==='adaptive'?{autofire:true,assist:.32}: {autofire:false,assist:.18},deviceProfiles[device]||{});config.device=device;
  clearInput();lastButtons={};lastPadId=null;lastKnownPad=null;controlsPanel.classList.remove('hidden');$('settingsToggle').textContent='Hide';syncFields();
 }else{config[key]=element.type==='checkbox'?element.checked:numeric.includes(key)?Number(element.value):element.value;if(key==='padSelect'||key==='lookX'||key==='lookY'||key==='moveX'||key==='moveY'){filtered={};if(key==='padSelect'){config.padCenter=[];lastPadId=null;lastKnownPad=null;lastButtons={};}}if(key==='graphics')applyGraphics();updateSetup();}
 persist();
 });}
function pads(){try{return Array.from(navigator.getGamepads?.()||[]).filter(p=>p&&p.connected!==false);}catch{return [];}}
function chosenPad(){const list=pads();if(config.padSelect<0)return list[0];const exact=list.find(p=>p.index===config.padSelect&&(!lastKnownPad||p.id===lastKnownPad));if(exact)return exact;const matches=list.filter(p=>p.id===lastKnownPad);if(matches.length===1){config.padSelect=matches[0].index;persist();return matches[0];}return lastKnownPad?undefined:list.find(p=>p.index===config.padSelect);}
$('centerPad').onclick=()=>{const p=chosenPad();if(!p){$('padButtonStatus').textContent='Connect a controller first.';return;}config.padCenter=Array.from(p.axes);filtered={};persist();$('padButtonStatus').textContent='Resting center saved. Move the joystick to test.';};
function updatePadStatus(p,list){
 const sig=list.map(p=>p.index+':'+p.id).join('|');
 if(sig!==padListSignature){padListSignature=sig;opts('padSelect',[[-1,'First connected controller'],...list.map(p=>[p.index,p.id.slice(0,60)])]);if(config.padSelect>=0&&!list.some(p=>p.index===config.padSelect))$('padSelect').append(new Option('Selected controller (not connected)',String(config.padSelect)));$('padSelect').value=String(config.padSelect);}
 $('padStatus').classList.toggle('connected',!!p);$('padText').textContent=p?'Connected: '+p.id.slice(0,62):'Press any controller button to connect';
 if(p){const pressed=Array.from(p.buttons).flatMap((b,i)=>b.pressed||b.value>.5?['B'+i]:[]);if(pressed.length)$('padButtonStatus').textContent='Pressed: '+pressed.join(', ');}
}
function controllerFrame(dt,now){
 if(!isPadDevice(config.device))return;
 const p=chosenPad();if(now-lastPadCheck>300){lastPadCheck=now;updatePadStatus(p,pads());}
 if(!p){if(active){quickPause('Controller disconnected','Reconnect your controller, then resume.');}lastPadId=null;lastButtons={};return;}
 const newPad=p.id+':'+p.index!==lastPadId;lastPadId=p.id+':'+p.index;lastKnownPad=p.id;
 filtered=reading(p,config,filtered,dt);
 for(const [id,x,y] of [['rawStick',filtered.rawX,filtered.rawY],['filteredStick',filtered.lx,filtered.ly]]){$(id).style.transform='translate(calc(-50% + '+x*22+'px),calc(-50% + '+y*22+'px))';}
 const current={fire:down(p,config.fireBtn),walk:down(p,config.walkBtn),weapon:down(p,config.weaponBtn),menu:down(p,config.menuBtn)};
 const pressed=k=>!newPad&&current[k]&&!lastButtons[k];const menu=pressed('menu'),cycle=pressed('weapon'),walkPress=pressed('walk');lastButtons=current;
 if(menu&&!recovering&&socket.connected&&gameVisible&&phase==='playing'){if(active)pauseMenu();else if($('resume')||$('enterGame'))resume();return;}
 if(!active||phase!=='playing'||(state?.players.find(p=>p.id===myId)?.hp||0)<=0){walkAmount=strafeAmount=0;firing=false;return;}
 const adaptive=config.device==='adaptive';
 yaw+=filtered.lx*dt*(.6+config.sensitivity*.033);pitch=clamp(pitch-filtered.ly*(config.invertY?-1:1)*dt*(.4+config.sensitivity*.018),-1.05,1.05);
 if(adaptive){if(walkPress)padToggle=!padToggle;walkAmount=config.adaptiveWalk==='auto'?1:config.adaptiveWalk==='toggle'?(padToggle?1:0):current.walk?1:0;strafeAmount=0;}else{walkAmount=-filtered.my;strafeAmount=filtered.mx;}
 firing=current.fire;forward=!!(walkAmount||strafeAmount);
 if(cycle){weapon=(weapon+1)%WEAPONS.length;buildWeapon(weapon);sendInput();}
}
syncFields();applyGraphics();
$('settingsToggle').onclick=()=>{controlsPanel.classList.toggle('hidden');$('settingsToggle').textContent=controlsPanel.classList.contains('hidden')?'Customize':'Hide';};
function showSound(){ $('sound').textContent='Sound: '+(config.sound?'on':'off');}
showSound();$('sound').onclick=()=>{config.sound=!config.sound;persist();showSound();unlockAudio();};
let ctx, clips={};async function unlockAudio(){try{if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();for(const name of ['fire','hit','explosion','charge','tag','victory'])fetch('/audio/'+name+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>ctx.decodeAudioData(b)).then(b=>clips[name]=b).catch(()=>{});}if(ctx.state==='suspended')await ctx.resume();}catch{}}
function sound(name,position=null,volume=.65){if(!config.sound||!ctx||!clips[name])return;try{let source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=clips[name];let v=volume;if(position){const d=dist(position,myPos);v*=clamp(1-d/45,.06,1);}gain.gain.value=v;source.connect(gain);if(position&&ctx.createStereoPanner){let pan=ctx.createStereoPanner();pan.pan.value=clamp(((position.x-myPos.x)*Math.cos(yaw)+(position.z-myPos.z)*Math.sin(yaw))/18,-1,1);gain.connect(pan).connect(ctx.destination);}else gain.connect(ctx.destination);source.start();}catch{}}
function namesUI(){ $('names').replaceChildren();for(const name of NAMES){const p=lobbyData.players.find(p=>p.name===name),b=el('button','name');b.style.setProperty('--c',col(name));b.classList.toggle('selected',selectedName===name);b.disabled=!!p||lobbyData.phase==='playing'||!socket.connected||recovering;b.innerHTML='<span>'+name[0]+'</span>'+name+'<small>'+(p?(p.connected===false?'RECONNECTING':'IN LOBBY'):'JOIN')+'</small>';b.onclick=()=>join(name,false,false);$('names').append(b);} $('guestForm').querySelector('button').disabled=!socket.connected||recovering||lobbyData.phase==='playing';$('practice').disabled=!socket.connected||recovering;}
const matchKeys=['speed','health','goal','radar','botCount','difficulty'];
function lobbyUI(){
 if(!joined||practice)return;const host=lobbyData.host===myId,settings=lobbyData.settings;
 $('ownerLabel').textContent=host?'· You choose':'· Host chooses';
 const humans=lobbyData.players.filter(p=>!p.bot);
 for(const k of matchKeys){const raw=k==='botCount'?lobbyData.botCount:settings[k],v=String(raw);const options=[...$(k).options];$(k).value=options.find(o=>o.value===v||Number(o.value)===Number(v))?.value||v;$(k).disabled=!host||recovering||!socket.connected;if(k==='botCount')for(const o of options)o.disabled=Number(o.value)>lobbyData.max-humans.length;}
 $('roster').replaceChildren();for(const p of lobbyData.players){const row=el('div','roster-row'),icon=el('span'),name=el('b'),status=el('small');icon.style.background=col(p.name);icon.textContent=p.bot?'AI':p.name[0];name.textContent=p.name+(p.id===myId?' (you)':'')+(p.id===lobbyData.host?' · Host':'');status.textContent=p.bot?'COMPUTER':p.connected===false?'RECONNECTING':p.ready?'✓ READY':'JOINED';row.append(icon,name,status);$('roster').append(row);}
 const mine=humans.find(p=>p.id===myId);$('ready').disabled=recovering||!socket.connected;$('ready').textContent=mine?.ready?'✓ Ready (undo)':'Ready to play';$('start').disabled=!socket.connected||recovering||!host||lobbyData.players.length<2||!humans.every(p=>p.ready&&p.connected!==false);
 $('lobbyHint').textContent=!host?'The host will start once all humans are ready.':lobbyData.players.length<2?'Add a computer or invite another person to join.':humans.some(p=>p.connected===false)?'Waiting for a player to reconnect.':humans.every(p=>p.ready)?'Everyone is ready. Start the match!':'All human players must mark Ready. Computers are ready automatically.';
}
function acceptSession(r,restored=false){
 clearTimeout(retryTimer);recovering=false;lastStateAt=performance.now();storeToken(r.token);myId=r.id;
 selectedName=r.state.players.find(p=>p.id===myId)?.name||selectedName;localStorage.setItem('island-name',selectedName);
 joined=true;practice=r.state.targets.length>0;phase='lobby';state=r.state;lastSpawn=0;winShown=false;active=false;paused=true;clearInput();
 $('joinError').textContent='';$('connection').textContent='● Online';$('choose').classList.add('hidden');$('lobby').classList.toggle('hidden',practice);
 if(r.state.phase==='lobby')returnLobby();else{handleState(r.state);if(restored&&phase==='playing')quickPause('Ready to resume','Your game has been restored. The match continued while you were away.');}
 namesUI();lobbyUI();
 if(!practice&&phase==='lobby'){controlsPanel.classList.add('hidden');$('settingsToggle').textContent='Customize';$('lobby').scrollIntoView({block:'nearest'});}
}
function showRecovery(){
 recovering=true;active=false;paused=true;clearInput();document.exitPointerLock?.();
 $('connection').textContent='Reconnecting…';$('joinError').textContent='Restoring your previous session…';namesUI();lobbyUI();
 if(gameVisible){showOverlay('<h1>Reconnecting…</h1><p>Your place in the game is reserved for a short time. The match continues for other players.</p><button class="ghost" id="modalLeave">Return to menu</button>');$('modalLeave').onclick=leave;}
}
function recover(){
 if(!recoveryToken||!socket.connected)return;showRecovery();
 const version=++requestVersion,token=recoveryToken;
 socket.timeout(5000).emit('resume',{token},(err,r)=>{
  if(version!==requestVersion||token!==recoveryToken)return;
  if(err){if(socket.connected)retryTimer=setTimeout(recover,1200);return;}
  if(!r.ok){storeToken(null);resetLocal();$('joinError').textContent=r.error;return;}
  acceptSession(r,true);
 });
}
function join(name,isPractice,guest=false){
 if(!socket.connected||recovering){$('joinError').textContent='Still connecting to the server…';return;}
 unlockAudio();$('joinError').textContent='';const token=newToken();storeToken(token);recovering=true;namesUI();
 const version=++requestVersion;
 socket.timeout(5000).emit('join',{name,guest,practice:isPractice,token,settings:{speed:Number($('speed').value),health:Number($('health').value),goal:Number($('goal').value),radar:$('radar').value}},(err,r)=>{
  if(version!==requestVersion||token!==recoveryToken)return;
  if(err){recover();return;}
  if(!r.ok){storeToken(null);recovering=false;namesUI();$('joinError').textContent=r.error;return;}
  acceptSession(r);
 });
}
$('guestForm').onsubmit=e=>{e.preventDefault();join($('guest').value,false,true);};
$('practice').onclick=()=>{const name=selectedName||'Brad';join(name,true,!NAMES.includes(name));};
function resetLocal(){
 requestVersion++;clearTimeout(retryTimer);recovering=false;joined=false;myId=null;state=null;practice=false;phase='lobby';active=false;paused=true;gameVisible=false;clearInput();document.exitPointerLock?.();hideOverlay();document.body.classList.remove('in-game');$('hud').classList.add('hidden');$('menu').classList.remove('hidden');$('landmark').classList.remove('hidden');$('choose').classList.remove('hidden');$('lobby').classList.add('hidden');weaponRoot.visible=false;for(const id of actors.keys())removeActor(id);for(const m of bulletMeshes.values())scene.remove(m);bulletMeshes.clear();$('connection').textContent=socket.connected?'● Online':'Connecting…';$('joinError').textContent='';namesUI();
}
function leave(){const token=recoveryToken;storeToken(null);socket.emit('leave',{token});resetLocal();}
$('leave').onclick=leave;$('ready').onclick=()=>{if(socket.connected&&!recovering)socket.emit('ready');};$('start').onclick=()=>{if(socket.connected&&!recovering)socket.emit('start',r=>{if(!r.ok){$('lobbyHint').textContent=r.error;}});};
for(const k of matchKeys)$(k).onchange=()=>{if(socket.connected&&!recovering)socket.emit('settings',{speed:Number($('speed').value),health:Number($('health').value),goal:Number($('goal').value),radar:$('radar').value,botCount:Number($('botCount').value),difficulty:$('difficulty').value});};
socket.on('connect',()=>{if(recoveryToken)recover();else{$('connection').textContent='● Online';namesUI();}});
socket.on('disconnect',()=>{requestVersion++;clearTimeout(retryTimer);if(recoveryToken)showRecovery();else{$('connection').textContent='Reconnecting…';namesUI();}});
socket.on('sessionReplaced',()=>{recoveryToken=null;resetLocal();$('joinError').textContent='Your game has been resumed in another tab. Continue there.';});
socket.on('lobby',d=>{lobbyData=d;namesUI();lobbyUI();});
function hideOverlay(){if(setupArea.parentElement!==originalParent){originalParent.append(setupArea);controlsPanel.classList.toggle('hidden',!openedSettings);} $('overlay').classList.add('hidden');}
function showOverlay(html){hideOverlay();$('modal').innerHTML=html;$('overlay').classList.remove('hidden');}
function startScreen(){paused=true;active=false;clearInput();document.body.classList.add('in-game');$('hud').classList.remove('hidden');$('menu').classList.add('hidden');$('landmark').classList.add('hidden');weaponRoot.visible=true;gameVisible=true;
 showOverlay('<div class="eyebrow">ISLAND SHOWDOWN</div><h1 style="color:'+col(selectedName)+'">'+(practice?'Practice time, ': 'You’re up, ')+selectedName+'!</h1><p>'+(practice?'Explore the island and try stationary yellow targets. They do not shoot back.':'First to '+state.settings.goal+' tags wins. Find your opponents on the radar and refill your energy at stations.')+'</p><div class="control-quick">'+guideHTML()+'</div><button class="primary" id="enterGame">Enter island</button><button class="secondary" id="preControls">Adjust controls</button><button class="ghost" id="modalLeave">Return to menu</button>');
 $('enterGame').onclick=resume;$('preControls').onclick=pauseMenu;$('modalLeave').onclick=leave;
}
function resume(){if(recovering||!socket.connected||phase!=='playing'||document.hidden)return;if(isPadDevice(config.device)&&!chosenPad()){let note=$('controllerConnectHint');if(!note){note=el('p','muted');note.id='controllerConnectHint';$('modal').prepend(note);}note.textContent='Connect your controller and press a button, or choose mouse or keyboard in Adjust controls.';return;}unlockAudio();hideOverlay();paused=false;active=true;clearInput();activeLook=isPadDevice(config.device)?'pad':config.look;if(activeLook==='lock'){try{let result=renderer.domElement.requestPointerLock?.();if(!renderer.domElement.requestPointerLock){activeLook='edge';flash('Edge steer enabled',2200);}else if(result?.catch)result.catch(()=>{activeLook='edge';flash('Edge steer enabled',2200);});}catch{activeLook='edge';flash('Edge steer enabled',2200);}setTimeout(()=>{if(active&&!document.pointerLockElement&&activeLook==='lock'){activeLook='edge';flash('Edge steer enabled · move mouse toward screen edges',3000);}},700);}}
function quickPause(title='Game paused',message='Your controls are paused. Other players can continue playing.'){
 if(!gameVisible||phase!=='playing'||recovering)return;
 paused=true;active=false;clearInput();sendInput();document.exitPointerLock?.();
 showOverlay('<h1>'+title+'</h1><p>'+message+'</p><button class="primary" id="resume">Resume game</button><button class="secondary" id="preControls">Adjust controls</button><button class="ghost" id="modalLeave">Leave match</button>');
 $('resume').onclick=resume;$('preControls').onclick=pauseMenu;$('modalLeave').onclick=leave;
}
function pauseMenu(){if(!gameVisible||phase!=='playing'||recovering)return;paused=true;active=false;clearInput();sendInput();document.exitPointerLock?.();openedSettings=!controlsPanel.classList.contains('hidden');showOverlay('<h1>Control settings</h1><p>Adjust your own controls. The match continues for the other players.</p><div id="settingHolder"></div>'+(practice?'<label style="margin-top:12px">Practice speed<select id="practiceSpeed"><option value=".4">40% · Relaxed</option><option value=".6">60% · Comfortable</option><option value=".8">80% · Brisk</option><option value="1">100% · Full speed</option></select></label>':'')+'<button class="primary" id="resume">Resume play</button><button class="secondary" id="toggleSound">Sound: '+(config.sound?'on':'off')+'</button><button class="ghost" id="modalLeave">Leave match</button>');$('settingHolder').append(setupArea);controlsPanel.classList.remove('hidden');if(practice){const speed=$('practiceSpeed');speed.value=String(state.settings.speed).replace(/^0\./,'.');speed.onchange=()=>socket.emit('practiceSettings',{speed:Number(speed.value)});}$('resume').onclick=resume;$('modalLeave').onclick=leave;$('toggleSound').onclick=()=>{config.sound=!config.sound;persist();showSound();$('toggleSound').textContent='Sound: '+(config.sound?'on':'off');};}
$('pauseButton').onclick=pauseMenu;
document.addEventListener('pointerlockchange',()=>{if(!document.pointerLockElement&&active&&activeLook==='lock'&&phase==='playing')quickPause();});
document.addEventListener('pointerlockerror',()=>{if(active){activeLook='edge';flash('Pointer lock unavailable. Edge steer enabled.',3000);}});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('mousemove',e=>{if(!active||isPadDevice(config.device))return;if(activeLook==='lock'&&document.pointerLockElement){mouseDX+=e.movementX;mouseDY+=e.movementY;}else if(activeLook==='edge'){edgeX=clamp((e.clientX-innerWidth/2)/(innerWidth/2),-1,1);edgeY=clamp((e.clientY-innerHeight/2)/(innerHeight/2),-1,1);}});
renderer.domElement.addEventListener('mousedown',e=>{if(!active||isPadDevice(config.device))return;e.preventDefault();unlockAudio();if(e.button===0)firing=true;else if(e.button===2)forward=config.walk==='toggle'?!forward:true;else if(e.button===1)pauseMenu();});
document.addEventListener('mouseup',e=>{if(isPadDevice(config.device))return;if(e.button===0)firing=false;if(e.button===2&&config.walk==='hold')forward=false;});
window.addEventListener('blur',()=>{if(active)quickPause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)quickPause();else if(!document.hidden&&recoveryToken&&!socket.connected)socket.connect();});
window.addEventListener('pagehide',()=>{if(active)quickPause();});
window.addEventListener('pageshow',()=>{if(recoveryToken&&!socket.connected)socket.connect();});
window.addEventListener('online',()=>{if(recoveryToken&&!socket.connected)socket.connect();});
document.addEventListener('keydown',e=>{
 if(e.key==='Tab'&&active&&phase==='playing'){e.preventDefault();if(e.repeat)return;weapon=(weapon+1)%WEAPONS.length;buildWeapon(weapon);sendInput();return;}
 if(e.key==='Escape'&&active&&activeLook!=='lock')pauseMenu();
 if(active&&config.device==='keyboard'&&['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase())){e.preventDefault();held.add(e.key.toLowerCase());}
});
document.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()));
function sendInput(){if(!joined||recovering||!socket.connected||phase!=='playing')return;socket.volatile.emit('input',{yaw,pitch,weapon,move:active&&forward,moveForward:active?walkAmount:0,moveStrafe:active?strafeAmount:0,fire:active&&(firing||held.has(' ')),autoFire:active&&config.autofire,assist:config.assist});}
setInterval(sendInput,33);
setInterval(()=>{if(joined&&!recovering&&socket.connected&&lastStateAt&&performance.now()-lastStateAt>5000){recover();}},2000);
function flash(txt,ms=2000){$('notice').textContent=txt;noticeUntil=performance.now()+ms;}
function feed(txt){const d=el('div');d.textContent=txt;$('feed').prepend(d);while($('feed').children.length>4)$('feed').lastChild.remove();setTimeout(()=>d.remove(),4800);}
function burst(x,y,z,c,large=false){const m=mesh(new T.SphereGeometry(large?1:.22,10,8),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.85}),x,y,z,scene,false);effects.push({m,born:performance.now(),life:large?500:210,large});}
socket.on('events',events=>{for(const e of events){if(e.type==='fire'){sound('fire',e.id===myId?null:e,.48);if(e.id===myId)recoil=.12;}if(e.type==='hit'){if(e.from===myId){hitUntil=performance.now()+180;sound('hit',null,.55);}if(e.to===myId){damageUntil=performance.now()+260;}}if(e.type==='explosion'){burst(e.x,e.y,e.z,0xffa854,true);sound('explosion',e,.65);}if(e.type==='impact'){burst(e.x,e.y,e.z,WEAPONS[e.weapon].color);}if(e.type==='tag'){feed(e.text);if(e.from===myId||e.to===myId)sound('tag',null,.55);}if(e.type==='notice')flash(e.text,3500);}});
function endScreen(s){if(winShown)return;winShown=true;active=false;paused=true;clearInput();document.exitPointerLock?.();const winner=s.players.find(p=>p.id===s.winner);sound('victory',null,.8);showOverlay('<div class="trophy">✦</div><div class="eyebrow">ISLAND CHAMPION</div><h1 class="victory-title">'+winner?.name+' wins!</h1><p>'+winner?.score+' tags · The island is yours.</p><table><thead><tr><th>PLAYER</th><th>TAGS</th><th>TAGGED</th><th>SHOTS</th><th>DAMAGE</th></tr></thead><tbody>'+[...s.players].sort((a,b)=>b.score-a.score).map(p=>'<tr><td style="color:'+col(p.name)+'">'+p.name+'</td><td>'+p.score+'</td><td>'+p.deaths+'</td><td>'+p.shots+'</td><td>'+p.damage+'</td></tr>').join('')+'</tbody></table><button class="primary" id="rematch">Play another match</button><button class="ghost" id="modalLeave">Return to menu</button>');$('rematch').onclick=()=>socket.emit('rematch');$('modalLeave').onclick=leave;for(let i=0;i<100;i++){let q=el('i');q.style.cssText='left:'+Math.random()*100+'%;background:'+['#ffe083','#68e6cf','#ff7c84','#67bfff'][i%4]+';--duration:'+(2+Math.random()*4)+'s;--drift:'+((Math.random()-.5)*260)+'px;animation-delay:'+Math.random()*1.4+'s';$('confetti').append(q);setTimeout(()=>q.remove(),8000);}}
function returnLobby(){active=false;paused=true;gameVisible=false;winShown=false;weaponRoot.visible=false;document.exitPointerLock?.();hideOverlay();document.body.classList.remove('in-game');$('hud').classList.add('hidden');$('menu').classList.remove('hidden');$('landmark').classList.remove('hidden');$('lobby').classList.remove('hidden');$('choose').classList.add('hidden');$('feed').replaceChildren();for(const id of actors.keys())removeActor(id);for(const m of bulletMeshes.values())scene.remove(m);bulletMeshes.clear();lobbyUI();}
function updateHud(s,me){$('scoreboard').innerHTML='<div class="score-title">'+(practice?'PRACTICE':'SCOREBOARD')+'</div>'+s.players.map(p=>'<div class="score-player"><i style="background:'+col(p.name)+'"></i>'+p.name+(p.bot?' · AI':'')+'<b>'+p.score+'</b></div>').join('');$('matchinfo').innerHTML=(practice?'PRACTICE':'FIRST TO '+s.settings.goal)+'<div class="little">'+Math.floor(s.elapsed/60)+':'+String(Math.floor(s.elapsed%60)).padStart(2,'0')+' · '+Math.round(s.settings.speed*100)+'% SPEED</div>';
 $('hp').textContent=me.hp+' / '+s.settings.health;$('hpFill').style.width=me.hp/s.settings.health*100+'%';$('hpFill').parentElement.classList.toggle('low',me.hp<s.settings.health*.3);$('shield').textContent=me.shield>0?'◆ Spawn shield '+Math.ceil(me.shield)+'s':me.charging?'⚡ Recharging '+me.charging:'';
 $('weaponName').textContent=WEAPONS[weapon].name;$('ammoNumber').textContent=me.ammo[weapon]===-1?'∞':me.ammo[weapon];$('weapons').innerHTML=WEAPONS.map((w,i)=>'<div class="weapon-slot '+(i===weapon?'active':'')+'" style="color:'+(i===weapon?'#ffe09c':'#'+w.color.toString(16))+'">'+['✧','≋','⋯','◈','↻'][i]+'<small>'+['LASER','PLASMA','SCATTER','ROCKET','RICO'][i]+'</small></div>').join('');
 if(me.respawn>0)$('status').textContent='Tagged! Respawning in '+Math.ceil(me.respawn)+'…';else if(me.charging)$('status').textContent=me.charging==='ammo'?'⚡ Replenishing ammunition':'✚ Restoring energy';else if(me.shield>0)$('status').textContent='Spawn shield active';else if(activeLook==='edge'&&!helpShown)$('status').textContent='Move mouse toward edges to look around · Middle click for menu';else $('status').textContent='';
 if(me.charging&&!wasCharging)sound('charge',null,.42);wasCharging=!!me.charging;
}
function handleState(s){if(!joined||recovering)return;state=s;lastStateAt=performance.now();const me=s.players.find(p=>p.id===myId);if(!me)return;
 if(s.phase!==phase){const prev=phase;phase=s.phase;if(phase==='playing'){lastSpawn=0;winShown=false;startScreen();}else if(phase==='ended')endScreen(s);else if(prev!=='lobby')returnLobby();}
 if(phase==='lobby')return;
 if(me.spawnId!==lastSpawn){lastSpawn=me.spawnId;myPos={x:me.x,z:me.z};yaw=me.yaw;pitch=me.pitch;weapon=me.weapon;clearInput();buildWeapon(weapon);}else if(dist(myPos,me)>2.2){myPos={x:me.x,z:me.z};}else{myPos.x+=(me.x-myPos.x)*.20;myPos.z+=(me.z-myPos.z)*.20;}
 if(me.ammo[weapon]===0&&me.weapon===0){weapon=0;buildWeapon(weapon);}
 updateHud(s,me);let ids=new Set();for(const p of [...s.players,...s.targets]){if(p.id===myId)continue;ids.add(p.id);let a=actors.get(p.id);if(!a){a=actor(p.id,p.name||'TARGET',!p.name);a.g.position.set(p.x,0,p.z);}a.target=p;a.g.visible=p.hp>0;a.shield.visible=p.shield>0;if(a.lastHp!==p.hp||a.lastShield!==!!p.shield){a.label.update(p.hp,p.name?s.settings.health:100,p.shield>0);a.lastHp=p.hp;a.lastShield=!!p.shield;}}
 for(const id of actors.keys())if(!ids.has(id))removeActor(id);
 const bIds=new Set();for(const b of s.bullets){bIds.add(b.id);let m=bulletMeshes.get(b.id);if(!m){const material=new T.MeshBasicMaterial({color:WEAPONS[b.weapon].color});m=mesh(new T.CapsuleGeometry(b.weapon===3?.13:.065,b.weapon===3?.34:.55,3,6),material,b.x,b.y,b.z,scene,false);bulletMeshes.set(b.id,m);}m.target=b;m.position.set(b.x,b.y,b.z);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(b.d.x,b.d.y,b.d.z));}
 for(const [id,m] of bulletMeshes)if(!bIds.has(id)){scene.remove(m);bulletMeshes.delete(id);}
}
socket.on('state',handleState);
const map=$('map'),g=map.getContext('2d');
function drawRadar(){if(!state||!gameVisible)return;const R=105,center=110,scale=2.65;g.clearRect(0,0,220,220);g.save();g.beginPath();g.arc(center,center,R,0,Math.PI*2);g.clip();g.fillStyle='#143b45';g.fillRect(0,0,220,220);g.strokeStyle='#79a3a32d';g.lineWidth=1;for(let r=25;r<=R;r+=25){g.beginPath();g.arc(center,center,r,0,Math.PI*2);g.stroke();}g.save();g.translate(center,center);g.rotate(-yaw);g.translate(-myPos.x*scale,-myPos.z*scale);
 g.fillStyle='#477277';g.fillRect(-LIMIT*scale,-LIMIT*scale,LIMIT*scale*2,LIMIT*scale*2);for(const b of BOXES){g.fillStyle=b.kind==='wall'?'#a4c2b5':'#668c82';g.fillRect((b.x-b.w/2)*scale,(b.z-b.d/2)*scale,b.w*scale,b.d*scale);}
 for(const s of STATIONS){g.fillStyle=s.type==='ammo'?'#5de2ff':'#91fcb4';g.beginPath();g.arc(s.x*scale,s.z*scale,3,0,Math.PI*2);g.fill();}
 const show=state.settings.radar==='always'||(state.settings.radar==='periodic'&&state.elapsed%7<3);$('radarStatus').textContent=state.settings.radar==='off'?'OFF':show?'LIVE':'SCAN';
 if(show)for(const p of state.players){if(p.id===myId||p.hp<=0)continue;let x=(p.x-myPos.x)*scale,z=(p.z-myPos.z)*scale;const len=Math.hypot(x,z);const factor=Math.min(1,91/Math.max(1,len));g.fillStyle=col(p.name);g.shadowColor=col(p.name);g.shadowBlur=7;g.beginPath();g.arc(myPos.x*scale+x*factor,myPos.z*scale+z*factor,5.6,0,Math.PI*2);g.fill();g.shadowBlur=0;}
 g.restore();g.fillStyle='#eefcff';g.beginPath();g.moveTo(110,99);g.lineTo(104,116);g.lineTo(110,112);g.lineTo(116,116);g.closePath();g.fill();g.restore();g.strokeStyle='#b9d6d5';g.lineWidth=2;g.beginPath();g.arc(center,center,R,0,Math.PI*2);g.stroke();}
let prev=performance.now(),frame=0;
function animate(now){requestAnimationFrame(animate);const dt=Math.min(.055,(now-prev)/1000);prev=now;frame++;
 controllerFrame(dt,now);
 if(gameVisible&&state){const me=state.players.find(p=>p.id===myId);if(me){if(active&&me.hp>0&&phase==='playing'){
 if(!isPadDevice(config.device)){if(activeLook==='lock'){const mult=.00085+config.sensitivity*.000062;const smooth=config.smooth?.68:1;const dx=mouseDX*smooth,dy=mouseDY*smooth;mouseDX-=dx;mouseDY-=dy;yaw+=dx*mult;pitch=clamp(pitch-dy*mult,-1.05,1.05);}else{const dead=.15;const f=x=>Math.abs(x)<dead?0:Math.sign(x)*Math.pow((Math.abs(x)-dead)/(1-dead),1.4);yaw+=f(edgeX)*dt*(.65+config.sensitivity*.035);pitch=clamp(pitch-f(edgeY)*dt*(.4+config.sensitivity*.018),-.9,.9);}
 walkAmount=forward?1:0;strafeAmount=0;if(config.device==='keyboard'){walkAmount=Math.max(0,walkAmount,Number(held.has('w')||held.has('arrowup')))-Number(held.has('s')||held.has('arrowdown'));strafeAmount=Number(held.has('d')||held.has('arrowright'))-Number(held.has('a')||held.has('arrowleft'));}}
 const norm=Math.max(1,Math.hypot(walkAmount,strafeAmount)),d=direction(yaw),r=direction(yaw+Math.PI/2),speed=dt*7.5*state.settings.speed/norm;
 if(walkAmount||strafeAmount)move(myPos,(d.x*walkAmount+r.x*strafeAmount)*speed,(d.z*walkAmount+r.z*strafeAmount)*speed);}
 camera.position.set(myPos.x,EYE+(active&&(walkAmount||strafeAmount)&&me.hp>0?Math.sin(now*.012)*.035:0),myPos.z);camera.rotation.set(pitch,-yaw,0,'YXZ');weaponRoot.visible=me.hp>0;recoil=Math.max(0,recoil-dt*.8);weaponRoot.position.set(.48+((walkAmount||strafeAmount)?Math.sin(now*.009)*.015:0),-.45+((walkAmount||strafeAmount)?Math.cos(now*.012)*.013:0),-.8+recoil);weaponRoot.rotation.x=-recoil*.6;
 if(frame%3===0)drawRadar();}}
 else{let a=now*.000045+.4;camera.position.set(29+Math.sin(a)*7,15+Math.cos(a)*5,44+Math.cos(a)*8);camera.lookAt(8,1,0);}
 for(const a of actors.values()){if(!a.target)continue;const p=a.target;a.g.position.lerp(new T.Vector3(p.x,0,p.z),Math.min(1,dt*14));if(p.name)a.g.rotation.y=-p.yaw;}
 for(const m of bulletMeshes.values()){let b=m.target;if(!b)continue;const travel=WEAPONS[b.weapon].speed*(state?.settings.speed||.6)*dt;m.position.addScaledVector(new T.Vector3(b.d.x,b.d.y,b.d.z),travel);}
 dog.position.x=-4+Math.sin(now*.00029)*2.2;dog.position.z=-32+Math.cos(now*.00029)*1.7;dog.rotation.y=-now*.00029;dog.position.y=.035*Math.sin(now*.012);
 for(const r of rings){r.rotation.y=now*.001;r.position.y=1.65+.14*Math.sin(now*.003+r.position.x);}
 for(let i=effects.length-1;i>=0;i--){let e=effects[i],t=(now-e.born)/e.life;if(t>=1){scene.remove(e.m);e.m.geometry.dispose();e.m.material.dispose();effects.splice(i,1);}else{e.m.scale.setScalar(1+t*(e.large?3:1));e.m.material.opacity=(1-t)*.8;}}
 if(now>noticeUntil)$('notice').textContent='';$('hitmarker').style.display=now<hitUntil?'block':'none';$('damage').style.opacity=now<damageUntil?'.65':'0';
 renderer.render(scene,camera);
}
requestAnimationFrame(animate);addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});namesUI();
