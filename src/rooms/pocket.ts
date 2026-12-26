import {phoneInput} from "../phone-input.ts";
import {phoneEdgeStart,phoneEdgeMotion} from "../phone-edge-gesture.ts";
// Reserve a short, paired vertical stroke. Single-pointer look and walking stay unchanged.
let pocketSession:AbortController|undefined;
export function pocketControls(stage:HTMLElement, available:()=>boolean, cancelDrag:()=>void, toggle:()=>void, chat?:()=>void) {
  pocketSession?.abort();
  pocketSession=new AbortController();
  const {signal}=pocketSession;
  window.addEventListener("keydown",e=>{
    if (e.code!==phoneInput().shortcut || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing || e.defaultPrevented) return;
    if ((e.target as Element)?.closest?.("input,textarea,select,[contenteditable]:not([contenteditable=false])")) return;
    toggle();
  },{signal});
  const touches=new Map<number,{x:number;y:number;at:number;lift:number}>();
  let paired=false,edgeId:number|undefined;
  stage.addEventListener("pointerdown",e=>{
    if (e.pointerType!=="touch" || !available()) return;
    if (e.isPrimary) { touches.clear(); paired=false;edgeId=undefined; }
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY,at:e.timeStamp,lift:0});
    if(e.isPrimary&&touches.size===1&&phoneEdgeStart({x:e.clientX,y:e.clientY},stage.getBoundingClientRect?.(),phoneInput().edgeSwipe)){
      edgeId=e.pointerId;cancelDrag();e.stopImmediatePropagation();return;
    }
    if(touches.size>2){touches.clear();paired=false;edgeId=undefined;return;}
    if(touches.size===2)edgeId=undefined;
    if (touches.size!==2 || e.timeStamp-[...touches.values()][0].at>220) return;
    paired=true;
    cancelDrag();
    e.stopImmediatePropagation();
  },{capture:true,signal});
  window.addEventListener("pointermove",e=>{
    const finger=touches.get(e.pointerId);
    if (!finger || !available()){if(!available())reset();return;}
    if(edgeId===e.pointerId){
      const state=phoneEdgeMotion(finger,{x:e.clientX,y:e.clientY},e.timeStamp-finger.at);
      if(state==="open"){reset();cancelDrag();toggle();}
      else if(state==="cancel"){reset();}
      return;
    }
    if (e.timeStamp-finger.at>800 || Math.abs(e.clientX-finger.x)>60) { touches.clear(); paired=false; return; }
    if(!paired)return;
    finger.lift=finger.y-e.clientY;
    if ([...touches.values()].every(t=>t.lift>=64)) {
      paired=false;
      toggle();
    } else if (chat && [...touches.values()].every(t=>t.lift<=-64)) {
      paired=false;
      chat();
    }
  },{capture:true,signal});
  const end=(e:PointerEvent)=>{ if(edgeId===e.pointerId)edgeId=undefined;if (touches.delete(e.pointerId)) paired=false; };
  window.addEventListener("pointerup",end,{capture:true,signal});
  window.addEventListener("pointercancel",end,{capture:true,signal});
  stage.addEventListener("lostpointercapture",end,{signal});
  const reset=()=>{touches.clear();paired=false;edgeId=undefined;};
  window.addEventListener("blur",reset,{signal});
  window.addEventListener("resize",reset,{signal});
  window.visualViewport?.addEventListener("resize",reset,{signal});
  stage.ownerDocument?.addEventListener("visibilitychange",reset,{signal});
}
