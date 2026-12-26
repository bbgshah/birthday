import { rails } from "./studio/objects";
import { BackSide } from "three";
import { AUDITORIUM as A, BACKDROP, CENTER, SCREEN } from "./layout";
import { COVE, HALL, SPEAKER_SCALE } from "./hall-speakers";
import type { Kit } from "./kit";
import { Batch, boxG, cylG, pm } from "./prop";
import {hallGrilles,grillePlane} from "./hall-grille.ts";
import {isMobileScreen} from "../../video-render";

export function buildSpeakerCove({ box, band, mats: m }: Kit) {
  const length = A.x2 - A.x1, height = COVE.top - COVE.bottom;
  const y = COVE.bottom + height / 2;
  for (const side of [-1, 1]) {
    const z = A.z + side * (9.5 - COVE.depth / 2);
    box(length, height, COVE.depth, A.x, y, z, m.wood);
    box(length, .028, .018, A.x, COVE.bottom + .045, z - side * COVE.depth / 2, m.brass);
  }
  box(COVE.depth, height, 19 - COVE.depth * 2, A.x2 - COVE.depth / 2, y, A.z, m.wood);
  box(.018, .028, 19 - COVE.depth * 2, A.x2 - COVE.depth, COVE.bottom + .045, A.z, m.brass);
  // Follow the curved backdrop on the screen end, keeping the band behind the picture.
  const start = -Math.PI / 2 - BACKDROP.half, sweep = BACKDROP.half * 2;
  band(CENTER, SCREEN.radius + .32, height, y, start, sweep, m.backdrop);
  const insideBrass = m.brass.clone();
  insideBrass.side = BackSide;
  band(CENTER, SCREEN.radius + .30, .028, COVE.bottom + .045, start, sweep, insideBrass);
  const width = A.z2 - A.z1;
  for (const side of [-1, 1]) {
    const margin = width / 2 - (SCREEN.radius + .32) * Math.sin(BACKDROP.half);
    box(COVE.depth, height, margin, A.x1 + COVE.depth / 2, y, A.z + side * (width - margin) / 2, m.wood);
  }
}

export function buildSpeakers(b: Batch) {
  const m = pm(),detail=hallGrilles(isMobileScreen(navigator));
  for (const [i,p] of HALL.entries()) {
    if(rails[i].travel){
      const length=2*rails[i].travel+.54;
      const ceiling=p.surface==="ceiling";
      const frame=b.frame(p.x-A.x,p.y,p.z-A.z,p.yaw,ceiling?Math.PI/2:0);
      frame.add(boxG(length,.49,.018),detail.absorber,[0,0,.009]);
      // A real perimeter lip and angled lamellae leave dark recesses
      // between rows rather than painting bright bars over the wall.
      for(const d of [-1,1]){
        frame.add(boxG(length,.017,.022),detail.frame,[0,d*.236,.025]);
        frame.add(boxG(.018,.455,.022),detail.frame,[d*(length/2-.009),0,.025]);
      }
      for(let j=-6;j<=6;j++)frame.add(boxG(length-.039,.010,.023),detail.louvre,[0,j*.0355,.028],[.32,0,0]);
      const modules=Math.ceil(length/1.45);
      for(let n=1;n<modules;n++)frame.add(boxG(.012,.448,.010),detail.frame,[-length/2+n*length/modules,0,.038]);
      continue;
    }
    const sub = p.surface === "baffle";
    const w = (sub ? .81 : .37) * SPEAKER_SCALE, h = (sub ? .64 : .45) * SPEAKER_SCALE;
    const frame = b.frame(p.x - A.x, p.y, p.z - A.z, p.yaw, 0);
    // Dark pocket, low-profile bezel and perforation slots share the static hall batch.
    // Only trim thickness sits proud of the architectural face.
    if (sub) frame.add(boxG(w + .22, h + .22, .24), m.walnut, [0, 0, -.12]);
    // Local acoustic backing at the screen-zone speaker only. The screen
    // itself remains frameless and its media surface is untouched.
    if (p.surface === "screen") frame.add(boxG(w + .12, h + .12, .11), detail.absorber, [0, 0, -.055]);
    frame.add(boxG(w + .04, h + .04, .014), detail.absorber, [0, 0, .009]);
    const grille=grillePlane(w,h);frame.add(grille,detail.mesh,[0,0,.019]);grille.dispose();
    for(const d of [-1,1]){
      frame.add(boxG(w+.04,.02,.014),detail.frame,[0,d*(h/2+.01),.024]);
      frame.add(boxG(.02,h,.014),detail.frame,[d*(w/2+.01),0,.024]);
      for(const e of [-1,1])frame.add(cylG(.006,.006,.003,8),m.black,[d*(w/2+.01),e*(h/2+.01),.032],[Math.PI/2,0,0]);
    }
  }
}
