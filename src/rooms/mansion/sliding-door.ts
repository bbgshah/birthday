import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import { createMotion } from "../motion";
import { manualDoorTarget } from "../door-hold.ts";
import { sharedSwitch } from "../../party-state";
import * as THREE from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { EYE, type Point } from "./layout";
import type { Interact, Kit } from "./kit";

export function slidingGlassDoor(root: THREE.Group, { batch, box, block, materials }: Kit,
  interact: Interact, x: number, z: number, width: number, label: string) {
  const height = 2.8, half = width / 2;
  const track = materials.iron, glass = rainExposedGlass(materials.visionGlass);
  const leaves = [-1, 1].map(side => {
    const group = new THREE.Group(), leaf = new Batch();
    group.position.set(x + side * half / 2, 0, z + .061);
    leaf.add(rainGlassPane(half-.012,height-.064,x+z+side*3.7), glass, [0, height / 2, 0]);
    for (const y of [.029, height - .029]) leaf.add(rboxG(half, .051, .05, .009), materials.hardware, [0, y, 0]);
    for (const edge of [-1,1]) leaf.add(rboxG(.018,height-.096,.026,.004),track,[edge*(half/2-.01),height/2,0]);
    for (const face of [-1,1]) for(const y of [.91,1.24]) {
      const px=-side*(half/2-.13);
      leaf.rod([px,y,0],[px,y,face*.065],.015,materials.hardware,10);
    }
    for (const face of [-1, 1]) leaf.rod([-side * (half / 2 - .13), .91, face * .065],
      [-side * (half / 2 - .13), 1.24, face * .065], .02, materials.hardware);
    leaf.flush(group, label);
    root.add(group);
    return { group, side };
  });
  for (const y of [.015, height + .035]) box(width * 2 - .18, .044, .12, [x, y, z+.061], track, .015);
  for (const side of [-1, 1]) batch.rod([x + side * half, .02, z], [x + side * half, height, z], .014, track);

  const move = createMotion(0, .87, 1.02);
  let target = false, progress = 0;
  block(x, z, width, .24, 0, height, () => progress > .97);
  interact([width, height, .45], { x, y: 1.32, z }, label, 2.85,
    p => Math.abs(p.y - EYE) < .55 && Math.abs(p.z - z) < 2.65, () => { target = !target; });
  sharedSwitch(`door:${label}:${x}:${z}`,()=>target,value=>{target=value;});
  const crossing=(p:Point)=>Math.abs(p.x-x)<half&&Math.abs(p.z-z)<.6&&Math.abs(p.y-EYE)<.55;
  return (p:Point,dt:number)=>{
    const remote=progress>.97&&Boolean((window as any).partyNearEstateDoor?.(crossing));
    const goal=manualDoorTarget(target,crossing(p),remote,progress>.97);
    const next = move(goal, dt);
    if (next === progress) return;
    progress = next;
    for (const { group, side } of leaves) group.position.x = x + side * (half * .5 + (half-.1)*progress);
  };
}
