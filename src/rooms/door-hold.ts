// A player already crossing an open door takes priority over a close
// request, regardless of whether that person is local or connected.
export function manualDoorTarget(requested:boolean,localCrossing:boolean,remoteCrossing:boolean,alreadyOpen:boolean){
  return Number(requested||alreadyOpen&&(localCrossing||remoteCrossing));
}
export function cinemaDoorKey(x:number,z:number,floor:number){
  return "door:cinema:"+x+":"+z+":"+floor;
}

// A lazy room remains sealed without changing the user's requested state.
export function readyDoorTarget(goal: number, ready: boolean) {
  return ready ? goal : 0;
}

type CrossingPoint={x:number;y:number;z:number};
export function doorCrossing(p:CrossingPoint,previous:CrossingPoint|undefined,center:CrossingPoint,halfWidth:number){
  const half=[halfWidth+.28,.55,.68],axes=["x","y","z"] as const;
  const inside=(q:CrossingPoint)=>axes.every((axis,i)=>Math.abs(q[axis]-center[axis])<=half[i]);
  if(inside(p))return true;
  if(!previous||Math.hypot(p.x-previous.x,p.y-previous.y,p.z-previous.z)>4)return false;
  if(inside(previous))return true;
  // Slab intersection covers a short crossing between sampled poses.
  let lo=0,hi=1;
  for(let i=0;i<3;i++){
    const a=axes[i],start=previous[a]-center[a],speed=p[a]-previous[a],h=half[i];
    if(!Number.isFinite(start+speed))return false;
    if(Math.abs(speed)<1e-9){if(Math.abs(start)>h)return false;continue;}
    const a0=(-h-start)/speed,a1=(h-start)/speed;
    lo=Math.max(lo,Math.min(a0,a1));hi=Math.min(hi,Math.max(a0,a1));
    if(lo>hi)return false;
  }
  return true;
}
