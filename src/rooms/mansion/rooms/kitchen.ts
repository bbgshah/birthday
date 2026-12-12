import type { Kit } from "../kit";

export function buildKitchen({ box, block, materials: m }: Kit) {
  for (const z of [-8.55, -7.4, -6.25, -5.1, -3.95]) {
    box(.66, .86, 1.12, [4.57, .45, z], m.walnut, .035);
    box(.76, .064, 1.16, [4.57, .908, z], m.stone, .02);
    box(.045, .025, .32, [4.94, .71, z], m.brass, .01);
  }
  block(4.57, -6.25, .76, 5.78, 0, 1.05);
  box(1.24, .84, 2.12, [7.5, .42, -7.48], m.walnut, .07);
  box(1.45, .095, 2.33, [7.5, .89, -7.48], m.stone, .047);
  box(.51, .024, .6, [7.5, .943, -7.84], m.iron, .012);
  for (const z of [-7.97, -7.71]) for (const x of [7.37, 7.63]) {
    box(.18, .025, .18, [x, .96, z], m.brass, .034);
  }
  block(7.5, -7.48, 1.45, 2.33, 0, 1);
  box(.78, 1.94, .97, [5, .97, -9.28], m.iron, .05);
  block(5, -9.28, .78, .97, 0, 2);
}
