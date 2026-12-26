import {isLookDrag} from "./seated-look.ts";

type Gesture={id:number;x0:number;y0:number;x:number;y:number;at:number;look:boolean;draggable:boolean;haptic:boolean};
type Tap={x:number;y:number;haptic:boolean};
export function createPointerGesture(){
 let active:Gesture|null=null;
 const owns=(id:number)=>active?.id===id;
 function cancel(id?:number){
  if(id===undefined||owns(id))active=null;
 }
 return {
  owns,active:()=>active!==null,
  begin(id:number,x:number,y:number,at:number,draggable:boolean,haptic:boolean){
   if(active||![id,x,y,at].every(Number.isFinite))return false;
   active={id,x0:x,y0:y,x,y,at,look:false,draggable,haptic};
   return true;
  },
  move(id:number,x:number,y:number){
   if(!active||!owns(id)||!Number.isFinite(x)||!Number.isFinite(y))return;
   active.x=x;active.y=y;
   if(isLookDrag(x-active.x0,y-active.y0))active.look=true;
  },
  // Treat tiny tap jitter as a tap, not a walking joystick. Once a
  // deliberate stroke crosses the dead zone it remains a drag even if
  // the pointer subsequently returns to its starting location.
  drag(){return active?.draggable&&active.look?active:null;},
  finish(id:number,x:number,y:number,at:number,cancelled=false):Tap|null{
   if(!active||!owns(id))return null;
   const g=active;active=null;
   if(cancelled||![x,y,at].every(Number.isFinite)||g.look||isLookDrag(x-g.x0,y-g.y0)||at<g.at||at-g.at>=420)return null;
   return {x,y,haptic:g.haptic};
  },
  cancel,
 };
}
type GestureController=ReturnType<typeof createPointerGesture>;
type InputOptions={
 beforeDown:(e:PointerEvent)=>boolean;
 draggable:()=>boolean;
 captureTarget:(e:PointerEvent)=>HTMLElement;
 onTap:(tap:Tap)=>void;
};
export function bindPointerGesture(stage:HTMLElement,signal:AbortSignal,gesture:GestureController,options:InputOptions){
 stage.addEventListener("pointerdown",e=>{
  if(e.button!==0||gesture.active()||!options.beforeDown(e))return;
  const target=options.captureTarget(e),draggable=options.draggable();
  if(!gesture.begin(e.pointerId,e.clientX,e.clientY,performance.now(),draggable,target!==stage))return;
  if(draggable){try{target.setPointerCapture(e.pointerId);}catch{/* Continue through window listeners if capture is denied. */}}
 },{signal});
 window.addEventListener("pointermove",e=>{
  if(!gesture.owns(e.pointerId))return;
  // A mouse release outside the document can omit pointerup. Re-entering
  // with no buttons pressed must not leave a virtual joystick latched.
  if(e.pointerType==="mouse"&&e.buttons===0){gesture.cancel(e.pointerId);return;}
  gesture.move(e.pointerId,e.clientX,e.clientY);
 },{capture:true,signal});
 const end=(e:PointerEvent)=>{
  const tap=gesture.finish(e.pointerId,e.clientX,e.clientY,performance.now(),e.type==="pointercancel");
  if(tap)options.onTap(tap);
 };
 window.addEventListener("pointerup",end,{capture:true,signal});
 window.addEventListener("pointercancel",end,{capture:true,signal});
 stage.addEventListener("lostpointercapture",e=>gesture.cancel(e.pointerId),{signal});
 window.addEventListener("blur",()=>gesture.cancel(),{signal});
 document.addEventListener("visibilitychange",()=>gesture.cancel(),{signal});
 signal.addEventListener("abort",()=>gesture.cancel(),{once:true});
}
