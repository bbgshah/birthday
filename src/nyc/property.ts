import * as THREE from "three";
import type { CityMaterials } from "./materials.ts";
import { CITY_SITE, MANSION_LOT } from "./site.ts";
import { Batch } from "../rooms/auditorium/prop";
import { buildKit, finishes } from "../rooms/mansion/kit";
import { mansionShell } from "../rooms/mansion/architecture";
import { slidingGlassDoor } from "../rooms/mansion/sliding-door";
import { FRONT } from "../rooms/mansion/layout";

function propertyFrame(){
  const group=new THREE.Group();group.name="Fictional glass mansion parcel, Charles Street";
  group.position.set(CITY_SITE.x,CITY_SITE.y,CITY_SITE.z);group.rotation.y=CITY_SITE.theta;
  return group;
}
export function createPropertyGround(m:CityMaterials){
  const g=propertyFrame();
  // A shallow fictional foundation under the parcel perimeter bridges the
  // decimetre-quantized clipping seam without changing the actual street line.
  const foundation=new THREE.Mesh(new THREE.BoxGeometry(46,.2,54),m.driveway);
  foundation.position.set(0,-.16,2.5);foundation.name="Custom parcel continuous foundation";g.add(foundation);
  const land=new THREE.Mesh(new THREE.BoxGeometry(MANSION_LOT.x2-MANSION_LOT.x1+.22,1.5,MANSION_LOT.z2-MANSION_LOT.z1+.22),m.driveway);
  land.position.set(0,-.75,2);land.name="Custom urban parcel paving";g.add(land);
  const approach=new THREE.Mesh(new THREE.BoxGeometry(4.6,1.5,5.4),m.walkway);
  approach.position.set(0,-.75,25.55);g.add(approach);
  for(const x of [-2.68,2.68]){
    const pier=new THREE.Mesh(new THREE.BoxGeometry(.5,1.8,.5),m.curb);
    pier.position.set(x,.9,22.6);g.add(pier);
    const cap=new THREE.Mesh(new THREE.BoxGeometry(.64,.1,.64),m.railing);cap.position.set(x,1.84,22.6);g.add(cap)
  }
  return g;
}
// The original core shell is rendered at exactly the same transform in street
// view. The actual estate interior remains in its own existing renderer.
export function createMansionPreview(){
  const group=propertyFrame(),shell=new THREE.Group();
  shell.position.set(-18,0,-5);group.add(shell);
  const materials=finishes(),batch=new Batch(),kit=buildKit(batch,materials,[]);
  mansionShell(kit);
  batch.flush(shell,"Original glass mansion shell",20);
  slidingGlassDoor(shell,kit,()=>{},FRONT.x,FRONT.z,FRONT.width,"Grand entrance");
  return group;
}
