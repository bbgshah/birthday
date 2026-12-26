import * as T from "three";
import { at, litMat, merge, tex, cylGeo, boxGeo } from "./gallery-kit";
import {cabinetVertexShade} from "./gallery-material-model.ts";
import { SPEAKER_SCALE } from "./hall-speakers";
import { roundedBoxGeometry } from "./kit";

// Hall speaker cabinet and its trolley, authored in the cabinet's own frame: +z is the radiating face, +y is up.
const CAB = { w: .46, h: .52, d: .34 };
export const KEYS = ["shell", "cloth", "cone", "rubber", "steel", "brass"] as const;
type Key = typeof KEYS[number];
type Parts = Record<Key, T.BufferGeometry[]>;
const blank = (): Parts => ({ shell: [], cloth: [], cone: [], rubber: [], steel: [], brass: [] });
const quarter = Math.PI / 2;

function builder(parts: Parts, base = new T.Matrix4()) {
  return (key: Key, g: T.BufferGeometry, m: T.Matrix4) => {
    const c = g.clone();
    c.applyMatrix4(base.clone().multiply(m));
    parts[key].push(c);
  };
}
// Fixed soft key from above and in front, baked into vertex colours in place of live lighting.
const finish = (parts: Parts) => {
  const out = {} as Record<Key, T.BufferGeometry | undefined>;
  for (const key of KEYS) {
    if (!parts[key].length) continue;
    const g = merge(parts[key]), n = g.getAttribute("normal"), col = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) col.fill(cabinetVertexShade(key,n.getX(i),n.getY(i),n.getZ(i)), i * 3, i * 3 + 3);
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    out[key] = g;
  }
  return out;
};

export function cabinetGeometry(small: boolean) {
  const parts = blank(), add = builder(parts, new T.Matrix4().makeScale(SPEAKER_SCALE, SPEAKER_SCALE, SPEAKER_SCALE));
  const { w, h, d } = CAB, z0 = d / 2, rs = small ? 24 : 40, ts = small ? 6 : 10;
  add("shell", roundedBoxGeometry(w, h, d, .04), at(0, 0, 0));
  // Cloth-wrapped baffle with the drivers standing proud of it.
  add("cloth", roundedBoxGeometry(w - .05, h - .05, .014, .006), at(0, 0, z0 + .003));
  const wy = -.055, ty = .175, zf = z0 + .012;
  add("rubber", new T.TorusGeometry(.138, .011, ts, rs), at(0, wy, zf));
  add("steel", new T.TorusGeometry(.16, .007, ts, rs), at(0, wy, zf));
  const cone = [[.135, 0], [.12, -.012], [.1, -.03], [.08, -.043], [.06, -.052], [.04, -.056], [.034, -.05], [.028, -.04], [.02, -.032], [.01, -.028], [0, -.027]]
    .map(([r, y]) => new T.Vector2(r, y));
  add("cone", new T.LatheGeometry(cone, small ? 24 : 36), at(0, wy, zf, quarter));
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + .5;
    add("steel", cylGeo(.0065, .0065, .008, 8).clone().rotateX(quarter), at(Math.cos(a) * .168, wy + Math.sin(a) * .168, zf));
  }
  const horn = [[.07, 0], [.058, -.005], [.04, -.014], [.027, -.022], [.024, -.025]].map(([r, y]) => new T.Vector2(r, y));
  add("steel", new T.LatheGeometry(horn, small ? 20 : 28), at(0, ty, zf, quarter));
  add("brass", new T.SphereGeometry(.024, small ? 10 : 16, 6, 0, Math.PI * 2, 0, quarter), at(0, ty, zf - .028, quarter));
  add("rubber", roundedBoxGeometry(.2, .028, .01, .004), at(0, -.24, zf));
  add("brass", boxGeo(.22, .04, .006), at(0, -.24, z0 + .006));
  for (const s of [-1, 1]) add("brass", boxGeo(.006, h - .1, .006), at(s * (w / 2 - .02), 0, zf));
  add("brass", boxGeo(.06, .014, .004), at(.16, .215, zf + .002));
  // The service face is visible from the catwalk: vented amp cassette,
  // perimeter gasket, carry cups and recessed fasteners.
  const back=-z0;
  add("rubber",roundedBoxGeometry(.36,.384,.009,.004),at(0,.002,back-.003));
  add("steel",roundedBoxGeometry(.346,.369,.008,.003),at(0,.002,back-.009));
  add("rubber",boxGeo(.311,.145,.012),at(0,.093,back-.017));
  const fins=small?8:16;
  for(let i=0;i<fins;i++){
    const x=(i/(fins-1)-.5)*.288;
    add("steel",boxGeo(.006,.132,.024),at(x,.093,back-.032));
  }
  for(const side of [-1,1]){
    add("rubber",roundedBoxGeometry(.012,.154,.099,.005),at(side*.23,0,0));
    add("steel",boxGeo(.013,.12,.016),at(side*.238,0,.028));
    for(const y of [-.17,.17]){
      add("rubber",cylGeo(.008,.008,.004,8),at(side*.159,y,back-.015,quarter));
      add("brass",cylGeo(.004,.004,.003,6),at(side*.159,y,back-.018,quarter));
    }
    add("rubber",boxGeo(.046,.102,.01),at(side*.115,-.099,back-.018));
    for(let j=0;j<5;j++)add("steel",boxGeo(.04,.003,.004),at(side*.115,-.133+j*.017,back-.025));
  }
  add("brass",boxGeo(.076,.018,.004),at(0,-.207,back-.003));
  // Rear terminal plate with binding posts.
  add("steel", boxGeo(.14, .16, .008), at(0, -.1, -z0 - .017));
  for (const s of [-1, 1]) {
    add("brass", cylGeo(.011, .011, .03, 10).clone().rotateX(quarter), at(s * .035, -.07, -z0 - .035));
    add("steel", cylGeo(.007, .007, .006, 8).clone().rotateX(quarter), at(s * .035, -.135, -z0 - .024));
  }
  return finish(parts);
}

