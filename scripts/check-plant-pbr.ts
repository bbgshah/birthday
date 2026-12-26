import * as T from "three";
import {paint} from "../src/rooms/auditorium/tex";
import {plantFinish,plantDisplay,plantTorus,plantBox,plantShade} from "../src/rooms/auditorium/plant-finishes";
import {bindPlantReflections} from "../src/rooms/auditorium/plant-reflection";
import {isMobileScreen} from "../src/video-render";
export async function checkPlantPBR(){
 const mobile=isMobileScreen(navigator),enamel=plantFinish("enamel",mobile),steel=plantFinish("machined",mobile);
 const atlas=paint(128,64,(c,w,h)=>{c.fillStyle="#00090b";c.fillRect(0,0,w,h);c.fillStyle="#d9fbea";c.font="bold 22px monospace";c.fillText("231.4V",8,31);c.fillStyle="#75d6ad";c.fillRect(15,45,70,4);});
 const display=plantDisplay(atlas,mobile),refs=bindPlantReflections([enamel,steel,display]);
 const scene=new T.Scene();scene.background=new T.Color(0x1b2126);
 const wheel=new T.Mesh(plantShade(plantTorus(new T.TorusGeometry(.195,.023,10,32),.24)),enamel);
 const rotor=new T.Mesh(plantShade(plantBox(new T.BoxGeometry(.055,.185,.007),.13,true)),steel);
 const glass=new T.Mesh(new T.PlaneGeometry(.44,.22),display);
 wheel.position.set(-.39,0,0);rotor.position.set(-.04,0,0);rotor.rotation.z=.35;glass.position.set(.29,0,0);
 scene.add(wheel,rotor,glass);
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(360,180,false);
 const camera=new T.PerspectiveCamera(48,2,.03,10);camera.position.set(0,.23,1);camera.lookAt(0,0,0);
 const gl=renderer.getContext();
 function draw(){renderer.render(scene,camera);const data=new Uint8Array(360*180*4);gl.readPixels(0,0,360,180,gl.RGBA,gl.UNSIGNED_BYTE,data);if(gl.getError()!==gl.NO_ERROR)throw Error("WebGL optical material error");return data;}
 function diff(a:Uint8Array,b:Uint8Array){let changed=0,peak=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>3)changed++;peak=Math.max(peak,d);}return {changed,peak};}
 refs.setMode("off");const off=draw();
 refs.setMode("baked");let resolution=0;
 if(!mobile){const begin=performance.now();while(performance.now()-begin<10000){refs.refresh();const t=enamel.envMap;resolution=t?.userData.reflectionResolution??0;if(resolution===128)break;await new Promise(r=>setTimeout(r,50));}if(resolution!==128)throw Error("Actual gallery cubemap never decoded");}
 const baked=draw();
 refs.setMode("high");const high=draw();
 refs.setPower(false);const dark=draw();
 refs.setPower(true);const restored=draw();
 refs.setMode("off");const roundtrip=draw();
 const ibl=diff(off,baked),highDelta=diff(baked,high),power=diff(high,dark),restore=diff(high,restored),offRestore=diff(off,roundtrip);
 if(!mobile&&(ibl.changed<10||ibl.peak<5||highDelta.changed<2))throw Error("Physical reflection/aniso rendered no change: "+JSON.stringify({ibl,highDelta}));
 if(mobile&&(ibl.changed!==0||highDelta.changed!==0||enamel.envMap||steel.envMap))throw Error("Compact allocated new reflection work");
 if(power.changed<50||power.peak<10||restore.peak>1||offRestore.peak>1)throw Error("Power/quality optical roundtrip failed");
 const result={mobile,resolution,ibl,highDelta,power,restore,offRestore,image:renderer.domElement.toDataURL("image/png")};
 renderer.dispose();return result;
}
