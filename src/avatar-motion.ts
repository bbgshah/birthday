// Native cosmetic animation only. No new network state or tracking fields.
const TAU=Math.PI*2;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export const avatarStepDt=(dt:number)=>Number.isFinite(dt)&&dt>0?Math.min(.10,dt):0;
export const avatarAngle=(radians:number)=>Math.atan2(Math.sin(radians),Math.cos(radians));
export const avatarCorrection=(distance:number)=>Number.isFinite(distance)&&distance>1.8;
export const avatarTeleport=(distance:number)=>Number.isFinite(distance)&&distance>6;
export function avatarDetail(compact:boolean){
 return compact?{torso:12,head:14,headRings:10,hair:12,hairRings:8,limb:7,limbRings:3,small:8,smallRings:5,tag:256}:
 {torso:20,head:20,headRings:14,hair:18,hairRings:10,limb:10,limbRings:4,small:10,smallRings:7,tag:512};
}
export function createAvatarMotion(id:string){
 let phase=0,speed=0,quiet=0,clock=0;
 const hash=[...id].reduce((v,c)=>(Math.imul(v,31)+c.charCodeAt(0))>>>0,17);
 const blinkPeriod=3.7+(hash%140)/100,blinkOffset=(hash%300)/100;
 function reset(suppress=.30){speed=0;phase=0;quiet=Math.max(0,suppress);}
 function update(moved:number,dt:number,seated:boolean){
  dt=avatarStepDt(dt);if(dt===0)return read();
  clock=(clock+dt)%3600;quiet=Math.max(0,quiet-dt);
  const distance=Number.isFinite(moved)?clamp(moved,0,.35):0;
  // A correction/sitting transition must not invent running strides.
  const target=seated||quiet>0?0:clamp(distance/dt,0,3.4);
  speed+=(target-speed)*(1-Math.exp(-13*dt));
  if(speed<.025)speed=0;
  if(target>.10&&quiet===0)phase=(phase+distance*7)%TAU;
  return read();
 }
 function read(){
  const walk=clamp(speed/1.5,0,1),swing=Math.sin(phase)*Math.min(.58,speed*.26);
  const blink=(clock+blinkOffset)%blinkPeriod,close=blink<.16?Math.sin(Math.PI*blink/.16)**2:0;
  return {phase,speed,walk,swing,bob:(Math.cos(phase*2)-1)*.008*walk,roll:Math.sin(phase)*.028*walk,
   breath:Math.sin(clock*2)*.0025*(1-walk),blink:1-.92*close};
 }
 return {update,reset,read};
}
