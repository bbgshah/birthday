import * as THREE from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { EYE, type Point } from "./layout";
import type { Interact, Kit } from "./kit";

export function slidingGlassDoor(root: THREE.Group, { batch, box, block, materials }: Kit,
  interact: Interact, x: number, z: number, width: number, label: string) {
  const height = 2.8, half = width / 2;
  const steel = materials.steel, glass = materials.glass;
  const leaves = [-1, 1].map(side => {
    const group = new THREE.Group(), leaf = new Batch();
    group.position.set(x + side * half / 2, 0, z + side * .05);
    leaf.add(new THREE.PlaneGeometry(half - .066, height - .11), glass, [0, height / 2, 0]);
    for (const dx of [-half / 2 + .024, half / 2 - .024]) {
      leaf.add(rboxG(.049, height - .025, .064, .011), steel, [dx, height / 2, 0]);
    }
    for (const y of [.04, height - .04]) leaf.add(rboxG(half, .072, .07, .012), steel, [0, y, 0]);
    for (const face of [-1, 1]) leaf.rod([-side * (half / 2 - .13), .91, face * .065],
      [-side * (half / 2 - .13), 1.24, face * .065], .02, materials.brass);
    leaf.flush(group, label);
    root.add(group);
    return { group, side };
  });
  for (const y of [.015, height + .035]) box(width * 2 + .22, .068, .29, [x, y, z], steel, .015);
  for (const side of [-1, 1]) batch.rod([x + side * half, .02, z], [x + side * half, height, z], .028, steel);

  let target = false, progress = 0;
  block(x, z, width, .24, 0, height, () => progress > .97);
  interact([width, height, .45], { x, y: 1.32, z }, label, 2.85,
    p => Math.abs(p.y - EYE) < .55 && Math.abs(p.z - z) < 2.65, () => { target = !target; });
  ((window as any).SyncShared ??= {})[`door:${label}:${x}:${z}`] = {
    get: () => ({ open: target }),
    set: (v: { open: boolean }) => { target = v.open; },
  };
  return (p: Point, dt: number) => {
    const crossing = Math.abs(p.x - x) < half && Math.abs(p.z - z) < .6 && Math.abs(p.y - EYE) < .55;
    const goal = target || (crossing && progress > .97) ? 1 : 0;
    if (progress === goal) return;
    progress = Math.abs(goal - progress) < .002 ? goal : THREE.MathUtils.damp(progress, goal, 9, dt);
    for (const { group, side } of leaves) group.position.x = x + side * half * (.5 + progress);
  };
}
