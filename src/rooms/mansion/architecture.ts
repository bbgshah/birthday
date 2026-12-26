import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import { sharedSwitch } from "../../party-state";
import { createMotion } from "../motion";
import { manualDoorTarget } from "../door-hold.ts";
import { LIFT } from "./basement";
import {AU} from "../../audio";
import * as THREE from "three";
import { Batch, cylG, rboxG } from "../auditorium/prop";
import { BALCONY, BALCONY_DOOR, CORE, EYE, FRONT, SUITES, UPPER, type Point } from "./layout";
import {floorAtlasUV,floorWearStrips,gasketFrame} from "./architectural-detail.ts";
import type { Interact, Kit } from "./kit";

type Axis = "x" | "z";
type Opening = { center: number; width: number; bottom: number; height: number; glass?: boolean | "frosted" };

function walls(kit: Kit) {
  const { batch, block, materials: m } = kit;
  return (axis: Axis, at: number, from: number, to: number, base: number, height: number, openings: Opening[] = [], exterior = false, glazed: false | "clear" | "frosted" = exterior ? "clear" : false) => {
    const alongX = axis === "x", frame = batch.frame(alongX ? 0 : at, base, alongX ? at : 0, alongX ? 0 : -Math.PI / 2);
    const side = exterior ? m.limestone : m.plaster;
    function panels(start: number, width: number, bottom: number, height: number, material: THREE.Material) {
      const count = Math.ceil(width / 2.35);
      const panelWidth = width / count;
      // One continuous mitred surround, plus narrow internal gasket strips.
      const surround=gasketFrame(width,height,.042,.024);
      frame.add(surround,m.rubber,[start+width/2,bottom+height/2,0]);surround.dispose();
      for (const y of [bottom + .017, bottom + height - .021]) {
        frame.add(new THREE.BoxGeometry(width-.05, .034, .079), m.iron, [start + width / 2, y, 0]);
      }
      for (let i = 0; i < count; i++) {
        const wet=exterior&&material===m.visionGlass;
        const w=panelWidth-.011,h=height-.025;
        frame.add(wet?rainGlassPane(w,h,at+start+i*2.17+base):new THREE.PlaneGeometry(w,h), wet?rainExposedGlass(m.visionGlass):material,
          [start + (i + .5) * panelWidth, bottom + height / 2, 0]);
        if (i) frame.add(new THREE.BoxGeometry(.011, height - .035, .024), m.rubber,
          [start + i * panelWidth, bottom + height / 2, 0]);
      }
    }
    function strip(start: number, end: number, bottom: number, h: number) {
      if (end <= start || h <= 0) return;
      const w = end - start;
      if (!glazed || w < .34 || h < 2.45) {
        const trimTop = bottom + h >= height - 1e-6 ? .004 : 0;
        frame.add(new THREE.BoxGeometry(w, h - trimTop, .24), side, [(start + end) / 2, bottom + (h - trimTop) / 2, 0]);
        return;
      }
      panels(start, w, bottom, h, glazed === "frosted" ? m.privacyGlass : m.visionGlass);
    }
    function collision(start: number, end: number, trim = !glazed) {
      if (end <= start) return;
      const center = (start + end) / 2;
      block(alongX ? center : at, alongX ? at : center, alongX ? end - start : .24,
        alongX ? .24 : end - start, base, base + height);
      if (!trim) return;
      for (const [y, h, depth] of [[.105, .18, .31], [height - .13, .17, .34], [height - .24, .064, .29]]) {
        frame.add(rboxG(end - start, h, depth, .023), m.trim, [center, y, 0]);
      }
    }
    let cursor = from;
    for (const o of [...openings].sort((a, b) => a.center - b.center)) {
      const left = o.center - o.width / 2, right = o.center + o.width / 2;
      strip(cursor, left, 0, height);
      collision(cursor, left);
      strip(left, right, 0, o.bottom);
      strip(left, right, o.bottom + o.height, height - o.bottom - o.height);
      if (o.glass) {
        collision(left, right, false);
        panels(left, o.width, o.bottom, o.height, o.glass === "frosted" ? m.privacyGlass : m.visionGlass);
      } else if (glazed) {
        // Slim gaskets close the joint between fixed glazing and operable panels.
        for (const edge of [left, right]) frame.add(new THREE.BoxGeometry(.024,o.height,.046),
          m.iron,[edge,o.bottom+o.height/2,0]);
        frame.add(new THREE.BoxGeometry(o.width,.04,.064),m.iron,[o.center,o.bottom+o.height-.02,0]);
      } else {
        const jambHeight = o.height - .076;
        for (const x of [left, right]) frame.add(rboxG(.14, jambHeight, .35, .035), m.trim, [x, o.bottom + jambHeight / 2, 0]);
        frame.add(rboxG(o.width + .24, .15, .35, .035), m.trim, [o.center, o.bottom + o.height, 0]);
      }
      cursor = right;
    }
    strip(cursor, to, 0, height);
    collision(cursor, to);
  };
}

