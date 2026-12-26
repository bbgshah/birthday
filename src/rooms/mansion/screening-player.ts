import {CanvasTexture,LinearFilter,SRGBColorSpace,type MeshBasicMaterial} from "three";
import {isMobileScreen} from "../../video-render";
import {housePower} from "./power";
import {screeningCanvasSize,screeningFileKind,screeningFit,screeningInside,screeningVideoAllowed} from "./screening-layout.ts";

/** Independent local-only player. No window.Cinema, party media channels,
 * network services, or studio audio graph. Texture upload is capped in size
 * and cadence, allocated only while the pavilion is actually occupied. */
type ScreeningOptions={inside?:(p:{x:number;y:number;z:number})=>boolean;powered?:()=>boolean;inputLabel?:string;volume?:()=>number};
export function createScreeningPlayer(material:MeshBasicMaterial,report:(text:string)=>void,options:ScreeningOptions={}){
 const compact=isMobileScreen(navigator),budget=screeningCanvasSize(compact);
 let input:HTMLInputElement|undefined,video:HTMLVideoElement|undefined,image:HTMLImageElement|undefined,url:string|undefined;
 let canvas:HTMLCanvasElement|undefined,ctx:CanvasRenderingContext2D|undefined,texture:CanvasTexture|undefined;
 let suspended=false;
 let selected=0,lastFrame=-1,lastDraw=-Infinity,dirty=false,activated=false,inside=false,label="",imageReady=false,videoReady=false;
 const black=()=>{material.color.setHex(0x000000);material.map=null;material.needsUpdate=true;};
 const full=options.powered??(()=>housePower.on("master"));
 const volume=()=>{const value=options.volume?.()??.76;return Number.isFinite(value)?Math.max(0,Math.min(1,value)):.76;};
 function releaseTexture(){
  if(!texture)return;
  black();texture.dispose();texture=undefined;
  if(canvas)canvas.width=canvas.height=1;
  canvas=undefined;ctx=undefined;lastFrame=-1;dirty=true;
 }
 function pause(){if(video&&!video.paused)video.pause();}
 function clear(){
  selected++;pause();
  if(video){video.removeAttribute("src");video.load();video=undefined;}
  if(image){image.removeAttribute("src");image=undefined;}
  if(url)URL.revokeObjectURL(url);url=undefined;
  label="";imageReady=videoReady=false;releaseTexture();dirty=false;lastFrame=-1;lastDraw=-Infinity;
  report("NO LOCAL MEDIA");
 }
 function fail(message:string){clear();report(message);}
 function ensureInput(){
  if(input)return input;
  input=document.createElement("input");input.type="file";input.accept="video/*,image/png,image/jpeg,image/webp,image/avif,image/gif,image/bmp,image/heic,image/heif";input.hidden=true;
  input.setAttribute("aria-label",options.inputLabel??"Open private screening media");document.body.append(input);
  input.onchange=()=>{
   const file=input!.files?.[0];input!.value="";
   if(file)void openFile(file);
  };
  if(!activated){
   activated=true;
   document.addEventListener("visibilitychange",()=>{if(document.hidden){pause();releaseTexture();}});
   window.addEventListener("pagehide",()=>{clear();input?.remove();input=undefined;},{once:true});
  }
  return input;
 }
 async function play(){
  if(suspended||!video||!videoReady||!full()||!inside)return;
  const source=video,token=selected;
  try{await source.play();if(suspended||token!==selected||source!==video||!inside||!full()){source.pause();return;}report("PLAYING LOCAL VIDEO");}
  catch{if(source===video&&token===selected)report("TAP SCREEN TO PLAY");}
 }
 async function openFile(file:File){
  if(suspended||!inside||!full())return;
  const kind=screeningFileKind(file);if(!kind||kind==="image"&&compact&&file.size>16*1024*1024){report("UNSUPPORTED OR LARGE FILE");return;}
  clear();const token=selected;label=file.name;
  url=URL.createObjectURL(file);
  if(kind==="image"){
   const element=new Image();image=element;element.src=url;report("OPENING IMAGE");
   let timer:ReturnType<typeof setTimeout>|undefined;
   try{
    await Promise.race([element.decode(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("Image decode timeout")),15000);})]);
    if(token!==selected||image!==element)return;
    if(!element.naturalWidth||element.naturalWidth*element.naturalHeight>(compact?12_000_000:32_000_000)){fail("IMAGE TOO LARGE");return;}
    imageReady=true;dirty=true;report("LOCAL IMAGE READY");
   }catch{if(token===selected)fail("IMAGE COULD NOT OPEN");}
   finally{clearTimeout(timer);}
   return;
  }
  const element=document.createElement("video");video=element;element.playsInline=true;element.preload="metadata";element.volume=volume();
  const current=()=>token===selected&&video===element;
  element.addEventListener("loadedmetadata",()=>{
   if(!current())return;
   if(!screeningVideoAllowed(element.videoWidth,element.videoHeight,compact)){fail(compact?"TRY 1080P ON THIS PHONE":"TRY UP TO 4K VIDEO");return;}
   videoReady=true;dirty=true;report("TAP SCREEN TO PLAY");
  },{once:true});
  element.addEventListener("loadeddata",()=>{if(current())dirty=true;});
  element.addEventListener("seeked",()=>{if(current())dirty=true;});
  element.addEventListener("pause",()=>{if(current())report("LOCAL VIDEO PAUSED");});
  element.addEventListener("ended",()=>{if(current()){dirty=true;report("LOCAL VIDEO ENDED");}});
  element.addEventListener("error",()=>{if(current())fail("VIDEO COULD NOT OPEN");},{once:true});
  element.src=url;report("OPENING VIDEO");element.load();
  // Do not start an unbounded decoder before metadata and explicit play.
 }
 function open(){if(!suspended&&full()&&inside)ensureInput().click();else report("SCREENING SUPPLY OFF");}
 function toggle(){
  if(suspended||!full()||!inside){report("SCREENING SUPPLY OFF");return;}
  if(video){if(!video.paused)pause();else if(videoReady&&video.readyState>=1){if(video.ended)video.currentTime=0;void play();}else report("VIDEO IS LOADING");}
  else if(image){dirty=true;report("LOCAL IMAGE READY");}
  else open();
 }
 function step(point:{x:number;y:number;z:number}){
  inside=(options.inside??screeningInside)(point);
  if(video&&options.volume){const value=volume();if(video.volume!==value)video.volume=value;}
  if(suspended||!inside||!full()||document.hidden){pause();releaseTexture();}
 }
 function update(point:{x:number;y:number;z:number}){
  step(point);if(suspended||!inside||!full()||document.hidden)return;
  const source=videoReady&&video&&video.readyState>=2?video:imageReady&&image?.complete&&image.naturalWidth?image:undefined;
  if(!source)return;
  const now=performance.now(),time=video?.currentTime??0;
  if(!dirty&&(source===image||time===lastFrame)||now-lastDraw<1000/budget.fps)return;
  if(!canvas){
   const candidate=document.createElement("canvas");candidate.width=budget.w;candidate.height=budget.h;
   const context=candidate.getContext("2d",{alpha:false});if(!context){fail("DISPLAY UNAVAILABLE");return;}
   canvas=candidate;ctx=context;texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;texture.minFilter=LinearFilter;texture.generateMipmaps=false;
   material.map=texture;material.color.setHex(0xffffff);material.needsUpdate=true;
  }
  const w=source instanceof HTMLVideoElement?source.videoWidth:source.naturalWidth,h=source instanceof HTMLVideoElement?source.videoHeight:source.naturalHeight;
  const fit=screeningFit(w,h,budget.w,budget.h);if(!fit)return;
  try{
   ctx!.fillStyle="#000";ctx!.fillRect(0,0,budget.w,budget.h);ctx!.drawImage(source,fit.x,fit.y,fit.w,fit.h);
   texture!.needsUpdate=true;lastDraw=now;lastFrame=time;dirty=false;
  }catch{fail("DISPLAY COULD NOT DECODE FRAME");}
 }
 black();report("NO LOCAL MEDIA");
 return {open,toggle,clear,step,update,suspend(){suspended=true;pause();releaseTexture();},resume(){suspended=false;dirty=true;},get title(){return label;}};
}
