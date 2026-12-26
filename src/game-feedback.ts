import {movementOptions} from "./movement-preferences.ts";

let cue:HTMLElement|undefined,cueTimer=0;
export function soundCaption(text:string){
  if(!movementOptions().captions||document.hidden)return;
  if(!cue){
    cue=document.createElement("div");cue.id="game-sound-caption";cue.setAttribute("role","status");
    document.body.append(cue);
  }
  cue.textContent=text;cue.hidden=false;
  clearTimeout(cueTimer);cueTimer=window.setTimeout(()=>{if(cue)cue.hidden=true;},2200);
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
