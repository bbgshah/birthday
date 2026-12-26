import {CHEF} from "./chef-layout.ts";
import {ART} from "./art-layout.ts";
import {WORKSHOP} from "./workshop-layout.ts";
import {RECEPTION} from "./reception-layout.ts";
import {SPA} from "./spa-layout.ts";
import {CAMPUS_CANOPY_SHELTERS} from "./campus-layout.ts";
import {FITNESS} from "./fitness-layout.ts";
import {ARCADE} from "./arcade-layout.ts";
import {SCREENING} from "./screening-layout.ts";
import {MUSIC} from "./music-layout.ts";
import {GREENHOUSE} from "./greenhouse-layout.ts";
import {CHESS} from "./chess-layout.ts";
import * as THREE from "three";
import { sharedSwitch } from "../../party-state";
import { isMobileScreen } from "../../video-render";
import { rng } from "../auditorium/tex";
import { CORE,UPPER } from "./layout";
import { CONSERVATORY } from "./conservatory-layout.ts";
import { WELLNESS } from "./wellness-layout.ts";
import { ATELIER } from "./atelier-layout.ts";
import {LIBRARY} from "./library-layout.ts";
import { wetSurfaceController } from "./wet-surfaces";
import { easeWetness } from "./wet-model.ts";
import {setGlassRain} from "./glass-rain";
import {setPuddleWetness} from "./puddle-shading";
import { easeRain,rainBudget,rainSheltered,rainyDayStrength,type RainShelter } from "./rain-model.ts";
import {gardenWind,setGardenWeather,runoffSources,runoffPose} from "./outdoor-model.ts";
import type { createDaylight } from "./daylight";

type Day=ReturnType<ReturnType<typeof createDaylight>>;
type Drop={x:number;y:number;z:number;speed:number};
const SHELTERS:RainShelter[]=[
  {...CHEF,roof:CHEF.height+.14},
  {...ART,roof:ART.height+.14},{...WORKSHOP,roof:WORKSHOP.height+.16},
  {...RECEPTION,roof:RECEPTION.height+.16},
  {...SPA,roof:SPA.height+.12},
  ...CAMPUS_CANOPY_SHELTERS,
  {...CORE,roof:UPPER+4.85},
  {...CONSERVATORY,roof:CONSERVATORY.ridge},
  {...WELLNESS,roof:WELLNESS.height},
  {...ATELIER,roof:ATELIER.height+.12},
  {...LIBRARY,roof:LIBRARY.height+.12},
  {...GREENHOUSE,roof:GREENHOUSE.ridge+.075},
  {...CHESS,roof:CHESS.height+.12},
  {...MUSIC,roof:MUSIC.height+.12},
  {...SCREENING,roof:SCREENING.height+.12},
  {...FITNESS,roof:FITNESS.height+.14},
  {...ARCADE,roof:ARCADE.height+.14},
];

