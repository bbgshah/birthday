// Reproducible calibrated estate reference chart. Browser-only scene uses
// the actual production finish palette, no synthetic screenshots or assets.
import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {finishes} from "../src/rooms/mansion/kit";
import {finishDetailMaps,assertTextureColorSpaces} from "../src/rooms/mansion/material-finishes";
import {LINEAR_SWATCHES,detailMapSize} from "../src/rooms/mansion/material-model.ts";
import {isMobileScreen} from "../src/video-render";

export async function checkEstateMaterials(){
  const W=640,H=400,canvas=document.createElement("canvas");document.body.append(canvas);
  const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
  // A calibrated reference must bypass the production filmic curve and
  // use explicit SDR encoding; otherwise a gray reference is tone mapped.
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.toneMappingExposure=1;
  renderer.setSize(W,H,false);
  const scene=new THREE.Scene(),palette=finishes(),mobile=isMobileScreen(navigator);
  scene.background=new THREE.Color(0x20232a);
  scene.add(new THREE.HemisphereLight(0xdbeaff,0x675a49,2.2));
  const key=new THREE.DirectionalLight(0xffeddb,3.5);key.position.set(-2,4,7);scene.add(key);
  const fill=new THREE.DirectionalLight(0xd6e6ff,.9);fill.position.set(4,-1,6);scene.add(fill);
  // Reference white chart is unlit, not a guessed tone-mapped grey paint.
  for(let i=0;i<LINEAR_SWATCHES.length;i++){
    const s=LINEAR_SWATCHES[i],color=new THREE.Color().setRGB(s.linear,s.linear,s.linear);
    const chip=new THREE.Mesh(new THREE.PlaneGeometry(.78,.4),new THREE.MeshBasicMaterial({color,toneMapped:false}));
    chip.position.set((i-2.5)*.97,1.5,0);scene.add(chip);
  }
  const names=["marble","wornMarble","walnut","walnutEnd","touchSteel","brassRecess","hardware","rubber","linen","steel","polishedSteel","stone"] as const;
  const sphere=new THREE.SphereGeometry(.39,36,22);
  names.forEach((name,i)=>{
    const material=palette[name];const chip=new THREE.Mesh(sphere,material);
    chip.position.set((i%6-2.5)*.97,.66-Math.floor(i/6)*1.1,0);scene.add(chip);
  });
  const camera=new THREE.OrthographicCamera(-3.2,3.2,2,-2,.1,50);
  camera.position.z=9;camera.lookAt(0,0,0);
  const sizes:Record<string,number>={};
  for(const kind of ["touchSteel","brassRecess","endGrain"] as const){
    const pair=finishDetailMaps(kind,mobile),other=finishDetailMaps(kind,mobile);
    if(pair!==other)throw Error("Finish map reused with a new allocation");
    assertTextureColorSpaces(pair.color,pair.linear);
    const width=(pair.color.image as HTMLCanvasElement).width;
    if(width!==detailMapSize(kind,mobile))throw Error("Wrong material LOD map size");
    sizes[kind]=width;
  }
  renderer.render(scene,camera);
  const gl=renderer.getContext() as WebGL2RenderingContext,pixels=new Uint8Array(W*H*4);
  gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  const x=(i:number)=>Math.floor(((i-2.5)*.97+3.2)*100);
  const swatches=LINEAR_SWATCHES.map((s,i)=>{
    const p=4*(x(i)+350*W),rgb=[...pixels.slice(p,p+3)];
    if(Math.max(...rgb.map(v=>Math.abs(v-s.srgb)))>5)throw Error("Calibrated reference encoding mismatch "+JSON.stringify({s,rgb}));
    return {linear:s.linear,expected:s.srgb,actual:rgb};
  });
  let peak=0,variation=0;
  for(let i=0;i<names.length;i++){
    const p=4*(x(i%6)+(i<6?266:156)*W);peak=Math.max(peak,pixels[p],pixels[p+1],pixels[p+2]);
    variation+=Math.abs(pixels[p]-pixels[p+8]);
  }
  if(peak<15||variation<1)throw Error("Material reference chart blank");
  return {mobile,sizes,swatches,materials:names,peak,variation,image:canvas.toDataURL("image/png")};
}