export function mansionShell(kit: Kit) {
  const { box, materials: m, column } = kit;
  const wall = walls(kit);
  const tall = (center: number, width: number): Opening => ({ center, width, bottom: .38, height: 6.8, glass: true });
  const windowAt = (center: number): Opening => ({ center, width: 3.15, bottom: .26, height: 3.45, glass: true });
  const aperture = (center: number, width: number): Opening => ({ center, width, bottom: 0, height: 2.8 });
  const floor = (x1: number, x2: number, z1: number, z2: number) => {
    for(const {a,b,worn} of floorWearStrips(x1,x2,CORE.x1)){
      const x=(a+b)/2,z=(z1+z2)/2;
      const slab=floorAtlasUV(new THREE.BoxGeometry(b-a,.22,z2-z1),x,z,CORE.x1,CORE.z2);
      kit.batch.add(slab,worn?m.wornMarble:m.marble,[x,-.11,z]);slab.dispose();
    }
  };
  floor(CORE.x1, LIFT.x1, CORE.z1, CORE.z2);
  floor(LIFT.x2, CORE.x2, CORE.z1, CORE.z2);
  floor(LIFT.x1, LIFT.x2, CORE.z1, LIFT.z1);
  floor(LIFT.x1, LIFT.x2, LIFT.z2, CORE.z2);
  wall("x", CORE.z2, 4, BALCONY.x1, 0, 8.7, [tall(9, 3.5)], true);
  wall("x", CORE.z2, BALCONY.x2, 32, 0, 8.7, [tall(27, 3.5)], true);
  wall("x", CORE.z2, BALCONY.x1, BALCONY.x2, 0, UPPER, [aperture(FRONT.x, FRONT.width)], true);
  box(BALCONY.x2 - BALCONY.x1, .22, .25, [FRONT.x, UPPER + BALCONY_DOOR.height + .11, CORE.z2], m.limestone);
  wall("x", CORE.z1, 4, 25.2, 0, 8.7, [tall(8, 3.2), aperture(14, 2.6), aperture(18, 2.74), tall(22, 3.4)], true);
  wall("x", CORE.z1, 25.2, 32, 0, UPPER, [{ ...windowAt(28.6), glass: "frosted" }], true, "frosted");
  wall("x", CORE.z1, 25.2, 32, UPPER, 4.5, [windowAt(28.6)], true);
  for (const x of [CORE.x1, CORE.x2]) {
    const rear = x === CORE.x2 ? "frosted" : "clear";
    wall("z", x, -10, -3, 0, UPPER, [{ ...windowAt(-6), glass: rear === "frosted" ? "frosted" : true }], true, rear);
    wall("z", x, -3, 20, 0, UPPER, [windowAt(.62), aperture(5.5, 2.62), windowAt(14.5)], true);
    wall("z", x, -10, 20, UPPER, 4.5, [-5.7, 13.0].map(center => ({
      center, width: center < 0 ? 6.8 : 10.6, bottom: .055, height: 4.05, glass: true,
    })), true);
  }

  // Ground floor rooms open from the foyer and connect to the rear salon.
  for (const x of [10.8, 25.2]) {
    wall("z", x, -10, -3, 0, UPPER, [], false, x < 18 ? "clear" : "frosted");
    wall("z", x, -3, CORE.z2, 0, UPPER, [aperture(1.2, 2.2), aperture(9.6, 2.0), aperture(16.6, 2.1)], false, "clear");
  }
  for (const [left, right] of [[CORE.x1, 10.8], [25.2, CORE.x2]]) {
    wall("x", 11.7, left, right, 0, UPPER, [aperture((left + right) / 2, 1.6)], false, "clear");
    wall("x", -3, left, right, 0, UPPER, [aperture((left + right) / 2, 1.65)], false, left > 18 ? "frosted" : "clear");
  }

  for (const b of SUITES) {
    const width = b.x2 - b.x1, depth = b.z2 - b.z1, x = (b.x1 + b.x2) / 2, z = (b.z1 + b.z2) / 2;
    const slab=floorAtlasUV(new THREE.BoxGeometry(width,.25,depth),x,z,CORE.x1,CORE.z2);
    kit.batch.add(slab,m.marble,[x,UPPER-.125,z]);slab.dispose();
    box(width, .016, depth, [x, UPPER - .257, z], m.polishedSteel);
  }
  for (const b of SUITES) {
    const rear = b.z1 < 0;
    wall("x", b.doorAt, b.x1, b.x2, UPPER, 4.5, [aperture(b.door, 1.48)], false, "frosted");
    wall("z", b.x1 === CORE.x1 ? b.x2 : b.x1, b.z1, b.z2, UPPER, 4.5, [], false, "frosted");
    if (!rear) wall("x", b.z2, b.x1, b.x2, UPPER, 4.5, [], false, "frosted");
  }
  for (const x of [7, 10.3, 25.7, 29]) column(x, 20.18, 0, 8.1);
  for (const x of [15.3, 20.7]) {
    column(x, 21.4, 0, 3.85, .33);
    column(x, -10.9, 0, 4.1, .28);
  }
  // Close the upper storey and the former shaft opening with a continuous ceiling.
  box(CORE.x2 - CORE.x1, .2, CORE.z2 - CORE.z1,
    [(CORE.x1 + CORE.x2) / 2, 8.8, (CORE.z1 + CORE.z2) / 2], m.plaster);
}

