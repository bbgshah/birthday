import * as THREE from "three";
import {EstateSkyLight,EstateSun,installFixtureLighting} from "../src/rooms/mansion/lighting";
import {setSuiteWindowExposure} from "../src/rooms/mansion/window-daylight-node";
import {WELLNESS} from "../src/rooms/mansion/wellness-layout.ts";
import {SPA,SPA_SAUNA} from "../src/rooms/mansion/spa-layout.ts";
import {openRoomRenderer} from "../src/rooms/renderer";
import {isMobileScreen} from "../src/video-render";

export async function checkWindowDaylight(){
 const root=new THREE.Group(),scene=new THREE.Scene();scene.background=new THREE.Color(0x000000);scene.add(root);
 const g=new THREE.PlaneGeometry(1,1);g.rotateX(-Math.PI/2);
 const tile=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xb0b5b8,roughness:.94,metalness:0}));root.add(tile);
 installFixtureLighting(root);
 const sky=new EstateSkyLight(0xffffff,2.4),sun=new EstateSun(0xffeed8,0);
 sun.position.set(35,42,26);sun.target.position.set(0,0,0);scene.add(sky,sun,sun.target);
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const W=96,H=96,{output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(W,H,false);
 const camera=new THREE.OrthographicCamera(-.7,.7,.7,-.7,.03,4);camera.up.set(0,0,-1);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 // LightNode colour is FRAME-scoped in Three; unlike render-scoped
 // curtain uniforms, intensity mutations must cross real animation frames.
 const nextFrame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
 function sample(x:number,y:number,z:number){
   tile.position.set(x,y,z);camera.position.set(x,y+2,z);camera.lookAt(x,y,z);renderer.render(scene,camera);
   const data=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);
   if(gl.getError()!==gl.NO_ERROR)throw Error("Window sky shader GL error");
   let sum=0;for(let j=24;j<72;j++)for(let i=24;i<72;i++){
    const k=4*(i+j*W);sum+=(data[k]+data[k+1]+data[k+2])/3;
   }return sum/(48*48);
 }
 for(const id of ["L2","L3","L4","L5"]){setSuiteWindowExposure(id,"side",.87);setSuiteWindowExposure(id,"back",.87);}
 const westOpen=sample(5.25,4.23,-6),eastBefore=sample(30.75,4.23,-6);
 setSuiteWindowExposure("L2","side",0);setSuiteWindowExposure("L2","back",0);
 const westClosed=sample(5.25,4.23,-6),eastAfter=sample(30.75,4.23,-6);
 setSuiteWindowExposure("L2","side",.87);setSuiteWindowExposure("L2","back",.87);
 const westRestore=sample(5.25,4.23,-6);
 const skylightCenter=sample(WELLNESS.x,.03,WELLNESS.z),skylightSide=sample(WELLNESS.x2-.75,.03,WELLNESS.z);
 const spaLounge=sample(SPA.x,.03,SPA.z2-1),spaCabin=sample(SPA_SAUNA.x,.03,SPA_SAUNA.z),basement=sample(18,-14,9);
 sky.intensity=0;await nextFrame();const night=sample(5.25,4.23,-6);
 sun.intensity=2.4;await nextFrame();const spaSun=sample(SPA_SAUNA.x,.03,SPA_SAUNA.z),outdoorSun=sample(18,.03,35);
 if(westOpen-westClosed<15||Math.abs(eastBefore-eastAfter)>1||Math.abs(westOpen-westRestore)>1)throw Error("Curtain daylight uniform isolation/roundtrip failed "+JSON.stringify({westOpen,westClosed,eastBefore,eastAfter,westRestore}));
 if(skylightCenter-skylightSide<7||spaLounge-spaCabin<7||basement>2||night>2||spaSun>2||outdoorSun<20)
  throw Error("Window aperture ownership/daylight failed "+JSON.stringify({skylightCenter,skylightSide,spaLounge,spaCabin,basement,night,spaSun,outdoorSun}));
 sun.intensity=0;sky.intensity=2.4;await nextFrame();
 const chart=document.createElement("canvas");chart.width=3*W;chart.height=2*(H+22);const ctx=chart.getContext("2d")!;
 const label=(title:string,col:number,row:number)=>{ctx.drawImage(canvas,col*W,row*(H+22));ctx.fillStyle="#1b2229";ctx.fillRect(col*W,row*(H+22)+H,W,22);ctx.fillStyle="#f4efe5";ctx.font="11px sans-serif";ctx.fillText(title,col*W+4,row*(H+22)+H+15);};
 setSuiteWindowExposure("L2","side",.87);setSuiteWindowExposure("L2","back",.87);sample(5.25,4.23,-6);label("Curtains open",0,0);
 setSuiteWindowExposure("L2","side",0);setSuiteWindowExposure("L2","back",0);sample(5.25,4.23,-6);label("Curtains closed",1,0);
 sample(30.75,4.23,-6);label("Unchanged suite",2,0);
 sample(WELLNESS.x,.03,WELLNESS.z);label("Wet room skylight",0,1);
 sample(WELLNESS.x2-.75,.03,WELLNESS.z);label("Opaque eave",1,1);
 sample(SPA_SAUNA.x,.03,SPA_SAUNA.z);label("Opaque spa cabin",2,1);
 return {mobile:isMobileScreen(navigator),westOpen,westClosed,eastBefore,eastAfter,westRestore,skylightCenter,skylightSide,
  spaLounge,spaCabin,basement,night,spaSun,outdoorSun,image:chart.toDataURL("image/png")};
}
