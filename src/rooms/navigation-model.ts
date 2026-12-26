export type GroundPoint={x:number;z:number};
export type Walkable=(x:number,z:number,previous:GroundPoint)=>boolean;

/** Bound collision sampling independently of the presentation frame or a
 * sudden input displacement. Preserve the existing x/z sliding convention. */
export function sweepGround(from:GroundPoint,to:GroundPoint,walkable:Walkable,maxStep=.055):GroundPoint{
  if(![from.x,from.z,to.x,to.z,maxStep].every(Number.isFinite)||maxStep<=0)return {...from};
  const dx=to.x-from.x,dz=to.z-from.z;
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/maxStep));
  if(n>128)return {...from}; // never turn a teleport into walkable travel
  let x=from.x,z=from.z;
  for(let i=0;i<n;i++){
    const old={x,z},nx=x+dx/n,nz=z+dz/n;
    if(walkable(nx,nz,old)){x=nx;z=nz;continue;}
    if(walkable(nx,z,old))x=nx;
    if(walkable(x,nz,old))z=nz;
  }
  return {x,z};
}

/** Seats may be surrounded by furniture, or an interactive door may have
 * closed since the authored exit was chosen. Prefer the designed aisle,
 * then nearby validated points; the player's original position is last. */
export function findStandingExit(preferred:GroundPoint,entry:GroundPoint,valid:(p:GroundPoint)=>boolean):GroundPoint|null{
  if(![preferred.x,preferred.z,entry.x,entry.z].every(Number.isFinite))return null;
  if(valid(preferred))return {...preferred};
  const angle=Math.atan2(entry.z-preferred.z,entry.x-preferred.x);
  for(const radius of [.2,.4,.65,.9]){
    for(const turn of [0,1,-1,2,-2,3,-3,4]){
      const a=angle+turn*Math.PI/4;
      const p={x:preferred.x+Math.cos(a)*radius,z:preferred.z+Math.sin(a)*radius};
      if(valid(p))return p;
    }
  }
  return valid(entry)?{...entry}:null;
}

/** Visual floor easing never changes the physical collision floor.
 * Snap a large discontinuity, a lift or a long-pause frame, and omit
 * the extra bob/roll through the reduced-motion setting. */
export function easedFloor(current:number,target:number,dt:number,snap=false){
  if(!Number.isFinite(target))return current;
  if(snap||!Number.isFinite(current)||Math.abs(current-target)>.58||!Number.isFinite(dt)||dt<0||dt>.22)return target;
  return current+(target-current)*(1-Math.exp(-dt*13));
}
