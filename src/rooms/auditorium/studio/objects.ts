import { HALL } from "../hall-speakers.ts";
import { AUDITORIUM as A, LISTENER, type Point } from "../layout.ts";
import { EAR_Y } from "../hall-speakers.ts";
import { HEIGHT, LEFT_SIDE, LFE, REAR, TOP, isSub } from "./channels.ts";

export type PathPoint = Point & {time:number};
export type SoundObject = Point & {size:number; path?:PathPoint[]; stream:Float32Array};
export const rails=HALL.map((speaker,i)=>{
  const rear=i>=REAR && i<LFE, overhead=i>=HEIGHT;
  const travel=i<LEFT_SIDE || isSub(i)?0:rear?.87:i>=TOP?1.22:1.52;
  const axis=rear?"z" as const:"x" as const;
  const home={x:speaker.x,y:speaker.y,z:speaker.z};
  if (travel) {
    if (rear) home.x=A.x2+.54;
    else if (overhead) home.y=A.height+.52;
    else home.z=A.z+Math.sign(home.z-A.z)*10.05;
  }
  return {home,travel,axis,base:home[axis]};
});
export const coords=()=>Float32Array.from(rails.flatMap(({home:p})=>[p.x,p.y,p.z]));
// Original positions, 42 peaks and 48 object slots remain byte-offset
// compatible; the local diagnostic tail never crosses a party connection.
export const meters=126, dots=168, objectEnd=dots+48*4;
export const railTargets=objectEnd,railSpeeds=railTargets+42,railState=railSpeeds+42,railClock=railState+1,railReduced=railClock+1,frameSize=railReduced+1;
export function initializeRailFrame(frame:Float32Array){
  frame.set(coords());rails.forEach((rail,i)=>{frame[railTargets+i]=rail.base;frame[railSpeeds+i]=0;});
  frame[railState]=0;frame[railClock]=0;frame[railReduced]=0;
}
export const telemetry=new Float32Array(frameSize);
initializeRailFrame(telemetry);
export function quietest(levels:Float32Array, start=0) {
  let best=start;
  for(let i=start+1;i<levels.length;i++) if(levels[i]<levels[best]) best=i;
  return best;
}
export const BED_VOICES=6;
// The first six slots are continuous upmix analysis voices. New independent
// streams can only use or steal one of the remaining physical object slots.
export function objectVoiceSlot(levels:Float32Array) {
  const free=levels.indexOf(0,BED_VOICES);
  return free<0?quietest(levels,BED_VOICES):free;
}
// A short smoothstep fades arbitrary PCM streams to/from zero without
// changing their timing, and avoids deleting tiny diagnostic transients.
export function objectEnvelope(index:number,length:number,fade:number) {
  const ramp=Math.min(fade,Math.floor(length/4));
  if(ramp<=1)return 1;
  const t=Math.max(0,Math.min(1,index/ramp,(length-1-index)/ramp));
  return t*t*(3-2*t);
}
// Positive vector bases around the reference seat. Solve the best enclosing
// triangle among the six closest directions, falling back to a projected edge.
export class Panner {
  private u=new Float64Array(126);
  private ids=new Int16Array(6);
  private scores=new Float64Array(6);
  update(p:Float32Array) {
    for(let i=0;i<126;i+=3){
      const x=p[i]-LISTENER.x,y=p[i+1]-EAR_Y,z=p[i+2]-LISTENER.z;
      const d=Math.hypot(x,y,z)||1;
      this.u[i]=x/d;this.u[i+1]=y/d;this.u[i+2]=z/d;
    }
  }
  gains(p:Float32Array,x:number,y:number,z:number,size:number,out:Float32Array) {
    out.fill(0);
    if(!Number.isFinite(x+y+z+size)) return;
    const a=x-LISTENER.x,b=y-EAR_Y,c=z-LISTENER.z,d=Math.hypot(a,b,c)||1;
    const {ids,scores,u}=this;
    scores.fill(-Infinity);
    for(let i=0;i<42;i++){
      const k=i*3;
      if(Math.abs(x-p[k])+Math.abs(y-p[k+1])+Math.abs(z-p[k+2])<.0001){out[i]=1;return;}
      if(isSub(i)) continue;
      const score=(u[k]*a+u[k+1]*b+u[k+2]*c)/d;
      let j=5;
      if(score<=scores[j]) continue;
      while(j && score>scores[j-1]){ids[j]=ids[j-1];scores[j]=scores[j-1];j--;}
      ids[j]=k;scores[j]=score;
    }
    let found=false;
    for(let j=1;j<5&&!found;j++) for(let k=j+1;k<6;k++){
      const l=ids[0],m=ids[j],n=ids[k];
      const det=this.cross(l,m,u[n],u[n+1],u[n+2]);
      if(Math.abs(det)<1e-6) continue;
      const r=this.cross(m,n,a,b,c)/det,s=this.cross(n,l,a,b,c)/det,t=this.cross(l,m,a,b,c)/det;
      if(Math.min(r,s,t)<-1e-5 || r+s+t<1e-6) continue;
      out[l/3]=Math.max(0,r/d);out[m/3]=Math.max(0,s/d);out[n/3]=Math.max(0,t/d);
      found=true;break;
    }
    if(!found){
      const t=(1-scores[0]+1e-6)/(2-scores[0]-scores[1]+2e-6);
      out[ids[0]/3]=1-t;out[ids[1]/3]=t;
    }
    let power=0;
    for(let i=0;i<6;i++){
      const k=ids[i]/3;
      out[k]+=Math.min(1,Math.max(0,size))*.32;
      power+=out[k]*out[k];
    }
    const scale=1/Math.sqrt(power||1);
    for(let i=0;i<6;i++) out[ids[i]/3]*=scale;
  }
  private cross(i:number,j:number,x:number,y:number,z:number){
    const u=this.u;
    return x*(u[i+1]*u[j+2]-u[i+2]*u[j+1])+y*(u[i+2]*u[j]-u[i]*u[j+2])+z*(u[i]*u[j+1]-u[i+1]*u[j]);
  }
}
