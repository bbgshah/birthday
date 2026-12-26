import * as THREE from "three";
import { openRoomRenderer } from "../src/rooms/renderer";
import { EstateSun,installFixtureLighting,interiorSunTransmission } from "../src/rooms/mansion/lighting";
import { createEstateSunShadows } from "../src/rooms/mansion/sun-shadows";

// Actual directional light and shadow-map regression: the same scene and
// map size render with the old wide frustum and the focused Ultra frustum.
export async function checkShadowFocus(){
  const canvas=document.createElement("canvas");document.body.append(canvas);
  const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer,W=480,H=360;
  renderer.setSize(W,H,false);renderer.shadowMap.enabled=true;
  const scene=new THREE.Scene(),estate=new THREE.Group();scene.add(estate,new THREE.AmbientLight(0xffffff,.24));scene.background=new THREE.Color(0x111a25);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(9,7),new THREE.MeshStandardMaterial({color:0xece3d2,roughness:.75}));
  floor.rotation.x=-Math.PI/2;floor.position.set(18,0,5);floor.name="Mansion architecture";estate.add(floor);
  for(const [x,z,w] of [[16.9,5,.35],[18,5,.45],[19.25,5,.22]]){
    const column=new THREE.Mesh(new THREE.BoxGeometry(w,2,w),new THREE.MeshStandardMaterial({color:0x6c4c35,roughness:.6}));
    column.name="Mansion furniture";column.position.set(x,1,z);estate.add(column);
  }
  installFixtureLighting(estate);
  const sun=new EstateSun(0xffffff,3.1);scene.add(sun,sun.target);
  const shadows=createEstateSunShadows(sun,estate);
  shadows.setEnabled(true,true);interiorSunTransmission.value=.74;
  const camera=new THREE.OrthographicCamera(-3.4,3.4,2.55,-2.55,.1,50);
  camera.position.set(18,8,5);camera.up.set(0,0,-1);camera.lookAt(18,0,5);
  const gl=renderer.getContext() as WebGL2RenderingContext;
  const captures:Uint8Array[]=[];
  for(const name of ["wide","focus","disabled","focus"]){
    let focus:{x:number;z:number;radius:number};
    if(name==="wide"){
      focus={x:18,z:5,radius:56};
      const c=sun.shadow.camera;c.left=c.bottom=-56;c.right=c.top=56;c.updateProjectionMatrix();
      sun.shadow.normalBias=.065;sun.shadow.radius=2.4;
    }else{
      shadows.focus(true,"grounds",{x:18,z:30},Math.PI/2);
      focus=shadows.focus(true,"foyer",{x:18,z:5},Math.PI/2);
      if(focus.radius!==26)throw Error("Expected a focused midday map");
    }
    interiorSunTransmission.value=name==="disabled"?0:.74;
    sun.target.position.set(focus.x,0,focus.z);sun.position.set(focus.x+10,42,focus.z+26);
    sun.shadow.needsUpdate=true;renderer.render(scene,camera);
    const pixels=new Uint8Array(W*H*4);
    gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);captures.push(pixels);
  }
  const diff=(a:Uint8Array,b:Uint8Array)=>{
    let sum=0,n=0;for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++){sum+=Math.abs(a[i+k]-b[i+k]);n++;}
    return sum/n;
  };
  const green=(p:Uint8Array)=>p[4*(90*W+Math.floor(W*.70))+1];
  const [wide,focused,disabled,restored]=captures;
  if(diff(wide,focused)<.2||green(focused)-green(disabled)<20||diff(focused,restored)>1)
    throw Error("Focused sunlight or transmission did not update");
  return {map:sun.shadow.mapSize.x,wideRadius:56,focusedRadius:26,texelMetres:[112/2048,52/2048],pixelDifference:diff(wide,focused),lit:green(focused),disabled:green(disabled),restorationError:diff(focused,restored),backend:canvas.dataset.renderer};
}
