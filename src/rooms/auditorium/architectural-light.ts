import * as THREE from "three";
import {bakeFixture} from "../mansion/light-fixtures";
import {hallAccents} from "./architectural-light-layout.ts";
import type {Kit} from "./kit";

// Real, shielded practicals are coupled to equivalent directional bake
// fixtures. Runtime uses the existing directional volume (including phones),
// never adds live spotlights, and the aperture shares the auditorium breaker.
export function buildArchitecturalLight({parent,box,mats:m}:Kit){
 for(const {kind,position:p,target:t,range,intensity,angle,penumbra} of hallAccents()){
  if(kind==="wall"){
   box(.30,.15,.42,p.x,p.y+.095,p.z,m.dark);
   box(.22,.021,.27,p.x,p.y+.013,p.z,m.brass);
   box(.17,.012,.22,p.x,p.y,p.z,m.lamp);
  }else if(kind==="side"){
   box(.25,.16,.11,p.x,p.y+.045,p.z,m.dark);
   box(.18,.043,.074,p.x,p.y-.018,p.z,m.brass);
   box(.15,.022,.055,p.x,p.y-.04,p.z,m.lamp);
  }else if(kind==="foyer"){
   box(.027,.068,.36,p.x-.012,p.y,p.z,m.dark);
   box(.018,.026,.30,p.x+.009,p.y,p.z,m.lamp);
  }else{
   box(.34,.09,.34,p.x,p.y+.045,p.z,m.dark);
   box(.24,.024,.24,p.x,p.y-.002,p.z,m.brass);
   box(.18,.013,.18,p.x,p.y-.021,p.z,m.lamp);
  }
  const light=bakeFixture(new THREE.SpotLight(0xffd9ad,intensity,range,angle,penumbra,2),"fixed");
  light.name="Auditorium architectural "+kind;
  light.position.set(p.x,p.y-.025,p.z);
  light.target.position.set(t.x,t.y,t.z);
  parent.add(light,light.target);
 }
}
