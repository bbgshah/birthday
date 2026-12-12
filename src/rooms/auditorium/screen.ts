import * as THREE from "three";

import { CENTER, SCREEN } from "./layout";
import { createCurvedOS } from "./curvedos";
import type { Kit } from "./kit";
import type { Point } from "./layout";

type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;

// Big curved ultrawide panel (a cylinder section seen from inside) with curved top and bottom frames.
// The panel shows the native curved UI (curvedos.ts), driven by room.ts through `screen.userData.os`.
// The flat TV OS (a DOM iframe) is only used by the "TV Apps" mode: it is projected onto the invisible
// `screen` plane returned here, a flat 16:9 window just in front of the curve.
export function buildScreen({ parent, mats: m, band }: Kit, o: { interact: Interact; toggleScreen?: () => void; inRoom: (p: Point) => boolean }) {
  const R = SCREEN.radius, arc = SCREEN.panelWidth / R, theta = -Math.PI / 2 - arc / 2;
  const section = (height: number, y: number, mat: THREE.Material, name: string) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(R, R, height, 40, 1, true, theta, arc), mat);
    mesh.name = name;
    mesh.position.set(SCREEN.apex + R, y, SCREEN.z);
    parent.add(mesh);
    return mesh;
  };
  const cy = SCREEN.bottom + SCREEN.panelHeight / 2;
  // Thin lit edges along the top and bottom of the panel, on the same arc.
  band(CENTER, R - .03, .05, SCREEN.bottom - .02, theta, arc, m.glow);
  band(CENTER, R - .03, .05, SCREEN.bottom + SCREEN.panelHeight + .02, theta, arc, m.glow);
  const panel = section(SCREEN.panelHeight, cy, m.panel, "Auditorium screen panel");
  const os = createCurvedOS(panel, m.panel, { toggle: o.toggleScreen });
  section(.3, SCREEN.bottom - .15, m.frame, "Auditorium screen frame");
  section(.3, SCREEN.bottom + SCREEN.panelHeight + .15, m.frame, "Auditorium screen frame");

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.osWidth, SCREEN.osHeight));
  screen.name = "Auditorium screen";
  screen.visible = false;
  screen.rotation.y = Math.PI / 2;
  screen.position.set(SCREEN.x, SCREEN.osBottom + SCREEN.osHeight / 2, SCREEN.z);
  parent.add(screen);

  // Look at the screen to switch the TV on when it is off (the OS overlay takes clicks once on).
  if (o.toggleScreen) {
    o.interact([.6, SCREEN.panelHeight, SCREEN.panelWidth], { x: SCREEN.apex + .5, y: cy, z: SCREEN.z }, "TV", 45, p => o.inRoom(p) && !os.on, o.toggleScreen);
  }
  // Curved UI: room.ts drives it through screen.userData.os. The flat plane above only hosts the TV OS apps.
  screen.userData.os = os;
  return screen;
}
