import * as THREE from "three";

import { AUDITORIUM, BACKING_RADIUS, SCREEN, type Point } from "./layout";
import type { Kit } from "./kit";

type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;

// Flat OS screen (the same TV OS as the main bedroom projects onto it), black masking frame,
// and a gently curved backing wall behind it.
export function buildScreen({ box, parent, mats: m }: Kit, o: { interact: Interact; toggleScreen?: () => void; inRoom: (p: Point) => boolean }) {
  const a = AUDITORIUM;
  const arc = 2 * Math.asin((a.z2 - a.z) / BACKING_RADIUS);
  const backing = new THREE.Mesh(
    new THREE.CylinderGeometry(BACKING_RADIUS, BACKING_RADIUS, a.height, 48, 1, true, -Math.PI / 2 - arc / 2, arc),
    m.backing,
  );
  backing.name = "Auditorium backing wall";
  backing.position.set(SCREEN.apex + BACKING_RADIUS, a.height / 2, a.z);
  parent.add(backing);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.width, SCREEN.height), m.screenOff);
  screen.name = "Auditorium screen";
  screen.rotation.y = Math.PI / 2;
  const cy = SCREEN.bottom + SCREEN.height / 2;
  screen.position.set(SCREEN.x, cy, SCREEN.z);
  parent.add(screen);

  const t = .3, x = SCREEN.x + .01;
  box(.04, t, SCREEN.width + 2 * t, x, SCREEN.bottom - t / 2, SCREEN.z, m.dark);
  box(.04, t, SCREEN.width + 2 * t, x, SCREEN.bottom + SCREEN.height + t / 2, SCREEN.z, m.dark);
  box(.04, SCREEN.height, t, x, cy, SCREEN.z - SCREEN.width / 2 - t / 2, m.dark);
  box(.04, SCREEN.height, t, x, cy, SCREEN.z + SCREEN.width / 2 + t / 2, m.dark);

  // Look at the screen and use it to switch the TV on when it is off (the OS overlay takes clicks once on).
  if (o.toggleScreen) {
    o.interact([SCREEN.width, SCREEN.height, .4], { x: SCREEN.x + .1, y: cy, z: SCREEN.z }, "TV", 40, o.inRoom, o.toggleScreen);
  }
  return screen;
}
