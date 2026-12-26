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
