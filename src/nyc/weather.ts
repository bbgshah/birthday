import * as THREE from "three";
import {createDaylight} from "../rooms/mansion/daylight.ts";
import {easeRain,rainBudget} from "../rooms/mansion/rain-model.ts";
import {easeWetness} from "../rooms/mansion/wet-model.ts";
import {createWeatherDaylight,readWeather,writeWeather,type WeatherProfile,type WeatherDay} from "./weather-state.ts";
import {urbanEnvironment,installUrbanSky,urbanLightDirection} from "./sky.ts";
import type {CityMaterials} from "./materials.ts";
const coldSky=new THREE.Color(0x9caebb),white=new THREE.Color(0xffffff),asphalt=new THREE.Color(0x737b82);
function rng(seed:number){let x=seed>>>0;return()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}}
export function applyCityAtmosphere(m:CityMaterials,profile:WeatherProfile,day:WeatherDay,wet:number){
  const env=urbanEnvironment(profile,day);
  const night=1-Math.min(1,Math.max(0,day.strength/.45));
  const intensity=profile.time==="night"||day.celestial.sunVisible<.12?.26:.75;
  for(const material of [m.brick,m.brick2,m.stone,m.stone2,m.glass,m.glass2,m.closeLit])material.emissiveIntensity=night*.95;
  m.streetLampGlow.visible=night>.25;m.streetLightPool.visible=night>.25;m.streetLightPool.opacity=.62*night;
  for(const material of [m.glass,m.glass2,m.closeGlass,m.closeLit,m.water,m.road,m.walkway,m.driveway]){
    if(material.envMap!==env){material.envMap=env;material.needsUpdate=true}
    material.envMapIntensity=intensity*(material===m.road||material===m.walkway||material===m.driveway?.20+.58*wet:.75);
  }
  for(const material of [m.road,m.walkway,m.driveway]){
    const road=material===m.road;material.color.copy(road?asphalt:white).multiplyScalar(1-wet*(road?.30:.18));
    material.roughness=(road?.96:.92)-(road?.47:.30)*wet;
  }
}
export function createCityWeather(scene:THREE.Scene,m:CityMaterials,sun:THREE.DirectionalLight,hemi:THREE.HemisphereLight,mobile:boolean){
  let profile=readWeather(),amount=profile.condition==="rain"?.75:0,wet=profile.condition==="rain"?.55:0;
  const sample=createDaylight(),weatherDay=createWeatherDaylight(),sky=installUrbanSky(scene);
  const rand=rng(81739),dummy=new THREE.Object3D(),drops:{x:number;y:number;z:number;speed:number}[]=[];
  let rain:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>|null=null;
  let appliedAt=-Infinity,lastSky=-Infinity,currentDay=sample(performance.now()),shadowAngle=NaN,shadowKey="";
  const shadowFocus=new THREE.Vector3(Infinity,0,Infinity),shadowDirection=new THREE.Vector3(),sunDirection=new THREE.Vector3();
  const axis=new THREE.Vector3(.09,-1,.04).normalize(),up=new THREE.Vector3(0,1,0);
  const tilt=new THREE.Quaternion().setFromUnitVectors(up,axis);
  function spawn(p:{x:number;y:number;z:number;speed:number},c:THREE.Vector3,initial=false){
    p.x=c.x+(rand()-.5)*30;p.z=c.z+(rand()-.5)*30;p.y=c.y+(initial?rand()*14-2:12+rand()*3);p.speed=10+rand()*6;
  }
  return {
    get profile(){return {...profile}},get day(){return currentDay},
    set(p:WeatherProfile){profile=p;writeWeather(p);lastSky=appliedAt=-Infinity},
    update(now:number,dt:number,camera:THREE.Camera,low:boolean,detailShadows:boolean){
      amount=easeRain(amount,profile.condition==="rain",dt);wet=easeWetness(wet,profile.condition==="rain",dt);
      const day=weatherDay(sample(now),profile,amount,now);currentDay=day;
      if(now-lastSky>180){lastSky=now;sky(day,now,profile,true);if(scene.fog instanceof THREE.FogExp2){scene.fog.color.copy(day.sky);scene.fog.density=.00028+(day.rain??0)*.00065}}
      sun.color.copy(day.sun);sun.intensity=1.9*day.strength;hemi.color.copy(day.sky).lerp(coldSky,.32);hemi.intensity=.55+1.45*day.strength;
      const shadow=detailShadows&&day.strength>.45&&profile.condition==="clear",key=profile.condition+profile.time;
      urbanLightDirection(day,profile,sunDirection);
      const moved=shadowFocus.distanceToSquared(camera.position)>16,changed=Math.abs(day.angle-shadowAngle)>.025||shadowKey!==key||shadowDirection.distanceToSquared(sunDirection)>.0005;
      if(!shadow||!sun.castShadow||moved||changed){
        shadowFocus.copy(camera.position);shadowDirection.copy(sunDirection);shadowAngle=day.angle;shadowKey=key;
        sun.target.position.set(camera.position.x,camera.position.y-1.6,camera.position.z);
        sun.position.copy(sun.target.position).addScaledVector(sunDirection,92);
        if(shadow)sun.shadow.needsUpdate=true;
      }
      sun.castShadow=shadow;
      if(now-appliedAt>=220){appliedAt=now;applyCityAtmosphere(m,profile,day,wet)}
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
        dummy.position.set(d.x,d.y,d.z);dummy.quaternion.copy(tilt);dummy.scale.setScalar(1);dummy.updateMatrix();rain.setMatrixAt(i,dummy.matrix);
      }
      rain.count=n;rain.visible=true;rain.material.opacity=.48*amount;rain.instanceMatrix.needsUpdate=true;
    },
  };
}
