import * as THREE from "three";
import {createAvatar,moveAvatar,stepAvatar,settleAvatar,viewPhone,disposeAvatar} from "../src/party-avatars";
import {isMobileScreen} from "../src/video-render";
import {validPhoneFrame} from "../src/phone-frame";
const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};
const delay=(ms=0)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
export async function checkAvatarActor(){
 const mobile=isMobileScreen(navigator),scene=new THREE.Scene();
 scene.background=new THREE.Color(0x7d8790);
 const source=new THREE.Group(),phoneGeo=new THREE.BoxGeometry(.075,.156,.009),phoneMat=new THREE.MeshStandardMaterial({color:0x293039,roughness:.30});
 source.add(new THREE.Mesh(phoneGeo,phoneMat));
 (window as any).PHN={root:source};
 let sourceDisposed=0;phoneGeo.addEventListener("dispose",()=>sourceDisposed++);phoneMat.addEventListener("dispose",()=>sourceDisposed++);
 const pose={id:"actor-fixture",n:"Guest fixture",x:0,y:1.6,z:0,ry:0},a=createAvatar(pose);
 scene.add(a.model,new THREE.HemisphereLight(0xe9f2ff,0x686057,2.7));
 const key=new THREE.DirectionalLight(0xffe6cf,2.2);key.position.set(4,5,-4);scene.add(key);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(12,12),new THREE.MeshStandardMaterial({color:0xa5a19a,roughness:.8}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-.025;scene.add(floor);
 const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
 renderer.setSize(320,320,false);document.body.append(renderer.domElement);
 const camera=new THREE.PerspectiveCamera(45,1,.05,50);
 let rendered=0;
 function draw(){
  camera.position.copy(a.model.position).add(new THREE.Vector3(2.6,1.7,-3.8));camera.lookAt(a.model.position.x,a.model.position.y+.95,a.model.position.z);
  renderer.render(scene,camera);rendered=Math.max(rendered,renderer.info.render.triangles);
 }
 const metrics={meshes:0,vertices:0,triangles:0,tag:0};
 a.model.traverse(o=>{
  if(o instanceof THREE.Mesh){metrics.meshes++;metrics.vertices+=o.geometry.getAttribute("position").count;metrics.triangles+=(o.geometry.index?.count??o.geometry.getAttribute("position").count)/3;}
  else if(o instanceof THREE.Sprite)metrics.tag=(o.material.map?.image as HTMLCanvasElement|undefined)?.width??0;
 });
 const expected=mobile?[23,2160,2936,256]:[23,3278,4894,512];
 assert(JSON.stringify(Object.values(metrics))===JSON.stringify(expected),"Native avatar LOD geometry differs: "+JSON.stringify(metrics));
 let kneeMin=0,hipMax=0,headTurn=0,blinkMin=1,blinkMax=0;
 try{
  draw();
  for(let n=1;n<=20;n++){
   moveAvatar(a,{...pose,x:n*.12,z:-n*.09,ry:.65,activity:n<6?"reach":""});
   for(let i=0;i<6;i++){
    stepAvatar(a,1/60);kneeMin=Math.min(kneeMin,a.limbs[2].children[1].rotation.x,a.limbs[3].children[1].rotation.x);
    hipMax=Math.max(hipMax,Math.abs(a.limbs[2].rotation.x));headTurn=Math.max(headTurn,Math.abs(a.head.rotation.y));
   }
   if(n%5===0)draw();
  }
  assert(kneeMin<-.06&&hipMax>.12&&headTurn>.03,"Native joint walking/head turn absent");
  for(let i=0;i<600;i++){stepAvatar(a,1/60);blinkMin=Math.min(blinkMin,a.eyes.scale.y);blinkMax=Math.max(blinkMax,a.eyes.scale.y);}
  assert(blinkMin<.2&&blinkMax===1&&a.motion.read().speed===0,"Blink or idle settle absent");
  const seated={...pose,x:2.4,y:1.39,z:-1.8,ry:.65,seated:true,phone:true,phoneEpoch:5,activity:"drink"};
  moveAvatar(a,seated);for(let i=0;i<120;i++)stepAvatar(a,1/60);draw();
  assert(a.lift===1&&a.phone?.body.visible&&a.cup?.visible,"Native phone/drink pose inactive");
  assert(Math.abs(a.limbs[2].rotation.x-1.52)<.001&&Math.abs(a.limbs[2].children[1].rotation.x+1.52)<.001,"Seated joints inconsistent");
  assert(a.head.rotation.x<-.15,"Head gaze did not track handset");
  function wrist(i:number){
   const s=a.limbs[i],e=s.children[1];return new THREE.Vector3(0,-.29,-.012).applyEuler(e.rotation).add(e.position).applyEuler(s.rotation).add(s.position);
  }
  if(!a.phone||!a.cup)throw Error("Missing native props");
  const handsetGap=wrist(1).distanceTo(a.phone.body.position),cupGap=wrist(0).distanceTo(a.cup.position);
  assert(handsetGap<.08&&cupGap<.08,"Prop detached from animated wrist");
  // Actual browser canvas JPEG, passed through native epoch-bound decoder
  // and drawn into the independent read-only phone CanvasTexture.
  const jpeg=document.createElement("canvas");jpeg.width=144;jpeg.height=310;
  const cx=jpeg.getContext("2d")!;cx.fillStyle="#00eeee";cx.fillRect(0,0,144,310);
  const frame=jpeg.toDataURL("image/jpeg",.75);assert(validPhoneFrame(frame),"Fixture raster invalid");
  viewPhone(a,frame,5);
  const end=performance.now()+5000;
  while(performance.now()<end&&a.phone.display.material.color.getHex()!==0xffffff)await delay(20);
  assert(a.phone.display.material.color.getHex()===0xffffff,"Native JPEG was not painted");
  const canvas=a.phone.display.material.map?.image as HTMLCanvasElement;
  const pixel=[...canvas.getContext("2d")!.getImageData(72,155,1,1).data];
  assert(pixel[0]<25&&pixel[1]>210&&pixel[2]>210,"Unexpected native decoded raster");
  settleAvatar(a);
  assert(!a.holding&&a.phone.display.material.color.getHex()===0x080808,"Stale mirror did not black out immediately");
  const cleared=[...canvas.getContext("2d")!.getImageData(72,155,1,1).data];
  assert(cleared.every(v=>v===0),"Stale private raster not cleared");
  viewPhone(a,frame,5);await delay(30);
  assert(a.phone.display.material.color.getHex()===0x080808,"Stale epoch could repaint handset");
  for(let i=0;i<120;i++)stepAvatar(a,1/60);
  assert(a.lift===0&&!a.phone.body.visible&&!a.cup.visible&&a.seated,"Stale props or seat changed unexpectedly");
  moveAvatar(a,{...pose,x:20,y:4.2,z:12,ry:Math.PI-.05});
  assert(a.model.position.distanceTo(new THREE.Vector3(20,2.6,12))<1e-6&&Math.abs(a.model.rotation.y-(Math.PI-.05))<1e-6,"Teleport snap/yaw incorrect");
  for(let i=0;i<10;i++)stepAvatar(a,1/60);
  assert(a.motion.read().speed===0&&a.stride===0,"Teleport generated artificial stride");draw();
  assert(rendered>1000,"Actual WebGL actor draw absent");
  disposeAvatar(a);assert(sourceDisposed===0,"Remote disposal destroyed local handset source");
  return {mobile,...metrics,renderedTriangles:rendered,kneeMin,hipMax,headTurn,blinkMin,handsetGap,cupGap,jpeg:pixel,stale:cleared,teleport:true,localSourcePreserved:true};
 }finally{
  disposeAvatar(a);renderer.dispose();floor.geometry.dispose();(floor.material as THREE.Material).dispose();phoneGeo.dispose();phoneMat.dispose();
 }
}
