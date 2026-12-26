import * as THREE from "three";
import {Shell,tubeGeo,fillet} from "../src/rooms/auditorium/gallery-kit";
import silverUrl from "../src/assets/brushed-silver.png?url";
import {floorAtlasUV} from "../src/rooms/mansion/architectural-detail.ts";
import {scaleMasonryUV} from "../src/rooms/masonry-uv.ts";
import {paint} from "../src/rooms/auditorium/tex";
import {generateMasonryMaps} from "../src/rooms/mansion/masonry-surface.ts";
import {generateMarbleMaps} from "../src/rooms/mansion/marble-surface.ts";
import {isMobileScreen} from "../src/video-render";
import {GALLERY_METRES_PER_TILE} from "../src/rooms/auditorium/gallery-uv.ts";

export async function checkUVContinuity(){
 const compact=isMobileScreen(navigator),radial=compact?6:10;
 const silver=await new THREE.TextureLoader().loadAsync(silverUrl);silver.wrapT=THREE.RepeatWrapping;
 const path=fillet([new THREE.Vector3(-1,-.45,0),new THREE.Vector3(-.2,-.45,0),new THREE.Vector3(-.2,.45,0),new THREE.Vector3(1,.45,0)],.18,compact?4:8);
 const raw=tubeGeo(path,.11,radial);
 if(raw.getAttribute("uv"))throw Error("Untextured sweep now spent dynamic UV memory");
 const shell=new Shell(),metal=shell.material(silver);metal.userData.brushed=true;
 shell.add(raw,metal,0xdbe4ed,new THREE.Matrix4());const source=shell.bins.get(metal)?.[0];
 if(!source)throw Error("No native conduit shell");
 const p=source.attributes.position,uv=source.attributes.uv;
 if(p.count!==raw.attributes.position.count||source.index!.count!==raw.index!.count||!uv||uv.count!==p.count)throw Error("Textured path geometry or UV count");
 const ring=radial+1;let maxV=0;
 for(let i=0;i<p.count;i++){
  if(i%ring===0&&Math.abs(uv.getX(i)-uv.getX(i+radial))>1e-7)throw Error("Brushed axial seam is visible");
  if(Math.abs(p.getX(i)-raw.attributes.position.getX(i))+Math.abs(p.getY(i)-raw.attributes.position.getY(i))+Math.abs(p.getZ(i)-raw.attributes.position.getZ(i))>1e-6)throw Error("Tube positions changed");
  maxV=Math.max(maxV,uv.getY(i));
 }
 const rodShell=new Shell(),rodMat=rodShell.material(silver);rodMat.userData.brushed=true;
 rodShell.rod(rodMat,0xffffff,new THREE.Vector3(0,0,0),new THREE.Vector3(0,3,0),.08,radial);
 const rod=rodShell.bins.get(rodMat)![0],rodUV=rod.attributes.uv,rodGroup=rod.groups[0];
 let rMin=Infinity,rMax=-Infinity;
 for(let k=rodGroup.start;k<rodGroup.start+rodGroup.count;k++){
  const i=rod.index!.getX(k);rMin=Math.min(rMin,rodUV.getY(i));rMax=Math.max(rMax,rodUV.getY(i));
 }
 if(Math.abs(rMax-rMin-3/GALLERY_METRES_PER_TILE)>1e-5)throw Error("Actual Shell rod did not retain physical brush repeat");
 const after=new THREE.Group();shell.flush(after);const mesh=after.children[0] as THREE.Mesh;
 const before=mesh.clone();before.geometry=mesh.geometry.clone();
 before.geometry.setAttribute("uv",new THREE.Float32BufferAttribute(new Float32Array(p.count*2),2));
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x20262e);
 const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});const W=320,H=180;renderer.setSize(W,H,false);
 const camera=new THREE.PerspectiveCamera(52,W/H,.03,30);camera.position.set(0,.18,2.9);camera.lookAt(0,0,0);
 const gl=renderer.getContext(),chart=document.createElement("canvas");chart.width=W*2;chart.height=H*2+44;const c=chart.getContext("2d")!;
 function draw(o:THREE.Object3D,label:string,col:number,row:number){
  scene.add(o);renderer.render(scene,camera);
  const pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  if(gl.getError()!==gl.NO_ERROR)throw Error("UV comparison WebGL error");
  c.drawImage(renderer.domElement,W*col,row*(H+22));c.fillStyle="#1a2028";c.fillRect(W*col,row*(H+22)+H,W,22);c.font="12px sans-serif";c.fillStyle="#efe7d8";c.fillText(label,W*col+8,row*(H+22)+H+15);
  scene.remove(o);return pixels;
 }
 const a=draw(before,"Old conduit: constant texel",0,0),b=draw(after,"Mapped brush: physical path length",1,0);
 let changed=0,peak=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>3)changed++;peak=Math.max(peak,d);}
 if(changed<100||peak<8)throw Error("Mapped native conduit did not render the real finish: "+JSON.stringify({changed,peak}));
 const mk=(data:Uint8ClampedArray,size:number)=>{const t=paint(size,size,(x,w,h)=>{const im=x.createImageData(w,h);im.data.set(data);x.putImageData(im,0,0);});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;};
 const limestone=mk(generateMasonryMaps(128,"limestone",).pixels,128),marble=mk(generateMarbleMaps(256,2).pixels,256);marble.repeat.set(4,4);
 const col=new THREE.CylinderGeometry(.34,.38,1.4,24),transform=new THREE.Matrix4().makeTranslation(-.48,0,0);col.applyMatrix4(transform);scaleMasonryUV(col,transform,.42);
 const slab=new THREE.BoxGeometry(1.2,.18,.8);floorAtlasUV(slab,.5,0,0,0);slab.translate(.52,-.1,0);
 camera.position.set(0,.44,2.6);camera.lookAt(0,0,0);
 draw(new THREE.Mesh(col,new THREE.MeshBasicMaterial({map:limestone})),"Metric tapered shaft and cap",0,1);
 draw(new THREE.Mesh(slab,new THREE.MeshBasicMaterial({map:marble})),"Continuous marble top to fascia",1,1);
 const result={compact,vertices:p.count,indices:raw.index!.count,maxTubeV:maxV,rodVSpan:rMax-rMin,changed,peak,image:chart.toDataURL("image/png")};
 renderer.dispose();return result;
}
