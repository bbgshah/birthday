import * as THREE from "three";
import {openRoomRenderer,roomEffects} from "../src/rooms/renderer.ts";

// Tiny real WebGL2/TSL fixture: no full world, no screenshot/readback,
// demonstrates asynchronous raw reset and last actual room-frame snapshot.
export async function checkDrawMetrics(){
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true,mode:0});
 if(output.native)throw Error("Expected WebGL2 fixture");
 const {renderer,drawMetrics}=output;renderer.setPixelRatio(1);renderer.setSize(96,64,false);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0);
 const camera=new THREE.PerspectiveCamera(45,1.5,.1,20);camera.position.z=4;camera.updateMatrixWorld();
 const geometry=new THREE.BoxGeometry(.5,.5,.5),material=new THREE.MeshBasicMaterial({color:0xccaa88});
 for(const x of [-.6,.6]){const cube=new THREE.Mesh(geometry,material);cube.position.x=x;scene.add(cube);}
 const effects=roomEffects(renderer,scene,camera,true);
 const draw=(enabled:boolean)=>drawMetrics.draw(()=>effects.draw(enabled,false),()=>canvas.dataset.postEffects);
 const raf=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
 try{
  // Same-frame unrelated warmup draw must not be attributed to the room frame.
  renderer.render(scene,camera);const before=renderer.info.render.drawCalls;
  draw(false);const direct=drawMetrics.read(),rawAfter=renderer.info.render.drawCalls;
  if(before<=0||direct.drawCalls===null||direct.drawCalls!==rawAfter-before||direct.triangles===null||direct.triangles<24||direct.drawMode!=="off")throw Error("Direct metrics mismatch "+JSON.stringify({before,direct,rawAfter}));
  // Three's internal RAF resets counters even though the game did not draw.
  await raf();await raf();
  const idle=drawMetrics.read(),rawIdle=renderer.info.render.drawCalls;
  if(rawIdle!==0||JSON.stringify(idle)!==JSON.stringify(direct))throw Error("Idle snapshot failed "+JSON.stringify({idle,direct,rawIdle}));
  draw(true);const post=drawMetrics.read();
  if(post.drawMode!=="contact"||post.drawCalls===null||post.drawCalls<=direct.drawCalls||post.renderInvocations===null||direct.renderInvocations===null||post.renderInvocations<=direct.renderInvocations||post.triangles===null||post.triangles<=direct.triangles)throw Error("Post pipeline metrics mismatch "+JSON.stringify({post,direct}));
  await raf();await raf();
  if(drawMetrics.read().drawSerial!==2||renderer.info.render.drawCalls!==0)throw Error("PostFX idle changed snapshot");
  return {backend:"webgl2",before,direct,rawAfter,rawIdle,post,afterIdle:drawMetrics.read()};
 }finally{effects.dispose();geometry.dispose();material.dispose();await output.retire();canvas.remove();}
}
