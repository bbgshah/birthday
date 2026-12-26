import * as THREE from "three";
import { linenSurface,woodSurface } from "../tex";
import { buildStudioLighting } from "./lighting";
import { STUDIO_CEILING_Y } from "./light-layout.ts";
import { Batch,boxG } from "../prop";
export { STUDIO_CEILING_Y } from "./light-layout.ts";
import { housePower } from "../../mansion/power";

// Control room finish: floating false ceiling, perimeter light strips and fabric acoustic panels.
// Lit ceiling fixtures and static acoustic panels.
type Interact = (size: [number, number, number], pos: { x: number; y: number; z: number }, label: string, range: number, available: (p: any) => boolean, action: () => void) => void;
interface LightOpts { doorX: number; toggleRack: () => void; rackOn: () => boolean; onRackChange: (update: () => void) => void; interact: Interact; inRoom: (p: any) => boolean }

export function buildAcoustics(group: THREE.Group, width: number, depth: number, opts?: LightOpts) {
  const cloth=linenSurface(),timber=woodSurface();
  const tile = new THREE.MeshStandardMaterial({ color: 0x3d3431, map:cloth.color, roughnessMap:cloth.linear, roughness:1 });
  const felt = [0x51403a, 0x473c39].map(color => new THREE.MeshStandardMaterial({
    color,map:cloth.color,roughnessMap:cloth.linear,bumpMap:cloth.linear,bumpScale:.002,roughness:1,
    emissive:new THREE.Color(color).multiplyScalar(.035),
  }));
  const frame=new THREE.MeshStandardMaterial({color:0x332723,map:timber.color,roughnessMap:timber.linear,roughness:.85});
  const panels=new Batch();
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); group.add(mesh);
  };
  const hx = width / 2, hz = depth / 2, Y = STUDIO_CEILING_Y + .04;
  add(width - .6, .08, depth - .6, 0, Y, 0, tile);
  // Dark reveal around the suspended absorber cloud and independent
  // physical recessed fixtures; no additional realtime lights.
  const cloud=new THREE.MeshStandardMaterial({color:0x1f1a19,roughness:.90});
  for(const z of [-hz+.30,hz-.30])panels.add(boxG(width-.60,.055,.065),cloud,[0,Y-.018,z]);
  for(const x of [-hx+.30,hx-.30])panels.add(boxG(.065,.055,depth-.60),cloud,[x,Y-.018,0]);
  buildStudioLighting(group,width,depth);

  // Both lighting rockers use the same circuit state as the electrical panel.
  if (opts) {
    const o = group.position, sx = opts.doorX, x0 = sx + (sx > 0 ? -1 : 1) * .95, zw = hz - .05;
    const plate = new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: .5 });
    const rocker = new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: .4 });
    const mk = (y: number, label: string, circuit: "studioCeiling" | "studioStrip") => {
      add(.1, .16, .014, x0, y, zw, plate);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(.04, .07, .02), rocker); knob.position.set(x0, y + .025, zw - .01); group.add(knob);
      const update = () => { knob.position.y = y + (housePower.state[circuit] ? .025 : -.025); };
      update();
      housePower.listen(update);
      opts.interact([.2, .24, .2], { x: o.x + x0, y, z: o.z + zw }, label, 2.6, opts.inRoom, () => {
        housePower.toggle(circuit);
      });
    };
    mk(1.35, "Studio room lighting", "studioCeiling");
    // Main power: a round push button that trips the power sequencer breaker; it glows orange while the room is powered.
    const cap = new THREE.MeshBasicMaterial({ color: 0x4a2a1a });
    add(.12, .12, .014, x0, .72, zw, plate);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .02, 24), cap); btn.rotation.x = Math.PI / 2; btn.position.set(x0, .72, zw - .016); group.add(btn);
    const syncRack = () => cap.color.setHex(housePower.on("studio") && opts.rackOn() ? 0xd69d2c : 0x4a2a1a);
    syncRack();
    housePower.listen(syncRack);
    opts.onRackChange(syncRack);
    opts.interact([.2, .2, .2], { x: o.x + x0, y: .72, z: o.z + zw }, "Rack sequencer", 2.6,
      p => housePower.on("studio") && opts.inRoom(p), opts.toggleRack);
    mk(1.05, "Studio console and rack wash", "studioStrip");
  }

  // Panels: a run of `n` between a and b along a wall. `at` is the wall face, `alongX` the run direction.
  const run = (a: number, b: number, n: number, at: number, alongX: boolean) => {
    const pitch = (b - a) / n;
    for (let i = 0; i < n; i++) {
      const c = a + pitch * (i + .5), m = felt[i % 2], w = pitch - .1;
      // Cloth is tensioned over a shallow timber-backed absorber. Leave a
      // dark seam and a narrow real frame rather than a printed panel edge.
      const sign=at<0?1:-1;
      if (alongX){
        panels.add(boxG(w,1.8,.052),frame,[c,1.6,at]);
        panels.add(boxG(w-.048,1.752,.034),m,[c,1.6,at+sign*.034]);
      }else{
        panels.add(boxG(.052,1.8,w),frame,[at,1.6,c]);
        panels.add(boxG(.034,1.752,w-.048),m,[at+sign*.034,1.6,c]);
      }
    }
  };
  run(-hx + .2, hx - .2, 6, -hz + .035, true);          // side wall
  run(-hx + .2, .95, 4, hz - .035, true);               // door wall, stopping short of the doorway
  run(-hz + .2, hz - .2, 6, hx - .035, false);          // behind the racks
  for (const s of [-1, 1]) run(s < 0 ? -hz + .1 : 2.1, s < 0 ? -2.1 : hz - .1, 1, -hx + .035, false); // beside the window
  panels.flush(group,"Studio acoustic absorber construction");
}
