import * as THREE from "three";
import {createDaylight} from "../rooms/mansion/daylight.ts";
import {rainBudget} from "../rooms/mansion/rain-model.ts";
import {celestialSample} from "../rooms/mansion/celestial.ts";
import {installSky} from "../rooms/sky.ts";
import {ClimateTrack,illumination} from "./solar.ts";
import {readWeather,writeWeather,type WeatherProfile,type WeatherDay} from "./weather-state.ts";
import {urbanEnvironment,clearSkySunDirection,releaseProbes} from "./sky.ts";
import {setWetness} from "./pavement.ts";
import type {CityMaterials} from "./materials.ts";
const white=new THREE.Color(0xffffff),asphalt=new THREE.Color(0x747f89);
function rng(seed:number){let x=seed>>>0;return()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}}
export function applyCityAtmosphere(m:CityMaterials,profile:WeatherProfile,day:WeatherDay,wet:number,direction?:THREE.Vector3){
  const env=urbanEnvironment(profile,day);
  const night=1-Math.min(1,Math.max(0,day.strength/.45));
  const intensity=.12+.66*Math.min(1,day.strength);
  const rotation=direction?new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(clearSkySunDirection(),direction)):null;
  for(const material of [m.brick,m.brick2,m.stone,m.stone2,m.glass,m.glass2,m.closeLit])material.emissiveIntensity=night*.53;
  m.streetLampGlow.visible=night>.25;m.streetLightPool.visible=night>.25;m.streetLightPool.opacity=.62*night;
  for(const material of [m.glass,m.glass2,m.closeGlass,m.closeLit,m.water,m.road,m.walkway,m.driveway]){
    if(material.envMap!==env){material.envMap=env;material.needsUpdate=true}
    if(rotation&&profile.time!=="night"&&profile.condition==="clear")material.envMapRotation.copy(rotation);else material.envMapRotation.set(0,0,0);
    material.envMapIntensity=intensity*(material===m.road||material===m.walkway||material===m.driveway?.23+.92*wet:.75);
  }
  for(const material of [m.road,m.walkway,m.driveway]){
    setWetness(material,wet);
    const road=material===m.road;material.color.copy(road?asphalt:white).multiplyScalar(1-wet*(road?.30:.18));
    material.roughness=(road?.96:.92)-(road?.22:.17)*wet;
  }
}
export function createCityWeather(scene:THREE.Scene,m:CityMaterials,sun:THREE.DirectionalLight,hemi:THREE.HemisphereLight,mobile:boolean){
  const track=new ClimateTrack(readWeather(),performance.now()),sunDirection=new THREE.Vector3();
  const sky=installSky(scene,sunDirection),currentDay=createDaylight()(0);
  const zenith=new THREE.Color(0xb8dafa),slate=new THREE.Color(0xabb8c1),amber=new THREE.Color(0xffae74);
  const plaster=new THREE.Color(0xe3c4a5),evening=new THREE.Color(0x566185),ivory=new THREE.Color(0xfff2d8);
  let exposure=1,probeProfile=track.profile;
  const rand=rng(81739),dummy=new THREE.Object3D(),drops:{x:number;y:number;z:number;speed:number}[]=[];
  let rain:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>|null=null;
  let appliedAt=-Infinity;
  const shadowFocus=new THREE.Vector3(Infinity,0,Infinity),shadowDirection=new THREE.Vector3();
  const axis=new THREE.Vector3(.09,-1,.04).normalize(),up=new THREE.Vector3(0,1,0);
  const tilt=new THREE.Quaternion().setFromUnitVectors(up,axis);
  function spawn(p:{x:number;y:number;z:number;speed:number},c:THREE.Vector3,initial=false){
    p.x=c.x+(rand()-.5)*30;p.z=c.z+(rand()-.5)*30;p.y=c.y+(initial?rand()*14-2:12+rand()*3);p.speed=6+rand()*4;
  }
  return {
    get profile(){return {...track.profile}},get day(){return currentDay},get probe(){return probeProfile},get direction(){return sunDirection},get exposure(){return exposure},
    set(p:WeatherProfile){track.select(p,performance.now());writeWeather(p);appliedAt=-Infinity},
    dispose(){
      if(rain){rain.removeFromParent();rain.geometry.dispose();rain.material.dispose();rain.dispose();rain=null}
      sky.dispose();releaseProbes();
    },
    update(now:number,dt:number,camera:THREE.Camera,low:boolean,detailShadows:boolean){
      const c=track.sample(now),light=illumination(c),{day,dusk,night,sunPower}=light,amount=c.rain;
      const {x,y,z}=light.sun;
      sunDirection.set(x,y,z);
      const d=currentDay;
      d.strength=.035+.965*day;
      d.angle=c.hour*Math.PI/12;
      d.celestial=celestialSample(c.clock,c.hour);
      d.celestial.sunVisible=light.beam;
      d.sky.setHex(0x273756).lerp(zenith,day).lerp(slate,c.cloud*day).lerp(amber,dusk*.88);
      d.sun.copy(ivory).lerp(amber,dusk).lerp(evening,night);
      sky({...d,rain:c.cloud},now);
      exposure=light.exposure;
      if(scene.fog instanceof THREE.FogExp2){scene.fog.color.copy(d.sky);scene.fog.density=light.density}
      sun.color.copy(d.sun);sun.intensity=3.55*sunPower;
      hemi.color.copy(evening).lerp(zenith,day).lerp(white,c.cloud*day*.46);
      hemi.groundColor.copy(evening).lerp(plaster,day).multiplyScalar(.68);
      hemi.intensity=.79+day*(1.10+.6*c.cloud)+dusk*.32;
      const shadow=detailShadows&&sunPower>.065;
      sun.shadow.radius=1.6+c.cloud*2;
      sun.shadow.intensity=.87-.42*c.cloud;
      if(!shadow||!sun.castShadow||shadowFocus.distanceToSquared(camera.position)>16||shadowDirection.distanceToSquared(sunDirection)>.00007){
        shadowFocus.copy(camera.position);shadowDirection.copy(sunDirection);
        sun.target.position.set(camera.position.x,camera.position.y-1.6,camera.position.z);
        sun.position.copy(sun.target.position).addScaledVector(sunDirection,92);
        if(shadow)sun.shadow.needsUpdate=true;
      }
      sun.castShadow=shadow;
      if(now-appliedAt>=120){
        appliedAt=now;
        const profile:WeatherProfile={condition:amount>.55?"rain":c.cloud>.62?"cloudy":"clear",time:night>.7?"night":"day"};
        probeProfile=profile;
        applyCityAtmosphere(m,profile,d,c.wet,sunDirection);
        scene.userData.urbanSkyKey=night>.7?"night":profile.condition;
        scene.userData.urbanSkyPhoto=false;
        scene.userData.urbanSkyHDR=m.road.envMap instanceof THREE.DataTexture;
        scene.userData.urbanSkyEnvironment=scene.userData.urbanSkyHDR?"hdr":m.road.envMap?"ldr-cube":"loading";
      }
      if(amount<.005){if(rain)rain.visible=false;return}
      const capacity=rainBudget(mobile,"high");
      if(!rain){
        const mat=new THREE.MeshBasicMaterial({color:0xd2e5f0,transparent:true,opacity:.36,depthWrite:false});
        rain=new THREE.InstancedMesh(new THREE.CylinderGeometry(.003,.006,.38,3,1,true),mat,capacity);rain.name="Original local rain streaks";rain.frustumCulled=false;rain.renderOrder=3;scene.add(rain);
        for(let i=0;i<capacity;i++){const p={x:0,y:0,z:0,speed:0};spawn(p,camera.position,true);drops.push(p)}
      }
      const n=Math.min(capacity,rainBudget(mobile,low?"low":"high")),p=camera.position;
      for(let i=0;i<n;i++){
        const d=drops[i];d.x+=.8*dt;d.y-=d.speed*dt;d.z+=.35*dt;
        if(d.y<p.y-3||Math.abs(d.x-p.x)>15||Math.abs(d.z-p.z)>15)spawn(d,p);
        dummy.position.set(d.x,d.y,d.z);dummy.quaternion.copy(tilt);dummy.scale.set(1,d.speed/14,1);dummy.updateMatrix();rain.setMatrixAt(i,dummy.matrix);
      }
      rain.count=n;rain.visible=true;rain.material.opacity=.61*amount;rain.instanceMatrix.needsUpdate=true;
    },
  };
}
