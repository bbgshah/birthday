import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Block,type Seating} from "../src/rooms/mansion/kit";
import {buildMusicPavilion} from "../src/rooms/mansion/music-pavilion";
import {MUSIC as B,MUSIC_DESK as D,MUSIC_LIGHTS} from "../src/rooms/mansion/music-layout.ts";
import {renderMusicTake,encodeMusicWav} from "../src/rooms/mansion/music-instrument.ts";
import {housePower} from "../src/rooms/mansion/power";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {createRoomReflections} from "../src/rooms/mansion/reflections";
import {isMobileScreen} from "../src/video-render";

export async function checkMusicPavilion(nativeOnly=false){
 const scene=new THREE.Scene(),root=new THREE.Group(),batch=new Batch(),blocks:Block[]=[];
 scene.add(root);scene.background=new THREE.Color(0x252126);
 const controls=new Map<string,()=>void>(),seats:Seating[]=[];
 const step=buildMusicPavilion(root,buildKit(batch,finishes(),blocks),(_s,_p,label,_range,_available,action)=>controls.set(label,action),s=>seats.push(s));
 batch.flush(root,"Music pavilion test geometry");
 housePower.set("master",true);housePower.set("music",true);
 const entrance=controls.get("Music pavilion entrance"),open=controls.get("Open recording session"),keyboard=controls.get("Play rehearsal keyboard");
 if(!entrance||!open||!keyboard)throw Error("Native music interactions missing");
 entrance();for(let i=0;i<100;i++)step({x:B.x2+.3,y:1.6,z:-22.4},1/60);
 open();const dialog=document.querySelector<HTMLElement>("#music-pavilion-session")!;
 if(dialog.hidden||!dialog.textContent?.includes("No microphone")||dialog.querySelectorAll("[data-note]").length<12)throw Error("Native isolated recording session did not open");
 dialog.querySelector<HTMLButtonElement>("[data-close]")!.click();if(!dialog.hidden)throw Error("Session failed to release UI");
 let fixtures=0,meshes=0,vertices=0;root.traverse(o=>{
  if(o.userData.music&&o.userData.bakeLayer==="fixed")fixtures++;
  const m=o as THREE.Mesh;if(m.isMesh){meshes++;vertices+=m.geometry.getAttribute("position")?.count??0;}
 });
 if(fixtures!==MUSIC_LIGHTS.length)throw Error("Incorrect physical light fixture count");
 const cube=bakedReflection("music");await whenBakedReflectionsReady();if(cube.userData.reflectionResolution!==128)throw Error("No local music capture");
 if(nativeOnly){
  const tone=Float32Array.from({length:1600},(_,i)=>.15*Math.sin(i*2*Math.PI*261.63/8000));
  const wav=encodeMusicWav([tone,tone],8000);
  if(new DataView(wav).getUint32(40,true)!==tone.length*4)throw Error("PCM export encoding mismatch");
  return {mobile:isMobileScreen(navigator),nativeOnly:true,fixtures,meshes,vertices,bounds:blocks.length,controls:controls.size,reflectionResolution:cube.userData.reflectionResolution,wavBytes:wav.byteLength};
 }
 const W=640,H=400,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(W,H,false);
 installFixtureLighting(root);await installLightProbes(scene,[root]);
 const reflections=createRoomReflections(root,new THREE.Group(),new THREE.Group());reflections.setMode("baked");reflections.update(1.68,B.x,B.z,"music");
 let local=0;root.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh&&!Array.isArray(m.material)&&(m.material as THREE.MeshStandardMaterial).envMap===cube)local++;});if(!local)throw Error("Music surfaces did not select own capture");
 const camera=new THREE.PerspectiveCamera(69,W/H,.03,50);camera.position.set(-13.0,1.65,-21.15);camera.lookAt(D.x,1.25,D.z);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function draw(){renderer.render(scene,camera);const p=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;}
 const on=draw(),image=canvas.toDataURL("image/png");
 housePower.set("music",false);const off=draw();housePower.set("music",true);const back=draw();
 let changed=0,peak=0,restore=0;
 for(let i=0;i<on.length;i+=4)for(let c=0;c<3;c++){const x=Math.abs(on[i+c]-off[i+c]);if(x>3)changed++;peak=Math.max(peak,x);restore=Math.max(restore,Math.abs(on[i+c]-back[i+c]));}
 if(changed<100||peak<8||restore>1)throw Error("Music baked branch toggle failed "+JSON.stringify({changed,peak,restore}));
 let wavBytes=0,wavError="";
 try{
 // A single original test tone exercises the exported local PCM path
 // without fetching or reconstructing any music.
 const wav=await renderMusicTake([{note:60,instrument:"felt",velocity:.4,at:0,duration:.18}]);
 const data=new DataView(wav);if(data.getUint32(0,false)!==0x52494646||data.getUint16(22,true)!==2||data.getUint32(40,true)<=0)throw Error("Invalid original WAV");
 let sounding=false;for(let i=44;i<wav.byteLength;i+=2)if(Math.abs(data.getInt16(i,true))>30){sounding=true;break;}
 if(!sounding)throw Error("Silent note export");

 wavBytes=wav.byteLength;
 }catch(error){wavError=String(error);}
 return {mobile:isMobileScreen(navigator),fixtures,meshes,vertices,bounds:blocks.length,local,wavBytes,wavError,controls:controls.size,changed,peak,restore,image};
}
