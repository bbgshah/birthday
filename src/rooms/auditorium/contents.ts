import * as THREE from "three";

import { PIANO } from "./layout";
import { buildPiano } from "./piano";
import { Batch, OX, OZ, boxG, pm } from "./prop";
import { buildSpeakers } from "./speakers";
import {isMobileScreen} from "../../video-render";
import {stairMarkerLayout} from "./hall-detail-model.ts";

// Auditorium hall dressing, positioned relative to the centre of the floor (y up). Static props are batched per material
// by `Batch`.
export function populateAuditorium(contents: THREE.Group): void {
  const m = pm();
  const b = new Batch(undefined, new THREE.Matrix4().makeTranslation(contents.position.x, 0, contents.position.z));

  buildSpeakers(b);
  buildPiano(b.frame(PIANO.x - OX, 0, PIANO.z - OZ));

  // Small shielded amber lenses beneath the riser lip, not a luminous
  // bar across the full stair. They share the existing hall power state.
  const compact=isMobileScreen(navigator),lens=new THREE.CapsuleGeometry(.014,.252,compact?3:4,compact?6:10);
  function marker(x:number,y:number,z:number,front:number){
    b.add(boxG(.030,.055,.326),m.black,[x-OX,y,z-OZ]);
    b.add(boxG(.006,.033,.298),m.brass,[x+front*.017-OX,y,z-OZ]);
    b.add(lens,m.step,[x+front*.022-OX,y,z-OZ],[Math.PI/2,0,0],[.62,1,.78]);
  }
  for(const {x,y,z,front} of stairMarkerLayout())marker(x,y,z,front);
  lens.dispose();

  b.flush(contents.parent!, "hall props");
}
