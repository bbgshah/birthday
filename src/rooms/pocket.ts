// Reserve a short, paired vertical stroke. Single-pointer look and walking stay unchanged.
let pocketSession:AbortController|undefined;
export function pocketControls(stage:HTMLElement, available:()=>boolean, cancelDrag:()=>void, toggle:()=>void, chat?:()=>void) {
  pocketSession?.abort();
  pocketSession=new AbortController();
  const {signal}=pocketSession;
  window.addEventListener("keydown",e=>{
    if (e.code!=="KeyP" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if ((e.target as Element)?.closest?.("input,textarea,select,[contenteditable=true]")) return;
    toggle();
  },{signal});
  const touches=new Map<number,{x:number;y:number;at:number;lift:number}>();
  let paired=false;
  stage.addEventListener("pointerdown",e=>{
    if (e.pointerType!=="touch" || !available()) return;
    if (e.isPrimary) { touches.clear(); paired=false; }
    touches.set(e.pointerId,{x:e.clientX,y:e.clientY,at:e.timeStamp,lift:0});
    if (touches.size!==2 || e.timeStamp-[...touches.values()][0].at>220) return;
    paired=true;
    cancelDrag();
    e.stopImmediatePropagation();
  },{capture:true,signal});
  window.addEventListener("pointermove",e=>{
    if (!paired) return;
    const finger=touches.get(e.pointerId);
    if (!finger) return;
    if (e.timeStamp-finger.at>800 || Math.abs(e.clientX-finger.x)>60) { paired=false; return; }
    finger.lift=finger.y-e.clientY;
    if ([...touches.values()].every(t=>t.lift>=64)) {
      paired=false;
      toggle();
    } else if (chat && [...touches.values()].every(t=>t.lift<=-64)) {
      paired=false;
      chat();
    }
  },{capture:true,signal});
  const end=(e:PointerEvent)=>{ if (touches.delete(e.pointerId)) paired=false; };
  window.addEventListener("pointerup",end,{capture:true,signal});
  window.addEventListener("pointercancel",end,{capture:true,signal});
  stage.addEventListener("lostpointercapture",end,{signal});
  const reset=()=>{touches.clear();paired=false;};
  window.addEventListener("blur",reset,{signal});
  stage.ownerDocument?.addEventListener("visibilitychange",reset,{signal});
}