// Hanger rods, threaded fittings, wheeled trolley and cable gland. Built with +y toward the rails; `upper` cabinets face
// down, so the same rig is turned to hang from their back.
// Keep the suspension plate and cable socket on the case as its size changes.
const mountY = (upper:boolean) => upper ? CAB.d * SPEAKER_SCALE / 2 + .055 : CAB.h * SPEAKER_SCALE / 2 + .003;
export function rigGeometry(rail: number, upper: boolean, small: boolean) {
  const parts = blank(), add = builder(parts, upper ? at(0, 0, 0, -quarter) : new T.Matrix4());
  const top = mountY(upper), bar = rail - .0725, seg = small ? 6 : 10;
  add("steel", boxGeo(.34, .006, .22), at(0, top, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add("steel", cylGeo(.009, .009, .008, 8), at(sx * .07, top + .006, sz * .08));
  const rodTop = rail - .04;
  for (const sx of [-.14, .14]) {
    if(upper)add("rubber",cylGeo(.017,.017,.055,seg),at(sx,top-.0275,0));
    for(const y of [top+.023,bar-.023]){
      add("brass",cylGeo(.011,.011,.006,6),at(sx,y,0));
      if(!small)for(let k=1;k<=4;k++)
        add("steel",cylGeo(.0076,.0076,.0012,8),at(sx,y+(y<bar-.025?1:-1)*k*.003,0));
    }
    add("steel", cylGeo(.0065, .0065, rodTop - top, 8), at(sx, (top + rodTop) / 2, 0));
    add("steel", cylGeo(.0125, .0125, .011, 6), at(sx, top + .0085, 0));
    add("steel", cylGeo(.017, .017, .003, seg), at(sx, top + .0045, 0));
    add("steel", cylGeo(.0125, .0125, .011, 6), at(sx, bar - .0085, 0));
    add("steel", cylGeo(.0125, .0125, .011, 6), at(sx, bar + .0305, 0));
    add("steel", cylGeo(.017, .017, .003, seg), at(sx, bar + .0215, 0));
  }
  add("steel", boxGeo(.34, .022, .32), at(0, rail + .0955, 0));
  add("steel", boxGeo(.34, .02, .3), at(0, bar + .01, 0));
  for (const sx of [-1, 1]) add("steel", boxGeo(.012, .157, .32), at(sx * .173, rail + .006, 0));
  for (const sz of [-1, 1]) add("steel", boxGeo(.34, .06, .012), at(0, rail - .0425, sz * .154));
  for (const sx of [-.11, .11]) for (const sz of [-.12, .12])
    add("brass", cylGeo(.026, .026, .036, small ? 10 : 16).clone().rotateX(quarter), at(sx, rail + .0585, sz));
  add("brass", cylGeo(.024, .024, .006, seg), at(0, top + .009, -.09));
  add("steel", cylGeo(.019, .019, .05, seg), at(0, top + .028, -.09));
  return finish(parts);
}
// Where the cable enters the gland, in the cabinet's own frame.
export function glandTip(upper: boolean) {
  const v = new T.Vector3(0, mountY(upper) + .053, -.09);
  return upper ? v.applyMatrix4(at(0, 0, 0, -quarter)) : v;
}
// Out-of-the-way side for the service loop, in the cabinet's own frame.
export function glandSide(upper: boolean) {
  const v = new T.Vector3(0, 0, -1);
  return upper ? v.applyMatrix4(at(0, 0, 0, -quarter)) : v;
}

export function cabinetMaterials() {
  const t = tex();
  return {
    shell: litMat(0x27282b, t.shell), cloth: litMat(0x333438, t.cloth), cone: litMat(0x4a4a50, t.weave),
    rubber: litMat(0x1a1a1d), steel: litMat(0xc8ccd2, t.steel), brass: litMat(0xf0b070, t.steel),
    cable: litMat(0x55555c),
  };
}
