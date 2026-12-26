import {movementOptions} from "./movement-preferences.ts";

import {createCaptionGate,nearbyCaptionSource,SOUND_CAPTION_MS,type CaptionPoint} from "./sound-caption-model.ts";

const captions=createCaptionGate();
let cue:HTMLElement|undefined,cueTimer=0,entryReady=false;
let observer:MutationObserver|undefined;
function captionBlocked(){
  return !entryReady||document.hidden||document.documentElement.classList.contains("mansion-photo-active")||
    !!document.querySelector("dialog[open],#ph.on,#echo.on,#winmsg.on")||
    Boolean((window as Window & {WINFULL?:boolean}).WINFULL);
}
function hideCaption(){
  captions.reset();clearTimeout(cueTimer);cueTimer=0;
  if(cue){cue.hidden=true;cue.textContent="";}
  observer?.disconnect();observer=undefined;
}
function showCaption(text:string,nearby:boolean){
  if(typeof document==="undefined"||typeof window==="undefined"||!movementOptions().captions||captionBlocked())return;
  if(!captions.accept(text,performance.now(),nearby))return;
  if(!cue){
    cue=document.createElement("div");cue.id="game-sound-caption";
    cue.setAttribute("role","status");cue.setAttribute("aria-atomic","true");
    // Body z17 is behind the opaque wake layer. Keep the caption local to
    // the game canvas, below full-screen device overlays and dialogs.
    (document.querySelector("#wake")||document.body).append(cue);
  }
  cue.textContent=text;cue.hidden=false;
  // Observe the existing overlay class only during a displayed cue.
  if(!observer){
    observer=new MutationObserver(()=>{if(captionBlocked())hideCaption();});
    for(const el of [document.documentElement,document.querySelector("#ph"),document.querySelector("#echo")]){
      if(el)observer.observe(el,{attributes:true,attributeFilter:["class"]});
    }
  }
  clearTimeout(cueTimer);
  cueTimer=window.setTimeout(()=>{if(cue){cue.hidden=true;cue.textContent="";}observer?.disconnect();observer=undefined;},SOUND_CAPTION_MS);
}
export function soundCaption(text:string){showCaption(text,false);}
export function nearbySoundCaption(text:string,source:CaptionPoint,listener:CaptionPoint|null){
  if(nearbyCaptionSource(source,listener))showCaption(text,true);
}
// Bake imports never create a cue or start a timer. Only the live entry
// lifecycle can arm the accessibility layer, and it starts disabled.
if(typeof document!=="undefined"&&typeof window!=="undefined"&&typeof window.addEventListener==="function"&&typeof document.addEventListener==="function"){
  window.addEventListener("mansion:entry-start",()=>{entryReady=false;hideCaption();});
  window.addEventListener("mansion:entry-complete",()=>{entryReady=true;hideCaption();});
  document.addEventListener("visibilitychange",hideCaption);
  document.addEventListener("focusin",event=>{if(cue&&!cue.hidden&&(event.target instanceof Element)&&event.target.closest("dialog[open]"))hideCaption();});
  window.addEventListener("movement:preferences",()=>{if(!movementOptions().captions)hideCaption();});
  for(const event of ["room:modal-open","room:computer","phone:lowering"])window.addEventListener(event,hideCaption);
}
let dialog:HTMLDialogElement|undefined;
let pending:(()=>void)|undefined;
/** A physical reset button first asks locally. No synchronized action is
 * published unless the player chooses Reset. Cancel is the default focus. */
export function confirmGameReset(name:string,action:()=>void):false{
  if(dialog?.open||document.querySelector("dialog[open]"))return false;
  if(!dialog){
    dialog=document.createElement("dialog");dialog.id="game-reset-confirm";dialog.setAttribute("aria-labelledby","game-reset-title");
    dialog.innerHTML='<h2 id="game-reset-title"></h2><p>Start a new round and clear the current shared game?</p><div><button type="button" data-cancel autofocus>Cancel</button><button type="button" data-confirm>Reset</button></div>';
    dialog.querySelector<HTMLButtonElement>("[data-cancel]")!.onclick=()=>{pending=undefined;dialog!.close();};
    dialog.querySelector<HTMLButtonElement>("[data-confirm]")!.onclick=()=>{const run=pending;pending=undefined;dialog!.close();run?.();};
    dialog.addEventListener("cancel",()=>{pending=undefined;});
    dialog.addEventListener("close",()=>{pending=undefined;});
    document.body.append(dialog);
  }
  pending=action;
  dialog.querySelector("h2")!.textContent="Reset "+name+"?";
  if(document.pointerLockElement)document.exitPointerLock();
  window.dispatchEvent(new Event("room:modal-open"));
  dialog.showModal();
  dialog.querySelector<HTMLButtonElement>("[data-cancel]")!.focus();
  return false;
}
