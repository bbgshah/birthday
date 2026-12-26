// Only a small raster of the game phone crosses the connection. Never accept peer DOM or input.
import {drawPhoneSnapshot,drawLockedSnapshot,sanitizedPhoneCopy,SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT} from "./phone-snapshot";
import { validPhoneFrame } from "./phone-frame.ts";
import {privatePhoneScreen} from "./phone-privacy.ts";
import { boundedPhoneDecode } from "./phone-decode.ts";
let css="", busy=false, previous="", refreshed=0, previousSession: number|string|undefined;
let surface:HTMLCanvasElement|undefined;
let exportBlocked=false,failedExports=0;
function styles() {
  if (css) return css;
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (rule instanceof CSSStyleRule && (/#ph|\.(?:pw|pwc|pgs|pg|gr|gd|dock|ib|ic|swc|swcd|swr|pho-)/.test(rule.selectorText))) css+=rule.cssText;
      }
    } catch { /* A cross-origin stylesheet is not part of the game phone. */ }
  }
  return css.replace(/url\([^)]*\)/gi,"none")+
    "*{box-sizing:border-box;transition:none!important;animation:none!important}#ph{position:relative!important;display:block!important;inset:0!important;width:393px!important;height:846px!important}#phdev{visibility:visible!important;transform:none!important;width:393px!important;height:846px!important}#phscr{--p:1px!important;--k:1!important;width:393px!important;height:846px!important;font-family:Arial,sans-serif;color:white}";
}

export function screenSVG(screen:HTMLElement) {
  const copy=sanitizedPhoneCopy(screen);
  const body=new XMLSerializer().serializeToString(copy);
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="310" viewBox="0 0 393 846">'+
    '<foreignObject width="393" height="846"><div xmlns="http://www.w3.org/1999/xhtml" style="width:393px;height:846px">'+
    '<style><![CDATA['+styles()+']]></style><div id="ph" class="on"><div id="phdev">'+body+'</div></div></div></foreignObject></svg>');
}

// A high-entropy app can exceed the peer packet budget at the normal
// quality. Try lower JPEG quality before dropping a fresh screen frame.
function encodePhone(canvas:HTMLCanvasElement){
  for(const quality of [.65,.45,.30]){
    const frame=canvas.toDataURL("image/jpeg",quality);
    if(validPhoneFrame(frame))return frame;
  }
  return "";
}

export async function capturePhone(send:(frame:string)=>void,session?:number|string) {
  const screen=document.querySelector<HTMLElement>("#ph.on #phscr");
  if (!screen || busy || document.hidden) return;
  busy=true;
  const mode=()=>screen.classList.contains("pc")?"pin":screen.classList.contains("os")?"os":"lock";
  const initialMode=mode(),app=()=>(screen as HTMLElement&{visibleApp?:string}).visibleApp;
  const initialApp=app(),initialPrivate=privatePhoneScreen(screen);
  const current=()=>screen.isConnected&&document.querySelector("#ph.on #phscr")===screen&&!document.hidden&&mode()===initialMode&&app()===initialApp&&privatePhoneScreen(screen)===initialPrivate;
  try {
    if (!surface) {
      surface=document.createElement("canvas");
      surface.width=SNAPSHOT_WIDTH; surface.height=SNAPSHOT_HEIGHT;
    }
    const canvas=surface;
    const ctx=canvas.getContext("2d");
    if (!ctx) return;
    let frame="";
    if (!exportBlocked&&!screen.classList.contains("pc")&&!initialPrivate) try {
      const image=new Image();
      image.src=screenSVG(screen);
      try{
        await boundedPhoneDecode(image.decode());
        if(!current())return;
        ctx.clearRect(0,0,SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT);
        ctx.drawImage(image,0,0);
        frame=encodePhone(canvas);
        if(!frame)throw new Error("Phone snapshot exceeds frame budget");
        failedExports=0;
      }finally{image.removeAttribute("src");}
    } catch (error) {
      failedExports++;
      exportBlocked=failedExports>=2||error instanceof DOMException&&error.name==="SecurityError";
      canvas.width=SNAPSHOT_WIDTH;
    }
    if (!current())return;
    if (!frame) {
      // Native canvas drawing is exportable on WebKit without foreignObject
      // or external resources. If a browser forbids even that, skip the frame.
      try { drawPhoneSnapshot(screen,ctx); }
      catch {
        canvas.width=SNAPSHOT_WIDTH;
        try{drawLockedSnapshot(screen,ctx);}catch{return;}
      }
      try { frame=encodePhone(canvas); } catch { return; }
    }
    if (!current()||!frame)return;
    const now=performance.now();
    if (session===previousSession && frame===previous && now-refreshed<2500) return;
    send(frame);
    previous=frame;
    previousSession=session;
    refreshed=now;
  } finally { busy=false; }
}
