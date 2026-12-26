import "./house-map-overlay.css";
import {mapPrefs} from "./house-map-state.ts";
let hint:HTMLElement|undefined,lastHintAt=-Infinity,showUntil=0;
let enabled=mapPrefs().interactionHints;
if(typeof window!=="undefined")window.addEventListener("house-map:preferences",()=>{
 enabled=mapPrefs().interactionHints;if(!enabled&&hint)hint.hidden=true;
});
const hidden=()=>document.hidden||!!document.querySelector("#ph.on,dialog[open],#win.fl:not(.off),#echo.on")||!!(window as unknown as {WINFULL?:boolean}).WINFULL;
export function updateInteractionHint(label:string,now=performance.now(),tap=false){
 if(!enabled||hidden()){if(hint)hint.hidden=true;showUntil=0;return;}
 if(!label&&hint&&now<showUntil)return;
 if(!label){if(hint)hint.hidden=true;return;}
 if(!hint){hint=document.createElement("div");hint.id="house-interaction-hint";hint.setAttribute("aria-hidden","true");document.body.append(hint);}
 hint.hidden=false;const text=tap?label:"Interact · "+label;if(hint.textContent!==text)hint.textContent=text;
 showUntil=tap?now+1300:0;
}
export function interactionHintDue(now:number){
 if(!enabled||now-lastHintAt<250)return false;lastHintAt=now;
 if(hidden()){if(hint)hint.hidden=true;return false;}return true;
}
