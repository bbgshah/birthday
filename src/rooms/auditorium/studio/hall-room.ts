// Generated room tail for the hall "Room" send. Deterministic, so the hall always sounds the same.
export const ROOM_RT60 = .45;      // seconds to -60 dB
export const ROOM_PREDELAY = .012; // seconds of silence before the tail
export const ROOM_WET = .5;        // send level at the knob's 0 dB

function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = a + 0x6d2b79f5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296 * 2 - 1;
  };
}

// Two decorrelated channels of exponentially decaying noise; highs are damped progressively faster than lows.
export function roomImpulse(rate: number, seconds = ROOM_RT60 * 1.1,rt60=ROOM_RT60,seed=0) {
  const n = Math.max(2, Math.floor(rate * seconds)), pre = Math.min(n - 1, Math.floor(rate * ROOM_PREDELAY));
  return [0, 1].map(ch => {
    const data = new Float32Array(n), rnd = mulberry32(0x9e3779b9 + ch * 0x85ebca6b + seed);
    let lp = 0;
    for (let i = pre; i < n; i++) {
      const t = (i - pre) / rate, damp = Math.min(.92, .25 + t * 1.6);
      lp = damp * lp + (1 - damp) * rnd();
      data[i] = lp * Math.pow(10, -3 * t / rt60);
    }
    return data;
  });
}

export const ROOM_SHORT_RT60=.23;
export function shortRoomImpulse(rate:number){return roomImpulse(rate,ROOM_SHORT_RT60*1.1,ROOM_SHORT_RT60,0x3fb4aa);}
