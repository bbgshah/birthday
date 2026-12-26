import {CanvasTexture,LinearFilter,SRGBColorSpace,type MeshBasicMaterial} from "three";
import {isMobileScreen} from "../../video-render";
import type {TerracePicture} from "../../terrace-party-source";
import {screeningCanvasSize,screeningFit} from "./screening-layout";
type Point={x:number;y:number;z:number};
type Options={inside:(p:Point)=>boolean;powered:()=>boolean;source?:()=>TerracePicture|undefined;compact?:boolean};
// A local opt-in viewer, not another player. The existing media element's
// methods and attributes are NEVER modified, nor is any new decoder loaded.
export function createTerraceSharedPlayer(material:MeshBasicMaterial,report:(message:string)=>void,options:Options){
 const compact=options.compact??isMobileScreen(navigator),budget=screeningCanvasSize(compact);
 const source=options.source??(()=>window.partyTerracePicture?.());
 let selected:object|undefined,canvas:HTMLCanvasElement|undefined,ctx:CanvasRenderingContext2D|undefined,texture:CanvasTexture|undefined;
 let lastDraw=-Infinity,lastFrame=-Infinity,lastStatus="",inside=false;
 function status(value:string){if(value!==lastStatus){lastStatus=value;report(value);}}
 function release(){
  if(texture){material.map=null;material.color.setHex(0x000000);material.needsUpdate=true;texture.dispose();texture=undefined;}
  if(canvas)canvas.width=canvas.height=1;
  canvas=ctx=undefined;lastFrame=-Infinity;lastDraw=-Infinity;
 }
 function leave(reason="PRIVATE LOCAL MEDIA"){
  selected=undefined;release();status(reason);
 }
 function allowed(){return inside&&options.powered()&&!document.hidden;}
 function enter(){
  if(!allowed()){status("TERRACE SUPPLY OFF");return false;}
  const picture=source();
  if(!picture){status("NO ACTIVE PARTY PICTURE");return false;}
  selected=picture.token;lastStatus="";status("SHARED PICTURE · READ ONLY");return true;
 }
 function validate(){
  if(!selected)return;
  if(!allowed()){leave("SHARED VIEW CLOSED");return;}
  const picture=source();
  if(!picture||picture.token!==selected){leave("PARTY SESSION ENDED");return;}
  return picture;
 }
 function step(p:Point){inside=options.inside(p);validate();return !!selected;}
 function update(p:Point){
  inside=options.inside(p);
  const picture=validate();if(!picture)return;
  const frame=picture.read();
  if(!frame){
   release();status("WAITING FOR PARTY PICTURE");return;
  }
  status(frame.paused?"PARTY PICTURE PAUSED · VIEW ONLY":"SHARED PICTURE · READ ONLY");
  const now=performance.now(),time=frame.time;
  if(!Number.isFinite(time)||time===lastFrame&&texture||now-lastDraw<1000/budget.fps)return;
  const fit=screeningFit(frame.width,frame.height,budget.w,budget.h);if(!fit)return;
  try{
   if(!canvas){
    const surface=document.createElement("canvas");surface.width=budget.w;surface.height=budget.h;
    // Confirm origin clean before any texture upload. A failed copy
    // terminates only this locally opted-in viewer.
    const context=surface.getContext("2d",{alpha:false,willReadFrequently:true});
    if(!context){leave("SHARED DISPLAY UNAVAILABLE");return;}
    canvas=surface;ctx=context;
   }
   ctx!.fillStyle="#000";ctx!.fillRect(0,0,budget.w,budget.h);
   if(!picture.copy(ctx!,fit.x,fit.y,fit.w,fit.h)){leave("PARTY SESSION ENDED");return;}
   ctx!.getImageData(0,0,1,1); // SecurityError => no texture upload.
   if(!texture){
    texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;texture.minFilter=LinearFilter;texture.generateMipmaps=false;
    material.map=texture;material.color.setHex(0xffffff);material.needsUpdate=true;
   }
   texture.needsUpdate=true;lastFrame=time;lastDraw=now;
  }catch{leave("PARTY PICTURE UNAVAILABLE");}
 }
 // Visibility changes can occur without any rendering ticks. Release the
 // viewer immediately; returning never opts the user back into a party.
 function visibility(){if(document.hidden&&selected)leave("SHARED VIEW CLOSED");}
 document.addEventListener("visibilitychange",visibility);
 return {enter,leave,step,update,active:()=>!!selected,dispose(){document.removeEventListener("visibilitychange",visibility);leave();}};
}
