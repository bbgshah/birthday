import { BoxGeometry, MeshBasicMaterial, MeshStandardMaterial, PointLight, type Group } from "three";
import type { Batch } from "../auditorium/prop";
import { bakeFixture } from "./light-fixtures";
import {gasketFrame} from "./architectural-detail.ts";
import { housePower } from "./power";

const plaster = new MeshStandardMaterial({ color: 0xeae4d7, roughness: .86 });
const reveal = new MeshStandardMaterial({ color: 0x49413a, roughness: .73 });
const champagne = new MeshStandardMaterial({ color: 0xa39177, metalness: .38, roughness: .50 });
const unit = new BoxGeometry(1, 1, 1);

type Tray = {
  x: number; z: number; y: number; width: number; depth: number;
};

export function trayCeiling(root: Group, batch: Batch, { x, z, y, width, depth }: Tray) {
  const diffuser = new MeshBasicMaterial();
  const returnLight = new MeshBasicMaterial();
  const drop = .36;
  const yBottom = y - drop;
  const trim = Math.min(.32, Math.min(width, depth) * .085);
  const inner = trim + .11;
  const sync = () => {
    if (housePower.on("foyerCove")) {
      diffuser.color.setRGB(.89, .77, .62);
      returnLight.color.setRGB(.53, .36, .23);
    } else {
      diffuser.color.setHex(0x48423b);
      returnLight.color.setHex(0x4c4034);
    }
  };
  housePower.listen(sync);
  sync();
  batch.add(unit, plaster, [x, y - .065, z], [0, 0, 0], [width - trim, .13, depth - trim]);
  // Continuous mitred rings preserve the original channels and optical
  // opening without overlapping coplanar corner rectangles.
  const openingWidth=width-trim-2*inner,openingDepth=depth-trim-2*inner;
  for(const [material,band,thickness,py] of [
    [champagne,.069,.023,yBottom+.015],[diffuser,.029,.014,yBottom+.001],
  ] as const){
    const ring=gasketFrame(openingWidth+band,openingDepth+band,thickness,band);
    batch.add(ring,material,[x,py,z],[-Math.PI/2,0,0]);ring.dispose();
  }
  // The lower fascia overhangs the narrow upper step. Warm light leaks through the reveal above it.
  for (const alongX of [true, false]) for (const side of [-1, 1]) {
    const span = alongX ? width : depth;
    const across = alongX ? depth : width;
    const edge = side * (across / 2 - trim / 2);
    const bar = (material: MeshStandardMaterial | MeshBasicMaterial, length: number, height: number, thickness: number, inset: number, py: number) => {
      const offset = edge - side * inset;
      batch.add(unit, material, [x + (alongX ? 0 : offset), py, z + (alongX ? offset : 0)], [0, 0, 0],
        alongX ? [length, height, thickness] : [thickness, height, length]);
    };
    bar(reveal, span - (alongX ? 0 : 2 * trim), drop*.47, trim*.62, .018, y - drop*.26);
    bar(returnLight, span - trim*.7, .022, .037, -.10, y - drop*.48);
    bar(plaster, span - (alongX ? 0 : 2 * trim), drop*.48, trim, 0, yBottom + drop*.24);
    const count = Math.max(1, Math.ceil((span - 2 * trim) / 2.3));
    for (let i = 0; i < count; i++) {
      const length = span - 2 * trim;
      const p = (i + .5) / count * length - length / 2;
      const light = bakeFixture(new PointLight(0xffe1bd, 3.25 * length / count, 9.5), "foyerCove");
      const offset = edge - side * .13;
      light.position.set(x + (alongX ? p : offset), yBottom - .14, z + (alongX ? offset : p));
      root.add(light);
    }
  }
}
