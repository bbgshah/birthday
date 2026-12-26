import {gameEntryLink} from "./party-link-model.ts";

export function installPartyLink(dialog:HTMLDialogElement,href=()=>location.href){
 if(dialog.querySelector(".party-link"))return;
 const section=document.createElement("section");section.className="party-link";
 const help=document.createElement("p");
 help.textContent="Share the game entry with a friend. It opens the same shared game, not a private invitation. They still enter their own normal game information.";
 const button=document.createElement("button");button.type="button";button.textContent="Copy game link";
 const status=document.createElement("p");status.setAttribute("role","status");status.className="party-link-status";
 const field=document.createElement("input");field.type="text";field.readOnly=true;field.hidden=true;
 field.setAttribute("aria-label","Game entry link");field.autocomplete="off";field.spellcheck=false;
 section.append(help,button,status,field);
 const back=dialog.querySelector('form[method="dialog"]');
 dialog.insertBefore(section,back?.parentElement===dialog?back:null);
 let epoch=0,timer:number|undefined;
 function reset(){
  epoch++;clearTimeout(timer);timer=undefined;
  field.hidden=true;field.value="";status.textContent="";button.disabled=false;
 }
 function selectable(link:string){
  field.value=link;field.hidden=false;status.textContent="Clipboard unavailable. Select and copy the game link manually.";
  field.focus({preventScroll:true});field.select();
  try{field.setSelectionRange(0,link.length);}catch{/* mobile selection support varies */}
 }
 dialog.addEventListener("close",()=>{if(!dialog.open)reset();});
 button.onclick=()=>{
  reset();
  const link=gameEntryLink(href());
  if(!link){status.textContent="A web game link is unavailable here.";return;}
  const request=epoch;
  let clipboard:Clipboard|undefined;
  try{clipboard=navigator.clipboard;}catch{/* clipboard unavailable in this context */}
  if(!clipboard?.writeText){selectable(link);return;}
  const finish=(copied:boolean)=>{
   if(epoch!==request||!dialog.open)return;
   clearTimeout(timer);timer=undefined;button.disabled=false;
   if(copied){status.textContent="Game link copied.";field.hidden=true;field.value="";}
   else selectable(link);
  };
  // Only this explicit button action may access the clipboard. A bounded
  // fallback also covers browsers that leave a permission prompt pending.
  button.disabled=true;
  try{
   const writing=clipboard.writeText(link);
   timer=window.setTimeout(()=>{finish(false);epoch++;},2500);
   Promise.resolve(writing).then(()=>finish(true),()=>finish(false));
  }catch{finish(false);}
 };
}
