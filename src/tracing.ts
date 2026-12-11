import { Quaternion, Vector3 } from "three";
import type { Camera } from "three";
import { isMobileScreen } from "./video-render";

const RTQ = {
  sw: {
    cube: 256, cubeMs: 250, pl: .48, bl: 4.73, ei: 1.7, bf: .45, lc: 128, localMs: 340, tvw: 640,
    tvh: 360, tvMs: 80, gi: .3, ao: .8, bln: 5, bth: .95, bkn: .25, bsc: .7, bst: .5,
  },
  hw: {
    cube: 256, cubeMs: 200, pl: .65, bl: 1.89, ei: 2.4, bf: .62, lc: 256, localMs: 280, tvw: 960,
    tvh: 540, tvMs: 65, gi: .5, ao: 1, bln: 6, bth: .9, bkn: .3, bsc: .75, bst: .65,
  }
};
const PTQ = {
  sw: {
    cube: 256, cubeMs: 250, pl: .65, bl: 1.43, ei: 2.4, bf: .62, lc: 256, localMs: 340, tvw: 960,
    tvh: 540, tvMs: 80, gi: .41, ao: 1.35, bln: 7, bth: 1, bkn: .4, bsc: .6, bst: .5,
  },
  hw: {
    cube: 512, cubeMs: 200, pl: .8, bl: .7, ei: 3.15, bf: .8, lc: 256, localMs: 280, tvw: 1120,
    tvh: 630, tvMs: 65, gi: .54, ao: 1.55, bln: 8, bth: 1, bkn: .4, bsc: .6, bst: .55,
  }
};

const ultraRT = {
  ...RTQ.hw, cube: 512, cubeMs: 120, pl: .85, bf: .82, lc: 512, localMs: 160,
};
const ultraPT = {
  ...PTQ.hw, cube: 1024, cubeMs: 160, pl: 1, bf: 1, lc: 512, localMs: 200,
};
const qualityCache = new Map<string, typeof RTQ.sw>();
// Phones: smaller probes and TV captures, slower refresh, fewer bloom mips. Memoised so capture gates see a stable object.
const MOBILE = isMobileScreen(navigator);
const tuned = new WeakMap<object, typeof RTQ.sw>();
function tune(q: typeof RTQ.sw) {
  if (!MOBILE) return q;
  let r = tuned.get(q);
  if (!r) {
    r = { ...q, cube: Math.min(q.cube, 256), lc: Math.min(q.lc, 256), cubeMs: q.cubeMs * 1.6, localMs: q.localMs * 1.6, tvMs: q.tvMs * 1.6, tvw: Math.round(q.tvw * .75), tvh: Math.round(q.tvh * .75), bln: Math.min(q.bln, 5) };
    tuned.set(q, r);
  }
  return r;
}

export function getTracingQuality(pathTracing: boolean, mode: string, level: number, scale: number, ultra = false) {
  const modeKey = mode === "hw" && (pathTracing || level < 2) ? "hw" : "sw";
  const base = ultra && modeKey === "hw" ? (pathTracing ? ultraPT : ultraRT) : (pathTracing ? PTQ : RTQ)[modeKey];
  if (level === 0) return tune(base);

  const key = `${pathTracing}:${modeKey}:${level}:${scale}:${ultra}`;
  const cached = qualityCache.get(key);
  if (cached) return cached;

  const intervalScale = 1 + level;
  const quality = {
    ...base,
    cubeMs: base.cubeMs * intervalScale,
    localMs: base.localMs * intervalScale,
    tvMs: base.tvMs * intervalScale,
    bf: base.bf * scale,
    tvw: Math.round(base.tvw * scale),
    tvh: Math.round(base.tvh * scale),
  };
  const out = tune(quality);
  qualityCache.set(key, out);
  return out;
}

export function createCaptureGate(stillInterval: number, movingInterval: number) {
  const position = new Vector3();
  const rotation = new Quaternion();
  const projection = new Float32Array(16);
  let time = -Infinity;
  let width = 0;
  let height = 0;
  let settings: object | undefined;

  return (camera: Camera, now: number, w: number, h: number, quality: object, capture: () => void) => {
    // Compare against the capture pose so tiny idle camera movements don't force a new pass.
    const moved = position.distanceToSquared(camera.position) > .025 ** 2 ||
      1 - Math.abs(rotation.dot(camera.quaternion)) > .00004;
    const projectionChanged = camera.projectionMatrix.elements.some(
      (value, i) => Math.fround(value) !== projection[i],
    );
    const invalid = settings !== quality || w !== width || h !== height || projectionChanged;
    if (!invalid && now - time < (moved ? movingInterval : stillInterval)) return;
    capture();
    position.copy(camera.position);
    rotation.copy(camera.quaternion);
    projection.set(camera.projectionMatrix.elements);
    width = w;
    height = h;
    settings = quality;
    time = now;
  };
}
