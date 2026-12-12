import * as THREE from "three";

// Control room finish: floating false ceiling, perimeter light strips and fabric acoustic panels.
// Static boxes around the room centre; the lights are unlit materials, so no scene lights are added.
export function buildAcoustics(group: THREE.Group, width: number, depth: number) {
  const tile = new THREE.MeshStandardMaterial({ color: 0x25272d, roughness: .95 });
  const felt = [0x3b4250, 0x6b3f36].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  const glow = new THREE.MeshBasicMaterial({ color: 0xffd9a8 });
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); group.add(mesh);
  };
  const hx = width / 2, hz = depth / 2, Y = 3, cw = width - .6, cd = depth - .6;

  // Ceiling plate with a glowing strip just under each edge, and four flush downlights.
  add(cw, .08, cd, 0, Y, 0, tile);
  for (const s of [-1, 1]) {
    add(cw, .03, .06, 0, Y - .055, s * (cd / 2 - .03), glow);
    add(.06, .03, cd - .12, s * (cw / 2 - .03), Y - .055, 0, glow);
    for (const t of [-1, 1]) add(.22, .02, .22, s * 1.2, Y - .05, t * 1.3, glow);
  }

  // Panels: a run of `n` between a and b along a wall. `at` is the wall face, `alongX` the run direction.
  const run = (a: number, b: number, n: number, at: number, alongX: boolean) => {
    const pitch = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const c = a + pitch * (i + .5), m = felt[i % 2], w = pitch - .1;
      if (alongX) add(w, 1.8, .06, c, 1.6, at, m); else add(.06, 1.8, w, at, 1.6, c, m);
    }
  };
  run(-hx + .2, hx - .2, 6, -hz + .035, true);          // side wall
  run(-hx + .2, .95, 4, hz - .035, true);               // door wall, stopping short of the doorway
  run(-hz + .2, hz - .2, 6, hx - .035, false);          // behind the racks
  for (const s of [-1, 1]) run(s < 0 ? -hz + .1 : 2.1, s < 0 ? -2.1 : hz - .1, 1, -hx + .035, false); // beside the window
}
