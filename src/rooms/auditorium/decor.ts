import { Batch, cylG } from "./prop";
import { PointLight,Color } from "three";
import {housePower} from "../mansion/power";
import { bakeFixture, type LightLayer } from "../mansion/light-fixtures";
import { AUDITORIUM as hall, BACKDROP, CENTER, DECK_Y, MEZZANINE_THICKNESS, TIER_X, TIER_Y } from "./layout";
import type { Kit } from "./kit";
import { buildSpeakerCove } from "./speakers";
import { COVE, HALL } from "./hall-speakers";
import { access } from "./service-route";
import {buildHallWayfinding} from "./hall-wayfinding.ts";
import {rearDiffusionFins} from "./hall-detail-model.ts";

const DOOR_TOP = 2.55;

export function buildDecor(kit: Kit) {
  const { box, band, ring, parent, mats: m } = kit;
  const H = hall.height;
  band(CENTER, BACKDROP.radius, H, H / 2, -Math.PI / 2 - BACKDROP.half, BACKDROP.half * 2, m.backdrop);
  buildSpeakerCove(kit);
  buildHallWayfinding(kit);

  function wash(x: number, y: number, z: number, intensity: number, distance: number, layer: LightLayer = "fixed") {
    const lamp = bakeFixture(new PointLight(0xffc28a, intensity, distance, 2), layer);
    lamp.position.set(x, y, z);
    parent.add(lamp);
  }

  // Coffered perimeter, leaving the ceiling speaker columns and pendant clear.
  const beamStart = hall.x1 + 4.9, span = hall.x2 - beamStart - .24;
  for (const side of [-1, 1]) {
    const edge = hall.z + side * 6.88;
    for (const offset of [-2.31, 2.31]) {
      const z = edge + offset;
      box(span,.19,.21,beamStart+span/2,H-.095,z,m.base);
      box(span,.026,.14,beamStart+span/2,H-.202,z,m.brass);
    }
    for (let i = 0; i <= 8; i++) {
      const x = beamStart + .1 + (span-.2) * i / 8;
      box(.2,.17,4.42,x,H-.085,edge,m.wood);
      box(.105,.025,4.42,x,H-.18,edge,m.base);
      if (i === 8) continue;
      const cx = x + (span-.2)/16;
      for (const k of [-1,1]) {
        box(2.55,.085,.085,cx,H-.045,edge+k*2.05,m.wood);
        box(2.43,.025,.035,cx,H-.072,edge+k*1.99,m.lamp);
        box(.085,.085,4.02,cx+k*1.23,H-.045,edge,m.wood);
      }
    }
  }

  // Rear central ceiling diffusion fins. The deepest fin remains within
  // the existing ceiling zone and outside the moving top-speaker columns
  // and side coffer luminaires. Dark acoustic core with real veneer edge.
  for(const {x,z,depth,span} of rearDiffusionFins()){
    box(.075,depth,span,x,H-depth/2,z,m.dark);
    box(.055,.018,span-.02,x,H-depth-.009,z,m.wood);
  }

  // Fluted walnut diffusers over dark acoustic backing, above the ear-level grilles.
  const start = hall.x1 + 4.2, length = hall.x2 - start;
  const bays = 6, pitch = length / bays;
  for (const side of [-1, 1]) {
    const wall = side < 0 ? hall.z1 : hall.z2;
    const inside = (distance: number) => wall - side * distance;
    for (let i = 0; i < bays; i++) {
      const cx = start + (i+.5)*pitch;
      // Shadow lines and pilasters below the gallery, clear of speaker faces.
      for (const y of [3.58, 5.45]) {
        box(pitch-.035,.12,.058,cx,y,inside(.076),m.base);
        box(pitch-.045,.019,.012,cx,y,inside(.11),m.brass);
      }
      for (let j=0;j<9;j++) {
        const x = cx+(j-4)*pitch/9;
        if (HALL.some(s => s.surface === "wall" && Math.abs(s.x-x)<.4)) continue;
        box(.025,1.73,.024,x,4.51,inside(.059),m.base);
      }
      const bottom = 6.83, top = COVE.bottom - .38;
      const mid = (bottom + top)/2;
      box(pitch-.24,top-bottom,.035,cx,mid,inside(.063),m.dark);
      for (let j=0; j<23; j++) {
        const x = cx + (j-11)*(pitch-.44)/22;
        const relief = .045 + .072 * (.5+.5*Math.cos(j*.52+i*.72));
        box(.115,top-bottom-.1,relief,x,mid,inside(.079+relief/2),m.wood);
      }
      for (const y of [bottom,top]) {
        box(pitch-.2,.09,.17,cx,y,inside(.13),m.base);
        box(pitch-.22,.019,.012,cx,y,inside(.219),m.brass);
      }
      for (const sign of [-1,1]) {
        const x = cx + sign*(pitch/2-.077);
        box(.085,top-bottom+.09,.187,x,mid,inside(.14),m.base);
        box(.022,top-bottom-.1,.018,x,mid,inside(.24),m.brass);
      }
      // The wall panel stops at the speaker gallery door in the north wall and carries on above it.
      const left = cx - (pitch - .022) / 2, right = cx + (pitch - .022) / 2;
      const [gapL, gapR] = side < 0 ? [access - .87, access + .87] : [right, right];
      if (gapR > left && gapL < right) {
        for (const [l, r] of [[left, gapL], [gapR, right]]) if (r > l) box(r - l, COVE.bottom, .046, (l + r) / 2, COVE.bottom / 2, inside(.026), m.wood);
        box(gapR - gapL, COVE.bottom - DOOR_TOP, .046, (gapL + gapR) / 2, (COVE.bottom + DOOR_TOP) / 2, inside(.026), m.wood);
      } else box(right - left, COVE.bottom, .046, cx, COVE.bottom / 2, inside(.026), m.wood);
    }
    box(length, .11, .26, start + length / 2, COVE.bottom - .10, inside(.13), m.base);
    box(length - .08, .024, .12, start + length / 2, COVE.bottom - .037, inside(.16), m.lamp);
    for (const fraction of [.06, .3, .55, .72, .93]) {
      wash(start + length * fraction, H - .90, inside(1.28), 25, 8);
    }
    wash(CENTER.x + .2, DECK_Y + 2.3, inside(1.6), 18, 8);

    // Recessed guide lights illuminate the circulation below and beside the control level.
    const soffit = TIER_Y - MEZZANINE_THICKNESS;
    const z = hall.z + side * 4;
    box(5.4, .024, .048, TIER_X + 3.3, soffit - .01, z, m.lamp);
    for (const dx of [1.3, 3.9, 7.4]) wash(TIER_X + dx, soffit - .21, z, 13, 6);
    for (const dx of [.7, 5.2, 9.2]) wash(TIER_X + dx, TIER_Y + 2.3, inside(.95), 10, 5.8);
    wash(hall.x2 - 1.45, 2.05, hall.z + side * 1.9, 10, 5);
  }

  // The chandelier already has its own baked volume. Match that energy
  // with independent physical lenses, rather than dimming every aperture.
  const pendantLens=m.lamp.clone(),pendantGlow=m.glow.clone();
  const lensOn=new Color(0xffce95),lensOff=new Color(0x38352e),glowOn=new Color(0xffbf80),glowOff=new Color(0x393025);
  const paintPendant=()=>{const level=housePower.pendantBrightness();pendantLens.color.copy(lensOff).lerp(lensOn,level);pendantGlow.color.copy(glowOff).lerp(glowOn,level);};
  paintPendant();housePower.listenLighting(paintPendant);
  // Suspended concentric chandelier at the centre of the ceiling: three brass rings with hanging lamp blades.
  const pendant = new Batch();
  const socket = cylG(.068, .054, .08, 12), prism = cylG(.052, .052, 1, 8);
  const tip = cylG(.052, .006, .106, 8);
  pendant.add(cylG(.54, .36, .13, 32), m.brass, [CENTER.x, H - .065, CENTER.z]);
  for (const radius of [1.1, 1.85, 2.6]) {
    const count = Math.round(radius * 19), y = H - 2.3 + radius * .59;
    band(CENTER, radius+.095, .096, y+.048, 0, Math.PI*2, m.brass);
    band(CENTER, radius-.095, .096, y+.048, 0, Math.PI*2, pendantGlow);
    ring(CENTER, radius - .095, radius + .095, y, m.brass);
    for (let i = 0; i < count; i++) {
      const t = i * Math.PI * 2 / count;
      const x = CENTER.x + radius * Math.cos(t), z = CENTER.z + radius * Math.sin(t);
      const h = .42 + .22 * Math.cos(6 * t);
      pendant.add(socket, m.brass, [x, y - .032, z]);
      pendant.add(prism, pendantLens, [x, y - h / 2, z], [0, -t, 0], [1, h, 1]);
      pendant.add(socket, m.brass, [x, y - h, z]);
      pendant.add(tip, pendantLens, [x, y - h - .093, z]);
      if (i % 7 === 0) {
        pendant.rod([x, y + .06, z], [x, H, z], .012, m.brass);
        pendant.add(socket, m.brass, [x, H - .04, z]);
        if (radius === 1.1) pendant.rod([x, y + .05, z], [CENTER.x, H, CENTER.z], .014, m.brass);
      }
    }
  }
  pendant.flush(parent, "Pendant prisms");
  wash(CENTER.x, H - 2.3, CENTER.z, 67, 13, "hallPendant");
  wash(CENTER.x, H - 1.2, CENTER.z, 8, 5, "hallPendant");
}
