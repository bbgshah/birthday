import * as THREE from "three";
import {cutCrystalGeometry,cutTumblerGeometry,decorativeGlass} from "../src/rooms/mansion/decorative-glass";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {createRoomReflections} from "../src/rooms/mansion/reflections";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {openRoomRenderer} from "../src/rooms/renderer";
import {isMobileScreen} from "../src/video-render";
import {DECORATIVE_OPTICS} from "../src/rooms/mansion/decorative-optics-model.ts";

export async function checkDecorativeOptics(){
 const mobile=isMobileScreen(navigator),source=bakedReflection("estate",false);
 const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root);
 scene.background=new THREE.Color(0x596572);
 const crystal=new THREE.Mesh(cutCrystalGeometry(mobile),decorativeGlass("crystal",source,mobile));
 crystal.scale.set(.07,.10,.07);crystal.position.set(-.10,.115,0);
 const cup=new THREE.Mesh(cutTumblerGeometry(mobile),decorativeGlass("tumbler",source,mobile));cup.position.set(.11,0,0);
 const liquid=new THREE.Mesh(new THREE.CircleGeometry(.074,mobile?16:32),decorativeGlass("water",source,mobile));
 liquid.geometry.rotateX(-Math.PI/2);liquid.position.set(.11,.073,0);
 root.add(crystal,cup,liquid);
 const backdrop=new THREE.Mesh(new THREE.PlaneGeometry(.65,.40),new THREE.MeshBasicMaterial({color:0x6c898b}));backdrop.position.set(0,.15,-.16);root.add(backdrop);
 const bar=new THREE.Mesh(new THREE.PlaneGeometry(.035,.40),new THREE.MeshBasicMaterial({color:0x32474b}));bar.position.set(.1,.15,-.15);root.add(bar);
 const sun=new THREE.DirectionalLight(0xffeed9,2),ambient=new THREE.HemisphereLight(0xf1f7ff,0x68513e,1.1);
 sun.position.set(-.4,1,.6);scene.add(sun,ambient);
 installFixtureLighting(root);
 const controller=createRoomReflections(root,new THREE.Group(),new THREE.Group());
 controller.setMode("baked");controller.update(1.65,18,2.1,"foyer");await whenBakedReflectionsReady();
 const current=()=>[crystal,cup,liquid].map(m=>m.material as THREE.MeshPhysicalMaterial);
 if(current().some(m=>m.metalness!==0||m.transmission!==0||m.depthWrite||m.blending!==THREE.CustomBlending))throw Error("Decorative node optical pipeline invalid");
 if(current().some(m=>m.envMap!==source))throw Error("Foyer decorative surfaces missed the estate cube");
 const canvas=document.createElement("canvas"),W=480,H=280;document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(W,H,false);
 const camera=new THREE.PerspectiveCamera(50,W/H,.02,4);camera.position.set(0,.23,.48);camera.lookAt(0,.09,0);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function render(){renderer.render(scene,camera);const data=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;}
 const estate=render();
 const wellness=bakedReflection("wellness",false);
 controller.update(1.65,43.5,-17.5,"wellness");await whenBakedReflectionsReady();controller.update(1.65,43.5,-17.5,"wellness");
 if(wellness===source||current().some(m=>m.envMap!==wellness)||wellness.userData.reflectionResolution!==128)throw Error("Decorative glass did not route to local wellness IBL");
 const health=render();controller.setMode("off");const off=render();
 if(current().some(m=>m.envMap!==null))throw Error("Decorative glass reflection Off retained a map");
 controller.setMode("baked");controller.update(1.65,43.5,-17.5,"wellness");render();const image=canvas.toDataURL("image/png");
 const diff=(a:Uint8Array,b:Uint8Array)=>{let changed=0,peak=0;for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>2)changed++;peak=Math.max(peak,d);}return {changed,peak};};
 const local=diff(estate,health),toggle=diff(health,off);
 if(local.changed<10||toggle.changed<10)throw Error("Decorative local optics never rendered visibly "+JSON.stringify({local,toggle}));
 return {mobile,local,toggle,crystalTriangles:crystal.geometry.attributes.position.count/3,tumblerTriangles:(cup.geometry.index?.count??0)/3,
  ior:current().map(m=>m.ior),opacity:Object.values(DECORATIVE_OPTICS).map(p=>p.opacity),image};
}
