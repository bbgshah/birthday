// A recovering backend may detach its canvas during disposal. Always
// attach the new canvas to the actual room stage, not just to the stale
// element's former parent. Keep the existing DOM identity and layer order.
type CanvasNode={id:string;parentNode:unknown;replaceWith(next:any):void};
type StageNode<T extends CanvasNode>={querySelector(selector:string):T|null;prepend(child:T):void};
export function mountRoomCanvas<T extends CanvasNode>(stage:StageNode<T>,previous:T,next:T){
 next.id=previous.id||"gl";
 if(next.parentNode===stage)return;
 if(previous.parentNode===stage)previous.replaceWith(next);
 else{
  const mounted=stage.querySelector("#gl");
  if(mounted&&mounted!==next)mounted.replaceWith(next);
  else stage.prepend(next);
 }
}


// A disposal or failed initialization may remove the prior canvas. Keep a
// context-free DOM slot while recovery opens a new renderer; this is not a
// second graphics context and must never be treated as renderer readiness.
export function ensureRoomCanvas<T extends CanvasNode>(stage:StageNode<T>,create:()=>T):T{
 const mounted=stage.querySelector("#gl");
 if(mounted)return mounted;
 const next=create();next.id="gl";stage.prepend(next);return next;
}
export function replaceRoomCanvasSlot<T extends CanvasNode>(stage:StageNode<T>,create:()=>T):T{
 const previous=stage.querySelector("#gl"),next=create();
 next.id="gl";
 if(previous)mountRoomCanvas(stage,previous,next);
 else stage.prepend(next);
 return next;
}
