import {bindPointerGesture,createPointerGesture} from "../src/rooms/pointer-gesture";
import {pocketControls} from "../src/rooms/pocket";

export function checkPointerGesture(){
 const stage=document.createElement("div"),haptic=document.createElement("label");
 stage.style.cssText="width:350px;height:350px;touch-action:none";stage.append(haptic);document.body.append(stage);
 const signal=new AbortController(),gesture=createPointerGesture();
 const taps:{x:number;y:number;haptic:boolean}[]=[];let pocket=0,chat=0;
 pocketControls(stage,()=>true,()=>gesture.cancel(),()=>pocket++,()=>chat++);
 bindPointerGesture(stage,signal.signal,gesture,{beforeDown:()=>true,draggable:()=>true,captureTarget:e=>e.target===haptic?haptic:stage,onTap:p=>taps.push(p)});
 function event(target:EventTarget,type:string,id:number,x:number,y:number,pointerType="touch",primary=true,buttons=type==="pointerup"||type==="pointercancel"?0:1){
  target.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType,isPrimary:primary,clientX:x,clientY:y,button:type==="pointerdown"?0:-1,buttons,bubbles:true}));
 }
 event(haptic,"pointerdown",1,80,80);event(window,"pointermove",1,86,85);
 if(gesture.drag())throw Error("Tap jitter started locomotion");
 event(window,"pointerup",1,86,85);
 if(taps.length!==1||!taps[0].haptic)throw Error("Haptic tap did not reach the owner");
 event(stage,"pointerdown",2,80,80);event(window,"pointermove",2,120,80);
 if(!gesture.drag())throw Error("Intended drag not recognised after capture rejection");
 event(stage,"lostpointercapture",2,120,80);
 if(gesture.active())throw Error("Lost pointer capture left movement latched");
 event(window,"pointerup",2,80,80);
 event(stage,"pointerdown",3,80,80);event(window,"pointermove",3,80,120);
 event(window,"pointercancel",3,80,120);
 if(gesture.active())throw Error("Cancelled drag remained active");
 event(stage,"pointerdown",4,80,80,"mouse");event(window,"pointermove",4,160,80,"mouse",true,0);
 if(gesture.active())throw Error("Missed mouse release left movement latched");
 event(stage,"pointerdown",5,80,150);event(stage,"pointerdown",6,140,150,"touch",false);
 event(window,"pointermove",5,80,65);event(window,"pointermove",6,140,65,"touch",false);
 if(gesture.active()||pocket!==1)throw Error("Paired phone gesture conflicted with locomotion");
 event(window,"pointerup",5,80,65);event(window,"pointerup",6,140,65,"touch",false);
 event(stage,"pointerdown",7,80,100);event(stage,"pointerdown",8,140,100,"touch",false);
 event(window,"pointermove",7,80,185);event(window,"pointermove",8,140,185,"touch",false);
 if(gesture.active()||chat!==1)throw Error("Paired chat gesture conflicted with look");
 event(window,"pointerup",7,80,185);event(window,"pointerup",8,140,185,"touch",false);
 event(stage,"pointerdown",9,80,80);window.dispatchEvent(new Event("blur"));
 if(gesture.active())throw Error("Window blur left movement latched");
 event(stage,"pointerdown",10,80,80);signal.abort();event(window,"pointerup",10,80,80);
 if(gesture.active()||taps.length!==1)throw Error("Cancelled or disposed gesture fired a tap");
 return {taps,pocket,chat,active:gesture.active(),lostCaptureRecovered:true,missedMouseReleaseRecovered:true};
}
