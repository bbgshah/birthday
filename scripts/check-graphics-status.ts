import "../src/home-hub.css";
import {GRAPHICS_STATUS_MARKUP,refreshGraphicsStatus} from "../src/graphics-live-status.ts";
export async function checkGraphicsStatus(){
 document.body.innerHTML='<div id="echo"><div id="epg" data-p="gfx"><div class="lt"><button id="control" aria-pressed="true">Ultra</button>'+GRAPHICS_STATUS_MARKUP+'</div></div></div>';
 const root=document.querySelector("#epg")!,control=document.querySelector<HTMLButtonElement>("#control")!;
 const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};
 control.focus();
 const sample={preferences:{q:"ultra" as const,res:"1.5",reflections:"high"},native:true,hdr:false,hdrRequested:true,lost:false,width:1260,height:720,ratio:1.1,effects:"ssao-fxaa",effectsRequested:true,advancedRequested:true};
 refreshGraphicsStatus(root,sample);
 const text=(i:number)=>root.querySelector<HTMLElement>(`[data-gfx-status="${i}"]`)!;
 assert(text(0).textContent?.includes("150%")&&text(2).textContent?.includes("110%"),"Requested/actual not distinguished");
 assert(text(1).textContent?.includes("SDR fallback"),"HDR fallback not visible");
 const node=text(2).firstChild;
 refreshGraphicsStatus(root,sample);
 assert(node===text(2).firstChild&&document.activeElement===control,"Unchanged tick disturbed text or keyboard focus");
 refreshGraphicsStatus(root,{...sample,native:false,effects:"contact",ratio:.77,width:924,height:554});
 assert(text(1).textContent?.includes("WebGL 2")&&text(2).textContent?.includes("77%")&&text(3).textContent?.includes("simpler path"),"Actual fallback not reflected");
 refreshGraphicsStatus(root,{...sample,lost:true});
 assert(text(3).hidden&&text(1).textContent?.includes("recovering"),"Recovery claims stale effects");
 refreshGraphicsStatus(root,{...sample,hdr:true,advancedRequested:false,effects:"contact"});
 assert(!text(3).hidden&&text(1).textContent?.includes("HDR active")&&document.activeElement===control,"Recovery refresh disturbed focus");
 return {requestedActual:true,hdrFallback:true,unchangedTick:true,adaptiveScale:true,backendFallback:true,recovery:true,focusPreserved:true};
}