// Default dry: no instance buffers, materials or per-drop work exist until
// players enable rain in Home. The particles follow the visible estate
// only, are kept out of enclosed volumes, and use live graphics budgets.
export function createEstateWeather(root:THREE.Scene){
  let raining=false,amount=0,wetness=0,mesh:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>|undefined;
  let adjusted:(Day&{rain:number})|undefined;
  let runoff:THREE.InstancedMesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>|undefined;
  const mobile=isMobileScreen(navigator),capacity=rainBudget(mobile,"ultra"),random=rng(7291),drops:Drop[]=[];
  const dummy=new THREE.Object3D(),direction=new THREE.Vector3(1,-12,.4).normalize(),up=new THREE.Vector3(0,1,0);
  const tilt=new THREE.Quaternion().setFromUnitVectors(up,direction);
  const sources=runoffSources(CORE.x1,CORE.x2,UPPER+4.64,CORE.z1,mobile);
  const overcast=new THREE.Color(0x8e9ba8),cloudSun=new THREE.Color(0xdce3ec);
  let last=-Infinity;
  const updateWet=wetSurfaceController(root);
  sharedSwitch("tap:weather-rain",()=>raining,on=>{raining=on;});
  function respawn(p:Drop,c:THREE.Vector3,initial=false){
    p.x=c.x+(random()-.5)*34;
    p.z=c.z+(random()-.5)*34;
    p.y=initial?random()*14:12+random()*3;
    p.speed=10+random()*5;
  }
  function create(camera:THREE.Camera){
    const material=new THREE.MeshBasicMaterial({color:0xd0e2f0,transparent:true,opacity:0,depthWrite:false});
    mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.005,.010,.43,3,1,true),material,capacity);
    mesh.name="Estate rain streaks";
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled=false;
    mesh.renderOrder=2;
    mesh.count=0;
    root.add(mesh);
    for(let i=0;i<capacity;i++){
      const drop={x:0,y:0,z:0,speed:0};respawn(drop,camera.position,true);drops.push(drop);
    }
  }
  function drawRunoff(p:THREE.Vector3,epoch:number){
    const near=p.y>-.4&&p.z<CORE.z1+8&&p.z>CORE.z1-20&&p.x>CORE.x1-6&&p.x<CORE.x2+6;
    if(!near){if(runoff)runoff.visible=false;return;}
    if(!runoff){
      runoff=new THREE.InstancedMesh(new THREE.CylinderGeometry(.006,.010,.20,4,1,true),
        new THREE.MeshBasicMaterial({color:0xdce9ef,transparent:true,opacity:.55,depthWrite:false}),sources.length);
      runoff.name="Veranda roof runoff";runoff.frustumCulled=false;
      runoff.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(runoff);
    }
    runoff.visible=true;runoff.material.opacity=amount*.60;
    let count=0;
    for(const source of sources){
      if(Math.abs(source.x-p.x)>12)continue;
      const q=runoffPose(source,epoch,amount);
      dummy.position.set(q.x,q.y,q.z);dummy.quaternion.identity();dummy.scale.set(1,q.scale,1);dummy.updateMatrix();
      runoff.setMatrixAt(count++,dummy.matrix);
    }
    runoff.count=count;runoff.instanceMatrix.needsUpdate=true;
  }
  return {
    step(dt:number){amount=easeRain(amount,raining,dt);wetness=easeWetness(wetness,raining,dt);setGardenWeather(amount,wetness);},
    daylight(day:Day):Day&{rain?:number}{
      if(amount===0)return day;
      adjusted??={...day,sky:day.sky.clone(),sun:day.sun.clone(),rain:0};
      adjusted.rain=amount;
      adjusted.sky.copy(day.sky).lerp(overcast,amount*.62*Math.min(1,day.strength*1.3));
      adjusted.sun.copy(day.sun).lerp(cloudSun,amount*.42);
      adjusted.strength=rainyDayStrength(day.strength,amount);
      adjusted.angle=day.angle;adjusted.celestial=day.celestial;
      return adjusted;
    },
    draw(camera:THREE.Camera,quality:string,visible:boolean,now:number){
      if(visible)updateWet(wetness);
      const detailedRain=visible&&!mobile&&(quality==="high"||quality==="ultra")?wetness:0;
      setPuddleWetness(detailedRain);
      setGlassRain(detailedRain);
      if(!visible||amount<.003){if(mesh){mesh.visible=false;mesh.count=0;}if(runoff){runoff.visible=false;runoff.count=0;}last=-Infinity;return;}
      if(!mesh)create(camera);
      const rain=mesh!;rain.visible=true;
      rain.material.opacity=amount*.55;
      if(now-last<32)return;
      const dt=Number.isFinite(last)?Math.min(.12,Math.max(0,(now-last)/1000)):1/30;last=now;
      const budget=rainBudget(mobile,quality),p=camera.position,epoch=Date.now()/1000,wind=gardenWind(epoch,amount);
      tilt.setFromUnitVectors(up,direction.set(wind.x,-12,wind.z).normalize());
      let count=0;
      for(let i=0;i<budget;i++){
        const drop=drops[i];
        drop.x+=wind.x*dt;drop.y-=drop.speed*dt;drop.z+=wind.z*dt;
        if(drop.y<.02||Math.abs(drop.x-p.x)>17||Math.abs(drop.z-p.z)>17)respawn(drop,p);
        if(rainSheltered(drop.x,drop.y,drop.z,SHELTERS))continue;
        dummy.position.set(drop.x,drop.y,drop.z);
        dummy.quaternion.copy(tilt);
        dummy.scale.set(1,drop.speed/12,1);dummy.updateMatrix();
        rain.setMatrixAt(count++,dummy.matrix);
      }
      rain.count=count;rain.instanceMatrix.needsUpdate=true;drawRunoff(p,epoch);
    },
  };
}
