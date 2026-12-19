import { rails } from "./studio/objects";
import { BackSide } from "three";
import { AUDITORIUM as A, BACKDROP, CENTER, SCREEN } from "./layout";
import { COVE, HALL, SPEAKER_SCALE } from "./hall-speakers";
import type { Kit } from "./kit";
import { Batch, boxG, pm } from "./prop";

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
  const m = pm();
  for (const [i,p] of HALL.entries()) {
    if(rails[i].travel){
      const length=2*rails[i].travel+.54;
      const ceiling=p.surface==="ceiling";
      const frame=b.frame(p.x-A.x,p.y,p.z-A.z,p.yaw,ceiling?Math.PI/2:0);
      frame.add(boxG(length,.49,.018),m.black,[0,0,.011]);
      for(let j=-6;j<=6;j++)frame.add(boxG(length-.035,.012,.023),m.steel,[0,j*.036,.029]);
      continue;
    }
    const sub = p.surface === "baffle";
    const w = (sub ? .81 : .37) * SPEAKER_SCALE, h = (sub ? .64 : .45) * SPEAKER_SCALE;
    const frame = b.frame(p.x - A.x, p.y, p.z - A.z, p.yaw, 0);
    // Dark pocket, low-profile bezel and perforation slots share the static hall batch.
    // Only trim thickness sits proud of the architectural face.
    if (sub) frame.add(boxG(w + .22, h + .22, .24), m.walnut, [0, 0, -.12]);
    if (p.surface === "screen") frame.add(boxG(w + .12, h + .12, .11), m.walnut, [0, 0, -.055]);
    frame.add(boxG(w + .04, h + .04, .014), m.steel, [0, 0, .009]);
    frame.add(boxG(w, h, .012), m.black, [0, 0, .014]);
    for (let k = -5; k <= 5; k++) {
      frame.add(boxG(w - .045, .009, .003), m.steel, [0, k * (h - .07) / 10, .021]);
    }
  }
}
