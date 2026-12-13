import { PointLight } from "three";
import { bakeFixture } from "../baked-lighting";
import type { Group } from "three";
import type { Kit } from "../kit";

// The two rear rooms share an envelope and face the salon. A full cross passage
// behind them keeps the veranda accessible around the central lift.
export function buildRearWings(root: Group, { box, block, materials: m }: Kit) {
  const back = -7.85, front = -3, depth = front - back, z = (back + front) / 2;
  for (const x of [13.5, 22.5]) {
    const width = 4.55;
    for (const side of [-1, 1]) {
      const edge = x + side * width / 2;
      box(.15, 3.32, depth, [edge, 1.66, z], m.plaster);
      block(edge, z, .15, depth, 0, 3.32);
      const jamb = x + side * (width + 1.35) / 4;
      box((width - 1.35) / 2, 3.32, .14, [jamb, 1.66, front], m.plaster);
      block(jamb, front, (width - 1.35) / 2, .14, 0, 3.32);
      box(.08, 2.56, .20, [x + side * .675, 1.28, front], m.steel, .024);
    }
    box(width, 3.32, .15, [x, 1.66, back], m.plaster);
    block(x, back, width, .15, 0, 3.32);
    box(width, .16, depth, [x, 3.32, z], m.plaster);
    box(1.35, .79, .19, [x, 2.925, front], m.limestone);
    box(2.8, .032, .043, [x, 3.22, z], m.glow);
    const light = bakeFixture(new PointLight(0xffe0bb, 24, 7), "fixed");
    light.position.set(x, 3.03, z);
    root.add(light);
  }

  // Prep kitchen: long stone worktop, steel sink and induction on the back wall.
  const kitchen = 13.5;
  box(3.95, .84, .70, [kitchen, .43, back + .52], m.walnut, .027);
  box(4, .07, .76, [kitchen, .89, back + .52], m.stone, .02);
  box(.60, .035, .43, [kitchen - .86, .936, back + .52], m.steel, .03);
  box(.7, .019, .47, [kitchen + .93, .94, back + .52], m.iron, .032);
  for (let i = -2; i <= 2; i++) box(.33, .032, .049, [kitchen + i * .73, .70, back + .895], m.steel);
  block(kitchen, back + .52, 4, .76, 0, .93);
  box(1.75, .83, .76, [kitchen, .43, z], m.walnut, .036);
  box(1.84, .08, .84, [kitchen, .89, z], m.stone, .032);
  block(kitchen, z, 1.84, .84, 0, .93);

  // Wellness room: cedar slats, two bench levels, a stone heater, and wash basin.
  const wellness = 22.5;
  for (let i = 0; i < 32; i++) box(.104, 2.57, .04, [wellness - 2.04 + i * .13, 1.39, back + .105], m.walnut);
  for (const [y, offset] of [[.77, .45], [.39, 1.07]]) {
    for (let i = 0; i < 6; i++) box(3.04, .055, .082, [wellness - .35, y, back + offset - .26 + i * .103], m.walnut, .012);
    block(wellness - .35, back + offset, 3.04, .64, 0, y);
  }
  box(.56, .61, .54, [wellness + 1.66, .33, back + 1.14], m.steel, .044);
  box(.59, .085, .57, [wellness + 1.66, .66, back + 1.14], m.stone, .03);
  block(wellness + 1.66, back + 1.14, .59, .57, 0, .72);
  box(.54, .64, .88, [wellness + 1.87, .41, front - .70], m.walnut, .031);
  box(.57, .12, .9, [wellness + 1.87, .79, front - .70], m.trim, .05);
  block(wellness + 1.87, front - .70, .57, .9, 0, .85);

  // A screened shower beside the sauna gives the wellness wing its own washroom.
  const showerX = wellness - 1.47, showerZ = front - .73;
  box(1.03, .075, 1.14, [showerX, .038, showerZ], m.stone, .03);
  box(.04, 2.02, 1.13, [showerX + .51, 1.06, showerZ], m.glass);
  box(.042, 2.1, .042, [showerX + .51, 1.08, showerZ - .54], m.steel, .012);
  box(.04, .06, 1.14, [showerX + .51, 2.08, showerZ], m.steel, .016);
  box(.025, 1.16, .025, [showerX - .45, 1.47, showerZ - .3], m.steel, .009);
  box(.24, .048, .24, [showerX - .34, 2.05, showerZ - .3], m.steel, .019);
  block(showerX + .51, showerZ, .07, 1.13, 0, 2.1);
}
