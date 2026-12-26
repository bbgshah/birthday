import * as THREE from "three";
import {installSky} from "../rooms/sky.ts";
import {readWeather,skyKey,type WeatherDay,type WeatherProfile} from "./weather-state.ts";
type Key="clear"|"cloudy"|"rain"|"night";
type Asset={photo:THREE.Texture|null;cube:THREE.CubeTexture|null;hdr:THREE.Texture|null;hdrLoading:boolean};
const assets=new Map<Key,Asset>();
const graphicsNative=()=>typeof document!=="undefined"&&document.querySelector<HTMLCanvasElement>("canvas[data-renderer]")?.dataset.renderer==="webgpu";
function toCube(source:HTMLImageElement|HTMLCanvasElement){
  // Bounded six-face conversion of the genuine CC0 pure-sky image. This
  // follows Three's cube-face directions and is the robust WebGL2 fallback
  // without half-float equirectangular PMREM copying on software/mobile GPUs.
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=256;
  const c=canvas.getContext("2d")!;c.drawImage(source,0,0,512,256);const input=c.getImageData(0,0,512,256).data;
  const faces:HTMLCanvasElement[]=[],size=128;
  for(let face=0;face<6;face++){
    const f=document.createElement("canvas");f.width=f.height=size;const ctx=f.getContext("2d")!,image=ctx.createImageData(size,size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const u=(i+.5)/size*2-1,v=(j+.5)/size*2-1;
      const d=face===0?[1,-v,-u]:face===1?[-1,-v,u]:face===2?[u,1,v]:face===3?[u,-1,-v]:face===4?[u,-v,1]:[-u,-v,-1];
      const n=Math.hypot(...d),a=(Math.atan2(d[2],d[0])/(Math.PI*2)+.5+1)%1,b=.5-Math.asin(d[1]/n)/Math.PI;
      const k=(Math.min(255,Math.max(0,Math.floor(b*256)))*512+Math.min(511,Math.floor(a*512)))*4,at=(j*size+i)*4;
      image.data[at]=input[k];image.data[at+1]=input[k+1];image.data[at+2]=input[k+2];image.data[at+3]=255;
    }
    ctx.putImageData(image,0,0);faces.push(f);
  }
  const t=new THREE.CubeTexture(faces);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t;
}
function fallback(key:Key){
  const c=document.createElement("canvas");c.width=256;c.height=128;const x=c.getContext("2d")!;
  const gradient=x.createLinearGradient(0,0,0,c.height);
  const colors=key==="night"?["#101d34","#43546b","#252c38"]:key==="rain"?["#788695","#b7c4cb","#7f8990"]:key==="cloudy"?["#8ca7bd","#d4dde1","#7e919a"]:["#5b9bd8","#d6e7ee","#8c9da6"];
  gradient.addColorStop(0,colors[0]);gradient.addColorStop(.5,colors[1]);gradient.addColorStop(1,colors[2]);x.fillStyle=gradient;x.fillRect(0,0,256,128);
  return toCube(c);
}
function loadHDR(key:Key,a:Asset){
  if(!graphicsNative()||a.hdrLoading||a.hdr)return;
  a.hdrLoading=true;
  void import("three/addons/loaders/HDRLoader.js").then(({HDRLoader})=>{
    new HDRLoader().load(import.meta.env.BASE_URL+"nyc-data/sky/"+key+".hdr",t=>{
      if(assets.get(key)!==a){t.dispose();return}
      t.mapping=THREE.EquirectangularReflectionMapping;a.hdr=t;
    },undefined,()=>{});
  }).catch(()=>{});
}
function asset(key:Key):Asset{
  const old=assets.get(key);
  if(old){loadHDR(key,old);return old;}
  const a:Asset={photo:null,cube:null,hdr:null,hdrLoading:false};
  assets.set(key,a);
  if(typeof document==="undefined")return a;
  new THREE.TextureLoader().load(import.meta.env.BASE_URL+"nyc-data/sky/"+key+".jpg",t=>{
    t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;if(assets.get(key)!==a){t.dispose();return}
    a.photo=t;
    a.cube=toCube(t.image as HTMLImageElement);
  },undefined,()=>{if(assets.get(key)===a)a.cube=fallback(key)});
  loadHDR(key,a);return a;
}
export function releaseProbes(){
  for(const a of assets.values()){a.cube?.dispose();a.hdr?.dispose();a.photo?.dispose()}
  assets.clear();
}
export function urbanEnvironment(profile:WeatherProfile,day:WeatherDay){
  const a=asset(skyKey(profile,day));return graphicsNative()&&a.hdr?a.hdr:a.cube;
}
export function installUrbanSky(scene:THREE.Scene){
  const updateProcedural=installSky(scene),node=scene.backgroundNode;let last:THREE.Texture|null=null;
  return (day:WeatherDay&{rain?:number},now:number,profile=readWeather(),usePhoto=true)=>{
    updateProcedural(day,now);
    const a=asset(skyKey(profile,day)),photo=usePhoto&&a.photo?(graphicsNative()?a.photo:a.cube):null;
    if(photo!==last){last=photo;scene.background=photo;scene.backgroundNode=photo?null:node}
    scene.backgroundIntensity=1;scene.userData.urbanSkyKey=skyKey(profile,day);scene.userData.urbanSkyPhoto=Boolean(photo);
    scene.userData.urbanSkyHDR=Boolean(graphicsNative()&&a.hdr);scene.userData.urbanSkyEnvironment=graphicsNative()&&a.hdr?"hdr":a.photo?"ldr-cube":"procedural-cube";
  };
}
// Only explicitly exposed architectural glazing is redirected away from old
// estate probes. Indoor partitions and privacy glass retain their own maps.
const glassCache=new WeakMap<THREE.Object3D,THREE.MeshStandardMaterial[]>();
export function refreshCityGlass(root:THREE.Object3D,profile:WeatherProfile,day:WeatherDay,enabled=true,direction?:THREE.Vector3){
  let materials=glassCache.get(root);
  if(!materials){const set=new Set<THREE.MeshStandardMaterial>();root.traverse(o=>{
    const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
    for(const item of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
      const m=item as THREE.MeshStandardMaterial;if(m.isMeshStandardMaterial&&m.userData.cityExteriorReflection)set.add(m);
    }
  });materials=[...set];if(materials.length)glassCache.set(root,materials);}
  const env=enabled?urbanEnvironment(profile,day):null;
  for(const m of materials){
    if(m.envMap!==env){m.envMap=env;m.needsUpdate=true}
    if(direction&&profile.time!=="night"&&profile.condition==="clear")m.envMapRotation.setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(clearSkySunDirection(),direction));
    else m.envMapRotation.set(0,0,0);
    m.envMapIntensity=.13+.50*Math.min(1,day.strength);
  }
}

// The clear CC0 pure-sky source has a compact solar disk at the measured
// equirectangular centroid (u=.600586,v=.261350, v downward). Matching its
// direction to the direct light avoids an illustrative sky sun on the
// opposite side of street shadows. This is source-image alignment, not an
// assertion of live time, weather or geographic due north.
export const CLEAR_SKY_SUN_UV={u:.600586,v:.261350} as const;
export function clearSkySunDirection(out=new THREE.Vector3()){
  const azimuth=(CLEAR_SKY_SUN_UV.u-.5)*Math.PI*2,elevation=(.5-CLEAR_SKY_SUN_UV.v)*Math.PI;
  return out.set(Math.cos(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.sin(azimuth)*Math.cos(elevation));
}
export function urbanLightDirection(day:Pick<WeatherDay,"angle"|"strength">&Partial<WeatherDay>,profile=readWeather(),out=new THREE.Vector3()){
  if(profile.condition==="clear"&&profile.time!=="night"&&(day.celestial?.sunVisible??Number(day.strength>.2))>.12&&assets.get("clear")?.photo)return clearSkySunDirection(out);
  // The existing production procedural sky retains its original direction.
  return out.set(35*Math.cos(day.angle),8+34*Math.sin(day.angle),26).normalize();
}
