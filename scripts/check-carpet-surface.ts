import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {createKit} from "../src/rooms/auditorium/kit";
import {screenDrape} from "../src/rooms/auditorium/drape";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";

export async function checkCarpetSurface(){
 const W=500,H=320,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(W,H,false);
 const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root,new THREE.AmbientLight(0xffe4c7,.75));
 scene.background=new THREE.Color(0x29211c);
 const sun=new THREE.DirectionalLight(0xffe0b7,3.1);sun.position.set(-3,2,3);scene.add(sun);
 const kit=createKit(root,new THREE.MeshStandardMaterial()),otherRoot=new THREE.Group(),other=createKit(otherRoot,new THREE.MeshStandardMaterial());
 const m=kit.mats.carpet,image=m.map?.image as HTMLCanvasElement|undefined;
 if(m.map!==other.mats.carpet.map||m.bumpMap!==other.mats.deck.bumpMap||m.roughnessMap!==m.bumpMap||
    image?.width!==512||m.map?.colorSpace!==THREE.SRGBColorSpace||m.bumpMap?.colorSpace===THREE.SRGBColorSpace||m.bumpScale!==.0032)
  throw Error("Carpet maps are not shared, linear and aligned");
 screenDrape(other);
 const curtain=otherRoot.getObjectByName("Cinema velvet curtain") as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
 if(!curtain||curtain.material.bumpMap===m.bumpMap)throw Error("Curtain incorrectly shares the carpet's pile relief");
 // Differently sized top surfaces share the world-space metric phase.
 const a=kit.slab({x1:0,x2:4,z1:0,z2:6},0,m),b=kit.box(4,.2,6,6,-.1,3,m);
 function edge(mesh:THREE.Mesh<THREE.BufferGeometry>){
  const p=mesh.geometry.getAttribute("position"),n=mesh.geometry.getAttribute("normal"),uv=mesh.geometry.getAttribute("uv"),result:number[][]=[];
  mesh.updateMatrixWorld();
  for(let i=0;i<p.count;i++){
   const world=new THREE.Vector3(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(mesh.matrixWorld);
   const normal=new THREE.Vector3(n.getX(i),n.getY(i),n.getZ(i)).transformDirection(mesh.matrixWorld);
   if(normal.y>.9&&Math.abs(world.x-4)<1e-6&&Math.abs(world.y)<1e-6)result.push([world.z,uv.getX(i),uv.getY(i)]);
  }
  return result;
 }
 const first=edge(a),second=edge(b);
 if(first.length<2||!first.every(p=>second.some(q=>p.every((v,i)=>Math.abs(v-q[i])<1e-6))))throw Error("Adjacent carpet slabs have a UV seam");
 // Lighten a swatch only in this test to ensure the actual pile shader
 // renders fine texture rather than a uniform surface.
 m.color.setHex(0x9e8065);
 installFixtureLighting(root);
 const camera=new THREE.PerspectiveCamera(64,W/H,.01,50);camera.position.set(3.6,.65,4.7);camera.lookAt(4.2,0,3.3);
 renderer.render(scene,camera);
 const gl=renderer.getContext() as WebGL2RenderingContext,bytes=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
 let count=0,sum=0,square=0;
 for(let y=20;y<Math.floor(H*.65);y++)for(let x=40;x<W-40;x++){
  const i=4*(x+y*W),l=.2126*bytes[i]+.7152*bytes[i+1]+.0722*bytes[i+2];sum+=l;square+=l*l;count++;
 }
 const mean=sum/count,variation=Math.sqrt(Math.max(0,square/count-mean*mean));
 if(mean<5||variation<.4)throw Error("Carpet material did not render a visible pile swatch");
 return {backend:canvas.dataset.renderer,mapSize:image!.width,shared:true,seamVertices:first.length,sheen:(m as THREE.MeshPhysicalMaterial).sheen,mean,variation,curtainIndependent:true};
}
