import {capturePhone} from "../src/phone-view";
import {validPhoneFrame} from "../src/phone-frame.ts";
import {PHONE_DECODE_TIMEOUT_MS} from "../src/phone-decode.ts";

export async function checkPhoneCapture(){
 document.body.innerHTML=`<div id="ph" class="on"><div id="phscr" class="os" style="position:relative;width:393px;height:846px;background:#394b64;color:white;font:20px Arial">
 <div id="phos" style="padding:20px"><h2>Home</h2><p id="safe-content">Garden circulation On</p><p data-no-share>SECRET</p><input value="SECRET"><iframe hidden src="data:text/html,SECRET"></iframe></div><div id="phtime">08:42</div><div id="phpc">SECRET PIN</div></div></div>`;
 const screen=document.querySelector<HTMLElement&{visibleApp?:string}>("#phscr")!;screen.visibleApp="Home";
 const originalDecode=HTMLImageElement.prototype.decode,toData=HTMLCanvasElement.prototype.toDataURL,fill=CanvasRenderingContext2D.prototype.fillText;
 const pending:{resolve:()=>void;reject:(reason:Error)=>void}[]=[],frames:string[]=[],words:string[]=[],qualities:number[]=[];
 let oversized=false,unhandled=0;
 const rejection=()=>{unhandled++;};window.addEventListener("unhandledrejection",rejection);
 HTMLImageElement.prototype.decode=function(){return new Promise<void>((resolve,reject)=>pending.push({resolve,reject}));};
 CanvasRenderingContext2D.prototype.fillText=function(text:string,x:number,y:number,maxWidth?:number){words.push(text);return maxWidth===undefined?fill.call(this,text,x,y):fill.call(this,text,x,y,maxWidth);};
 HTMLCanvasElement.prototype.toDataURL=function(type?:string,quality?:number){
  if(type==="image/jpeg"&&quality!==undefined)qualities.push(quality);
  if(oversized&&type==="image/jpeg"&&quality===.65){oversized=false;return "data:image/jpeg;base64,"+"A".repeat(25000);}
  return toData.call(this,type,quality);
 };
 const send=(frame:string)=>{if(!validPhoneFrame(frame))throw Error("Invalid peer JPEG");frames.push(frame);};
 try{
  const start=performance.now(),first=capturePhone(send);await capturePhone(send);await first;
  const elapsed=performance.now()-start,firstWords=words.join(" ");
  if(Number(frames.length)!==1||Number(pending.length)!==1||elapsed<PHONE_DECODE_TIMEOUT_MS-40||elapsed>5000||!firstWords.includes("Garden")||firstWords.includes("SECRET"))
    throw Error("Stalled decoder did not recover safely: "+JSON.stringify({elapsed,frames:frames.length,firstWords}));
  const second=capturePhone(send);screen.visibleApp="Settings";document.querySelector("#safe-content")!.textContent="Garden lights Off";await second;
  if(Number(frames.length)!==1||Number(pending.length)!==2)throw Error("Stale application frame escaped capture");
  oversized=true;const q=qualities.length;words.length=0;await capturePhone(send);
  const qualityFallback=qualities.slice(q),secondWords=words.join(" ");
  if(Number(frames.length)!==2||Number(pending.length)!==2||qualityFallback[0]!==.65||qualityFallback[1]!==.45||!secondWords.includes("Off")||secondWords.includes("SECRET"))
    throw Error("Fallback did not resume current app or reduce JPEG size: "+JSON.stringify({qualityFallback,secondWords,frames:frames.length}));
  pending[0].resolve();pending[1].reject(new Error("Late decoder failure"));
  await new Promise(r=>setTimeout(r,25));
  if(unhandled||Number(frames.length)!==2)throw Error("Late decoder settlement escaped");
  screen.classList.add("pc");words.length=0;await capturePhone(send);
  if(Number(frames.length)!==3||words.join(" ")!=="08:42 Locked")throw Error("PIN screen was not redacted: "+JSON.stringify(words));
  document.getElementById("ph")!.classList.remove("on");await capturePhone(send);
  if(Number(frames.length)!==3)throw Error("Closed handset sent a frame");
  return {elapsed:Math.round(elapsed),decodeAttempts:pending.length,frames:frames.length,qualityFallback,staleSuppressed:true,lateUnhandled:unhandled,pinRedacted:true,bytes:frames.map(f=>f.length)};
 }finally{
  HTMLImageElement.prototype.decode=originalDecode;HTMLCanvasElement.prototype.toDataURL=toData;CanvasRenderingContext2D.prototype.fillText=fill;
  window.removeEventListener("unhandledrejection",rejection);
 }
}