export function hingedDoor(parent: THREE.Group, kit: Kit, interact: Interact, axis: Axis, at: number,
  center: number, width: number, floor: number, label: string, sign = 1, frosted = floor > 0, exposed = false) {
  const { block, materials: m } = kit;
  const alongX = axis === "x";
  const x = alongX ? center : at, z = alongX ? at : center;
  const pivot = new THREE.Group();
  pivot.position.set(alongX ? x - width / 2 : x, floor, alongX ? z : z - width / 2);
  const base = alongX ? 0 : -Math.PI / 2;
  pivot.rotation.y = base;
  parent.add(pivot);
  const door = new Batch();
  const pane = frosted ? m.privacyGlass : exposed?rainExposedGlass(m.visionGlass):m.visionGlass;
  door.add(exposed&&!frosted?rainGlassPane(width-.024,2.746,x+z):new THREE.PlaneGeometry(width-.024,2.746), pane, [width / 2, 1.39, 0]);
  for (const y of [.022, 2.755]) door.add(rboxG(width-.024,.028,.033,.005),m.hardware,[width/2,y,0]);
  const edgeSeal=gasketFrame(width-.013,2.768,.015,.008);
  door.add(edgeSeal,m.rubber,[width/2,1.389,0]);edgeSeal.dispose();
  for (const y of [.16, 2.56]) {
    // Moving leaf carries the two spaced hinge knuckles; the stationary
    // pivot is hidden in the original jamb. No change to the swing arc.
    door.add(rboxG(.16,.11,.075,.012),m.hardware,[.075,y,0]);
    for(const dy of [-.03,.03])door.add(cylG(.017,.017,.029,10),m.hardware,[.009,y+dy,0]);
    for(const face of [-1,1]) for(const dx of [.044,.102]){
      door.add(cylG(.011,.011,.003,10),m.brassRecess,[dx,y,face*.038],[Math.PI/2,0,0]);
      door.add(rboxG(.012,.002,.001,.0005),m.iron,[dx,y,face*.040]);
    }
  }
  for (const face of [-1, 1]) {
    for (const y of [1.02,1.40]){
      door.add(cylG(.034,.034,.006,16),m.hardware,[width-.19,y,face*.017],[Math.PI/2,0,0]);
      door.add(cylG(.021,.021,.008,10),m.brassRecess,[width-.19,y,face*.023],[Math.PI/2,0,0]);
      door.rod([width-.19,y,face*.020],[width-.19,y,face*.09],.015,m.hardware);
    }
    door.rod([width - .19, 1.02, face * .09], [width - .19, 1.40, face * .09], .023, m.touchSteel, 10);
  }
  door.flush(pivot, label);
  const swing = createMotion(0, .85, .98);
  let angle = 0, open = false,lastSound=0;
  sharedSwitch(`hinge:${x}:${floor}:${z}`,()=>open,v=>open=v);
  block(x, z, alongX ? width : .14, alongX ? .14 : width, floor, floor + 2.7, () => angle > 1.42);
  interact(alongX ? [width, 2.35, .4] : [.4, 2.35, width], { x, y: floor + 1.15, z }, label, 3,
    p => Math.abs(p.y - floor - EYE) < .48, () => { open = !open; });
  return (p: Point, dt: number) => {
    const crossing=(point:Point)=>Math.abs(point.x-x)<(alongX?width/2:.65)&&Math.abs(point.z-z)<(alongX?.65:width/2)&&Math.abs(point.y-floor-EYE)<.5;
    const remote=angle>1.42&&Boolean((window as any).partyNearEstateDoor?.(crossing));
    const target=manualDoorTarget(open,crossing(p),remote,angle>1.42);
    if(target!==lastSound){lastSound=target;AU.door(parent.localToWorld(new THREE.Vector3(x,floor+1.15,z)),Boolean(target),"hinge");}
    const next = 1.65 * swing(target, dt);
    if(next===angle)return;
    angle=next;
    pivot.rotation.y = base + angle * sign;
  };
}
