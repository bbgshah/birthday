import * as THREE from "three";
import {bakeFixture,bakeLineEmitter} from "../../mansion/light-fixtures";
import {housePower} from "../../mansion/power";
import {Batch,boxG,cylG} from "../prop";
import {studioLightPlan,studioBouncePlan,fixtureAim,type StudioCircuit} from "./light-layout.ts";

// Shielded luminaires are visible static geometry, merged by material.
// Only the existing baked directional volumes illuminate the room at runtime.
export function buildStudioLighting(group:THREE.Group,width:number,depth:number){
  const batch=new Batch();
  const housing=new THREE.MeshStandardMaterial({color:0x1b1d21,roughness:.72,metalness:.25});
  const bezel=new THREE.MeshStandardMaterial({color:0x716861,roughness:.42,metalness:.60});
  const lenses:Record<StudioCircuit,THREE.MeshBasicMaterial>={
    studioCeiling:new THREE.MeshBasicMaterial({color:0xffebd2}),
    studioStrip:new THREE.MeshBasicMaterial({color:0xffddb7}),
  };
  for(const f of studioLightPlan(width,depth)){
    const {position:p,target:t,kind,circuit,length}=f;
    const {yaw,pitch}=fixtureAim(f);
    const local=batch.frame(p.x,p.y,p.z,yaw,pitch);
    const lens=lenses[circuit];
    if(kind==="downlight"){
      // A real dark recessed annulus and a narrow bronze trim around a
      // smaller opal diffuser, rather than a flat glowing disc.
      local.add(cylG(.146,.146,.028,20),housing,[0,.040,0]);
      local.add(cylG(.126,.126,.018,20),bezel,[0,.020,0]);
      local.add(cylG(.103,.103,.012,20),housing,[0,.010,0]);
      local.add(cylG(.086,.086,.008,20),lens,[0,0,0]);
    }else{
      local.add(boxG(length+.025,.045,.152),housing,[0,.050,0]);
      local.add(boxG(length,.016,.132),bezel,[0,.026,0]);
      local.add(boxG(length-.025,.016,.095),housing,[0,.012,0]);
      local.add(boxG(length-.055,.010,.060),lens,[0,0,0]);
      for(const end of [-1,1])local.add(boxG(.017,.031,.144),housing,[end*(length/2+.006),.035,0]);
    }
    const tint=circuit==="studioCeiling"?0xffe6c4:0xffd9a8;
    const light=bakeFixture(new THREE.SpotLight(tint,f.intensity,f.range,f.angle,f.penumbra,2),circuit);
    // Position just outside the opal aperture, not inside the housing.
    const axis=new THREE.Vector3(t.x-p.x,t.y-p.y,t.z-p.z).normalize();
    light.position.set(p.x,p.y,p.z).addScaledVector(axis,.018);
    light.target.position.set(t.x,t.y,t.z);
    light.name="Studio baked "+kind;
    if(kind!=="downlight"){
      const line=new THREE.Vector3(1,0,0).applyEuler(new THREE.Euler(pitch,yaw,0,"YXZ"));
      bakeLineEmitter(light,length-.055,line.toArray());
    }
    group.add(light,light.target);
  }
  // The directional probe format has no second surface bounce for these
  // independent circuits. Add a restrained baked-only secondary component
  // for the two banks of ceiling pools, keeping the dark corners readable.
  for(const f of studioBouncePlan(width)){
    const bounce=bakeFixture(new THREE.PointLight(0xffe6c4,f.intensity,f.range),f.circuit);
    bounce.name="Studio ceiling diffuse bounce";
    bounce.position.set(f.position.x,f.position.y,f.position.z);group.add(bounce);
  }
  batch.flush(group,"Studio shielded luminaires");
  const ceilingOn=new THREE.Color(0xffebd2),ceilingOff=new THREE.Color(0x45403b),stripOn=new THREE.Color(0xffddb7),stripOff=new THREE.Color(0x45392e);
  const sync=()=>{
    lenses.studioCeiling.color.copy(ceilingOff).lerp(ceilingOn,housePower.brightness("studioCeiling"));
    lenses.studioStrip.color.copy(stripOff).lerp(stripOn,housePower.brightness("studioStrip"));
  };
  sync();housePower.listenLighting(sync);
}
