import { BoxGeometry, MeshBasicMaterial, MeshStandardMaterial, PointLight, type Group } from "three";
import type { Batch } from "../auditorium/prop";
import { bakeFixture, type LightLayer } from "./light-fixtures";
import { housePower, type Circuit } from "./power";

const plaster = new MeshStandardMaterial({ color: 0xeae4d7, roughness: .86 });
const reveal = new MeshStandardMaterial({ color: 0x49413a, roughness: .73 });
const champagne = new MeshStandardMaterial({ color: 0xa39177, metalness: .38, roughness: .50 });
const unit = new BoxGeometry(1, 1, 1);

type Tray = {
  x: number; z: number; y: number; width: number; depth: number; circuit: Circuit;
  layer?: LightLayer; drop?: number; output?: number; range?: number; visualOnly?: boolean;
};

export function trayCeiling(root: Group, batch: Batch, {
  x, z, y, width, depth, circuit, layer = "fixed", drop = .24, output = 5.6, range = 6.5, visualOnly = false,
}: Tray) {
  const diffuser = new MeshBasicMaterial();
  const returnLight = new MeshBasicMaterial();
  const yBottom = y - drop;
  const trim = Math.min(.32, Math.min(width, depth) * .085);
  const inner = trim + .11;
  const lamps: { light: PointLight; output: number }[] = [];
  let strength = 1;
  const sync = () => {
    const on = housePower.on(circuit);
    const gain = on ? strength : 0;
    diffuser.color.setHex(0x48423b).lerp(newWhite, gain);
    returnLight.color.setHex(0x4c4034).lerp(warmWhite, gain);
  };
  const newWhite = diffuser.color.clone().setRGB(2.05, 1.74, 1.31);
  const warmWhite = diffuser.color.clone().setRGB(1.14, .71, .37);
  housePower.listen(sync);
  sync();
  batch.add(unit, plaster, [x, y - .065, z], [0, 0, 0], [width - trim, .13, depth - trim]);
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
    const opening = span - 2 * (trim / 2 + inner);
    bar(champagne, opening + .03, .023, .069, inner, yBottom + .015);
    bar(diffuser, opening + .03, .014, .029, inner, yBottom + .001);
    if (visualOnly) continue;
    const count = Math.max(1, Math.ceil((span - 2 * trim) / 2.3));
    for (let i = 0; i < count; i++) {
      const length = span - 2 * trim;
      const p = (i + .5) / count * length - length / 2;
      const light = bakeFixture(new PointLight(0xffdfb7, output * length / count / 2, range), layer);
      const offset = edge - side * .13;
      light.position.set(x + (alongX ? p : offset), yBottom - .14, z + (alongX ? offset : p));
      light.userData.recessedCove = true;
      root.add(light);
      lamps.push({light,output:light.intensity});
    }
  }
  return (level: number) => {
    strength = level;
    for (const {light,output} of lamps) light.intensity = output * level;
    sync();
  };
}
