export const PHONE_EDGE_MODES=["either","left","right","off"] as const;
export type PhoneEdgeMode=typeof PHONE_EDGE_MODES[number];
type XY={x:number;y:number};
type StageRect={left:number;right:number;top:number;bottom:number};
export const EDGE_SWIPE={width:30,bottomInset:20,topInset:126,minLift:74,maxSide:30,maxMs:700} as const;
// Reserve the small lower-side bands, not the system home-indicator area
// or the central movement surface. Coordinates are CSS pixels from the
// actual stage, regardless of render resolution and device rotation.
export function phoneEdgeStart(p:XY,rect:StageRect|undefined,mode:PhoneEdgeMode){
 if(!rect||mode==="off"||![p.x,p.y,rect.left,rect.right,rect.top,rect.bottom].every(Number.isFinite))return false;
 if(rect.right-rect.left<260||rect.bottom-rect.top<220)return false;
 const y=rect.bottom-p.y;if(y<EDGE_SWIPE.bottomInset||y>EDGE_SWIPE.topInset)return false;
 const l=p.x-rect.left,r=rect.right-p.x;
 return (mode==="either"||mode==="left")&&l>=0&&l<=EDGE_SWIPE.width||(mode==="either"||mode==="right")&&r>=0&&r<=EDGE_SWIPE.width;
}
export function phoneEdgeMotion(start:XY,point:XY,elapsed:number):"pending"|"open"|"cancel"{
 if(![start.x,start.y,point.x,point.y,elapsed].every(Number.isFinite)||elapsed<0||elapsed>EDGE_SWIPE.maxMs)return "cancel";
 const dx=Math.abs(point.x-start.x),dy=start.y-point.y;
 if(dx>EDGE_SWIPE.maxSide||dy< -18)return "cancel";
 return dy>=EDGE_SWIPE.minLift&&dy>=dx*2?"open":"pending";
}
