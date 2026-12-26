import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {housePower,type Circuit} from "../src/rooms/mansion/power";
import {CAMPUS_CANOPY_LIGHTS} from "../src/rooms/mansion/campus-layout.ts";
import {SPA_LIGHTS} from "../src/rooms/mansion/spa-layout.ts";
import {FITNESS_LIGHTS} from "../src/rooms/mansion/fitness-layout.ts";
import {ARCADE_LIGHTS} from "../src/rooms/mansion/arcade-layout.ts";
import {RECEPTION_LIGHTS} from "../src/rooms/mansion/reception-layout.ts";
import {ART_LIGHTS} from "../src/rooms/mansion/art-layout.ts";
import {WORKSHOP_LIGHTS} from "../src/rooms/mansion/workshop-layout.ts";
import {TERRACE_LIGHTS} from "../src/rooms/mansion/terrace-layout.ts";
import {QUIET_LIGHTS} from "../src/rooms/mansion/quiet-garden-layout.ts";
const entries:ReadonlyArray<{id:Circuit;x:number;z:number}>=[
 {id:"campus",x:18,z:CAMPUS_CANOPY_LIGHTS[0].z},
 {id:"spa",x:SPA_LIGHTS[5].x,z:SPA_LIGHTS[5].z},
 {id:"fitness",x:FITNESS_LIGHTS[0].x,z:FITNESS_LIGHTS[0].z},
 {id:"arcade",x:ARCADE_LIGHTS[0].x,z:ARCADE_LIGHTS[0].z},
 {id:"reception",x:RECEPTION_LIGHTS[0].x,z:RECEPTION_LIGHTS[0].z},
 {id:"art",x:ART_LIGHTS[6].tx,z:ART_LIGHTS[6].tz},
 {id:"workshop",x:WORKSHOP_LIGHTS[0].x,z:WORKSHOP_LIGHTS[0].z},
 {id:"terrace",x:TERRACE_LIGHTS[0].x+2.15,z:TERRACE_LIGHTS[0].z-.12},
 {id:"quiet",x:QUIET_LIGHTS[0].x+1.20,z:QUIET_LIGHTS[0].z}
];
export async function checkCampusProbes(){
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(128,128,false);
 const scene=new THREE.Scene(),root=new THREE.Group(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,15);
 scene.background=new THREE.Color(0);scene.add(root);
 const tiles=entries.map(p=>{
   const mesh=new THREE.Mesh(new THREE.PlaneGeometry(.7,.7),new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:1}));
   mesh.position.set(p.x,.06,p.z);mesh.rotation.x=-Math.PI/2;root.add(mesh);return mesh;
 });
 installFixtureLighting(root);await installLightProbes(scene,[root]);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 const pixel=new Uint8Array(4);
 function sample(i:number){const p=tiles[i].position;camera.position.set(p.x,7,p.z);camera.up.set(0,0,-1);camera.lookAt(p.x,0,p.z);renderer.render(scene,camera);gl.readPixels(64,64,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return Math.max(...pixel.subarray(0,3))}
 function all(){return entries.map((_,i)=>sample(i))}
 housePower.set("master",true);housePower.set("grounds",true);for(const p of entries)housePower.set(p.id,true);
 const on=all(),matrix:number[][]=[];
 for(const p of entries){housePower.set(p.id,false);matrix.push(all());housePower.set(p.id,true);}
 const restore=all();housePower.set("master",false);const masterOff=all();housePower.set("master",true);
 const valid=on.every(x=>x>7)&&matrix.every((row,i)=>row.every((x,j)=>i===j?x<=4:Math.abs(x-on[j])<=1))&&restore.every((x,i)=>Math.abs(x-on[i])<=1)&&masterOff.every(x=>x<=4);
 const result={rooms:entries.map(p=>p.id),on,matrix,restore,masterOff,valid};
 await output.retire();
 if(!valid)throw Error("Campus baked probe isolation failed: "+JSON.stringify(result));
 return result;
}
