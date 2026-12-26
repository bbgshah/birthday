import { BALL_RADIUS,COURT,HOOP,SHOT } from "./court-layout.ts";
const G=9.81,STEP=1/120,FLIGHT=1.50;
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
type Position={x:number;y:number;z:number};
const RIM_TUBE=.022;
export function rimNormal(p:Position){
  const dx=p.x-HOOP.x,dz=p.z-HOOP.z,r=Math.hypot(dx,dz);
  if(r<1e-8)return null;
  const q={x:HOOP.x+HOOP.radius*dx/r,y:HOOP.y,z:HOOP.z+HOOP.radius*dz/r};
  const nx=p.x-q.x,ny=p.y-q.y,nz=p.z-q.z,d=Math.hypot(nx,ny,nz);
  const reach=BALL_RADIUS+RIM_TUBE;
  if(d>=reach||!Number.isFinite(d))return null;
  if(d<1e-8)return {x:0,y:1,z:0,depth:reach};
  return {x:nx/d,y:ny/d,z:nz/d,depth:reach-d};
}
export function courtPower(now:number){
  return .5+.5*Math.sin((Number.isFinite(now)?now:0)*.0022);
}
export function createCourtShot(position:Position){
  let active=false,attempts=0,made=0,vx=0,vy=0,vz=0,acc=0,age=0,scored=false,launchMade=0,authoritativeScore=false;
  const home=()=>{position.x=SHOT.x;position.y=SHOT.y;position.z=SHOT.z;active=false;acc=age=0;vx=vy=vz=0;};
  home();
  function launch(power:number){
    if(active||!Number.isFinite(power))return false;
    const factor=.955+.09*clamp(power,0,1);
    home();active=true;scored=false;authoritativeScore=false;launchMade=made;attempts++;
    vx=(HOOP.x-SHOT.x)/FLIGHT*factor;
    vy=((HOOP.y-SHOT.y)+.5*G*FLIGHT*FLIGHT)/FLIGHT*factor;
    return true;
  }
  function one(){
    const before={...position};
    vy-=G*STEP;position.x+=vx*STEP;position.y+=vy*STEP;position.z+=vz*STEP;
    // At 120 Hz a high-speed ball moves only a fraction of its diameter
    // per step; sample both endpoints and midpoint for narrow rim contact.
    const mid={x:(before.x+position.x)*.5,y:(before.y+position.y)*.5,z:(before.z+position.z)*.5};
    const hit=rimNormal(position)||rimNormal(mid);
    if(hit){
      const dot=vx*hit.x+vy*hit.y+vz*hit.z;
      if(dot<0){vx-=1.6*dot*hit.x;vy-=1.6*dot*hit.y;vz-=1.6*dot*hit.z;}
      position.x+=hit.x*(hit.depth+.002);position.y+=hit.y*(hit.depth+.002);position.z+=hit.z*(hit.depth+.002);
    }
    if(!hit&&!scored&&vy<0&&before.y>HOOP.y&&position.y<=HOOP.y){
      const t=(before.y-HOOP.y)/(before.y-position.y);
      const x=before.x+(position.x-before.x)*t,z=before.z+(position.z-before.z)*t;
      if(Math.hypot(x-HOOP.x,z-HOOP.z)<HOOP.radius-BALL_RADIUS+.043){if(!authoritativeScore)made=Math.min(attempts,Math.max(made,launchMade+1));scored=true;}
    }
    if(position.y<=BALL_RADIUS+.043){
      position.y=BALL_RADIUS+.043;
      vy=Math.abs(vy)<.55?0:Math.abs(vy)*.57;
      vx*=.78;vz*=.78;
      if(vy===0){vx*=.985;vz*=.985;}
    }
    for(const axis of ["x","z"] as const){
      const min=axis==="x"?COURT.x1:COURT.z1,max=axis==="x"?COURT.x2:COURT.z2;
      const next=clamp(position[axis],min+BALL_RADIUS,max-BALL_RADIUS);
      if(next!==position[axis]){position[axis]=next;if(axis==="x")vx*=-.52;else vz*=-.52;}
    }
    age+=STEP;
    if(age>5.5||(age>2.2&&position.y<BALL_RADIUS+.048&&Math.hypot(vx,vy,vz)<.18))home();
  }
  return {
    launch,active:()=>active,
    advance(dt:number){if(!active||!Number.isFinite(dt)||dt<=0)return;acc+=Math.min(dt,.12);while(active&&acc>=STEP){acc-=STEP;one();}},
    score:()=>({attempts,made}),
    setScore(next:{attempts:number;made:number},authoritative=false){if(Number.isInteger(next.attempts)&&Number.isInteger(next.made)&&next.attempts>=0&&next.attempts<=1e6&&next.made>=0&&next.made<=next.attempts){if(next.attempts<attempts)home();attempts=next.attempts;made=next.made;if(authoritative)authoritativeScore=true;}},
    reset(){home();attempts=made=0;},
  };
}
