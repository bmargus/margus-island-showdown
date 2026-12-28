export const PAD_DEFAULTS={device:'mouse',deadzone:15,padSmoothing:150,invertY:false,adaptiveWalk:'toggle',lookX:0,lookY:1,moveX:0,moveY:1,fireBtn:7,walkBtn:0,weaponBtn:2,menuBtn:9,padSelect:-1,padCenter:[]};
export const isPadDevice=d=>d==='adaptive'||d==='gamepad';
export function axis(raw,center=0,dead=15){const value=Math.max(-1,Math.min(1,(Number(raw)||0)-(Number(center)||0))),zone=Math.max(0,Math.min(.5,dead/100));return Math.abs(value)<=zone?0:Math.sign(value)*(Math.abs(value)-zone)/(1-zone);}
export function reading(pad,settings,previous,dt){
 const raw=i=>Number(pad?.axes?.[i])||0;
 const read=i=>axis(raw(i),settings.padCenter?.[i],settings.deadzone);
 const time=settings.padSmoothing/1000,alpha=time>0?1-Math.exp(-dt/time):1;
 const smooth=(a,b)=>Math.abs(b)<.001?0:a+(b-a)*alpha;
 const lx=smooth(previous.lx||0,read(settings.lookX)),ly=smooth(previous.ly||0,read(settings.lookY));
 const mx=smooth(previous.mx||0,read(settings.moveX)),my=smooth(previous.my||0,read(settings.moveY));
 return {lx,ly,mx,my,rawX:raw(settings.lookX),rawY:raw(settings.lookY)};
}
export const down=(pad,i)=>!!(Number.isInteger(i)&&i>=0&&(pad?.buttons?.[i]?.pressed||pad?.buttons?.[i]?.value>.5));
