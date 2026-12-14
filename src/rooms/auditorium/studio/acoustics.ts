import { bakeFixture } from "../../mansion/light-fixtures";
import * as THREE from "three";
import { Batch } from "../prop";
import { downlights } from "../../mansion/downlights";
import { housePower } from "../../mansion/power";

// Control room finish: floating false ceiling, perimeter light strips and fabric acoustic panels.
// Lit ceiling fixtures and static acoustic panels.
type Interact = (size: [number, number, number], pos: { x: number; y: number; z: number }, label: string, range: number, available: (p: any) => boolean, action: () => void) => void;
export interface LightOpts { doorX: number; power: () => boolean; interact: Interact; inRoom: (p: any) => boolean }

export const STUDIO_CEILING_Y = 2.96;

export function buildAcoustics(group: THREE.Group, width: number, depth: number, opts?: LightOpts) {
  const tile = new THREE.MeshStandardMaterial({ color: 0x25272d, roughness: .95 });
  const felt = [0x3b4250, 0x6b3f36].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  const GLOW = 0xffd9a8, OFF = 0x2a2622;
  const glow = new THREE.MeshBasicMaterial({ color: GLOW });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xcfd1d6, roughness: .3, metalness: .9 });
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); group.add(mesh);
  };
  const hx = width / 2, hz = depth / 2, Y = STUDIO_CEILING_Y + .04, cw = width - .6, cd = depth - .6;

  // Keep the strip and downlights on the side opposite the equipment racks.
  add(cw, .08, cd, 0, Y, 0, tile);
  const strip = new THREE.PointLight(GLOW, 3.4, 3.8, 2);
  strip.position.set(0, Y - .1, cd / 2 - .12);
  group.add(bakeFixture(strip, "studioStrip"));
  // The opposite cove also washes the faces of the racks without a fixture above them.
  const bounce = [-1.45, 1.45].map(x => {
    const light = bakeFixture(new THREE.PointLight(GLOW, 3.8, 5.2), "studioStrip");
    light.position.set(x, Y - .35, -.1);
    group.add(light);
    return light;
  });
  add(cw, .03, .06, 0, Y - .055, cd / 2 - .03, glow);
  const batch = new Batch();
  const optical = downlights(group, batch, ringMat);
  const fixtures: THREE.SpotLight[] = [];
  for (const s of [-1, 1]) {
    fixtures.push(optical.place(s * 1.2, Y - .03, 1.3, .14, "studio",
      { radius: .145, intensity: 29, angle: .72, range: 5.5, beam: false, layer: "studioCeiling" }));
  }
  batch.flush(group, "Studio optical downlights");
  let stripRequested = true;
  const syncStrip = () => glow.color.set(stripRequested && housePower.on("studio") ? GLOW : OFF);
  housePower.listen(syncStrip);

  // Wall switches beside the door: ceiling downlights and edge strips.
  if (opts) {
    const o = group.position, sx = opts.doorX, x0 = sx + (sx > 0 ? -1 : 1) * .95, zw = hz - .05;
    const plate = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: .5 });
    const rocker = new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: .4 });
    const mk = (y: number, label: string, set: (on: boolean) => void) => {
      let on = true;
      add(.1, .16, .014, x0, y, zw, plate);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(.04, .07, .02), rocker); knob.position.set(x0, y + .025, zw - .01); group.add(knob);
      opts.interact([.2, .24, .2], { x: o.x + x0, y, z: o.z + zw }, label, 2.6, opts.inRoom, () => {
        on = !on; set(on); knob.position.y = y + (on ? .025 : -.025);
      });
    };
    mk(1.35, "Ceiling lights", on => { for (const light of fixtures) light.intensity = on ? 29 : 0; optical.setStrength("studio", Number(on)); });
    // Main power: a round push button that trips the power sequencer breaker; it glows orange while the room is powered.
    const cap = new THREE.MeshBasicMaterial({ color: 0x4a2a1a });
    add(.12, .12, .014, x0, .72, zw, plate);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .02, 24), cap); btn.rotation.x = Math.PI / 2; btn.position.set(x0, .72, zw - .016); group.add(btn);
    opts.interact([.2, .2, .2], { x: o.x + x0, y: .72, z: o.z + zw }, "Main power", 2.6, opts.inRoom, () => cap.color.set(housePower.on("studio") && opts.power() ? 0xd69d2c : 0x4a2a1a));
    mk(1.05, "Edge strip light", on => { stripRequested = on; syncStrip(); strip.intensity = on ? 3.4 : 0; for (const light of bounce) light.intensity = on ? 3.8 : 0; });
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
