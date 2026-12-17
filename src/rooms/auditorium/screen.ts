import * as THREE from "three";

import { CENTER, SCREEN } from "./layout";
import { createCinemaPlayer } from "./movie";
import type { Kit } from "./kit";
import { screenFixtures } from "../mansion/screen-light";

export function buildScreen({ parent, mats: m, band }: Kit) {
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
  screenFixtures(parent);
  section(.3, SCREEN.bottom - .15, m.frame, "Auditorium screen frame");
  section(.3, SCREEN.bottom + SCREEN.panelHeight + .15, m.frame, "Auditorium screen frame");
  return createCinemaPlayer(panel);
}
