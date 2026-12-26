import "../src/game.css";
import {installPartyLink} from "../src/party-link.ts";
export async function checkPartyLink(){
 document.body.innerHTML='<dialog class="party-dialog"><h2>Watch party</h2><p data-party-name>Local player</p><form method="dialog"><button>Back</button></form></dialog>';
 const dialog=document.querySelector<HTMLDialogElement>("dialog")!;
 const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};
 let requested:string[]=[];let pending:((value?:unknown)=>void)|undefined;
 const mocked=(write:((text:string)=>Promise<unknown>)|undefined)=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:write?{writeText:write}:undefined});
 const url="https://user:pass@example.test/birthday/index.html?pin=hidden&username=private&session=secret#auth=private";
 mocked(text=>{requested.push(text);return Promise.resolve();});
 installPartyLink(dialog,()=>url);installPartyLink(dialog,()=>url);
 const button=dialog.querySelector<HTMLButtonElement>(".party-link button")!,input=dialog.querySelector<HTMLInputElement>(".party-link input")!,status=dialog.querySelector<HTMLElement>(".party-link-status")!;
 assert(requested.length===0&&input.hidden&&input.value===""&&dialog.querySelectorAll(".party-link").length===1,"Setup wrote clipboard or duplicated controls");
 dialog.showModal();assert(requested.length===0,"Opening copied automatically");
 button.click();await Promise.resolve();await Promise.resolve();
 assert(requested[0]==="https://example.test/birthday/index.html"&&status.textContent==="Game link copied."&&input.hidden,"Copied unsafe URL or wrong status");
 mocked(undefined);button.click();
 assert(!input.hidden&&input.readOnly&&input.value===requested[0]&&input.selectionStart===0&&input.selectionEnd===input.value.length,"Selectable fallback missing");
 mocked(()=>Promise.reject(Error("denied")));button.click();await Promise.resolve();await Promise.resolve();
 assert(!input.hidden&&status.textContent?.includes("manually"),"Denied clipboard did not show fallback");
 mocked(()=>new Promise(resolve=>{pending=resolve;}));button.click();
 dialog.close();await new Promise(r=>setTimeout(r,50));pending?.();await Promise.resolve();
 assert(input.hidden&&input.value===""&&status.textContent===""&&!button.disabled,"Closed dialog retained sensitive field or pending status");
 dialog.showModal();mocked(()=>new Promise(()=>{}));button.click();
 await new Promise(r=>setTimeout(r,2650));
 assert(!input.hidden&&input.value===requested[0]&&!button.disabled,"Hung clipboard did not fall back");
 assert(dialog.querySelector(".party-link")!.textContent?.includes("not a private invitation"),"Fixed shared-room semantics not explained");
 return {noAutoCopy:true,duplicateGuard:true,sanitizedClipboard:true,manualFallback:true,deniedFallback:true,closedCleared:true,hungFallback:true,sharedRoomExplained:true};
}
