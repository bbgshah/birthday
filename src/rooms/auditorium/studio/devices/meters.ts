import type { Dev, Engine } from "../engine";
import type { DevDef, PortDef } from "../types";
import { DB, G } from "../util";
import { face, txt, vuMeter } from "../gfx";
import { I, O, tog, sel, knob, S, power, BANDS, bandLabel } from "./shared";

// ---- VU and spectrum analyzer ----
const thru = (): PortDef[] => [I("il", "IN L", "xlr", "line"), I("ir", "IN R", "xlr", "line"), O("tl", "THRU L", "xlr", "line"), O("tr", "THRU R", "xlr", "line")];
// The rack uses physical needles. The desk preview draws the same reading on canvas.
export function vuReading(d: Dev, e: Engine, i: number, now: number) {
  const state = d.n.needles ??= [{value:-21,time:0},{value:-21,time:0}];
  const needle = state[i], dt = Math.min(.3,(now-needle.time)/1000);
  needle.time = now;
  const port = (d.def.id === "fosi" ? "t" : "i") + "lr"[i];
  const target = e.pwr(d) ? e.lvl(e.port(d,port)) - d.st.cal : -21;
  needle.value += (Math.max(-21,target)-needle.value)*(1-Math.exp(-dt/.3));
  return needle.value;
}

export const VU: DevDef = {
  id: "vu", model: "Coleman MBP2", name: "Stereo Analog VU Meter", U: 3, stage: 1, ports: thru(),
  ctls: [knob("cal", "0 VU =", -24, -6, -14, "dBFS", { step: 1 }), tog("lamp", "Lamp", 1)],
  init(d, e) { ["l", "r"].forEach(s => e.port(d, "i" + s).node.connect(e.port(d, "t" + s).node)); },
  info: (d, e) => [power(e, d), "Insert in-line: patch a source into IN and take THRU onward. Reads average level (300 ms)."],
  art(d, e, c, w, h, rack) {
    face(c, w, h);
    for (let i=0;i<2;i++)
      vuMeter(c, 60+i*280, 16, 250, h-32, rack ? null : vuReading(d,e,i,performance.now()),
        d.st.lamp === 1 && e.pwr(d), "CH " + "LR"[i], d.def.id === "fosi");
    txt(c, d.def.model, 320, h - 9, 13, "#8b919b", "center", "700");
  },
};
export const RTA: DevDef = {
  id: "rta", model: "DK MSD600M", name: "Real-time Spectrum Analyzer", U: 3, stage: 1, anim: true, ports: thru(),
  ctls: [sel("rng", "Range", ["90 dB", "60 dB"], 0), sel("avg", "Average", ["Fast", "Slow"], 0), tog("hold", "Peak hold", 1)],
  init(d, e) {
    const c = e.ctx!; ["l", "r"].forEach(s => e.port(d, "i" + s).node.connect(e.port(d, "t" + s).node));
    const m = G(c, 1, 1), a = c.createAnalyser(); a.fftSize = 4096; ["il", "ir"].forEach(p => e.port(d, p).node.connect(m)); m.connect(a); a.connect(e.sink); d.n.an = a; d.n.fb = new Float32Array(a.frequencyBinCount); d.n.pk = new Array(31).fill(-120);
  },
  info: (d, e) => [power(e, d), "Insert in-line like the VU meter. Shows 1/3-octave bands: use it with pink noise to flatten the room with the GEQ."],
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "DK MSD600M", 40, 18, 14, "#f2f4f8", "left", "800"); c.fillStyle = "#050a08"; c.fillRect(40, 30, w - 80, h - 44);
    const a: AnalyserNode | undefined = d.n.an; if (!a || !e.pwr(d)) return;
    const now = performance.now(), elapsed = Math.min(.5, (now - (d.n.lastPeak ?? now)) / 1000);
    d.n.lastPeak = now;
    a.smoothingTimeConstant = d.st.avg ? .92 : .6; a.getFloatFrequencyData(d.n.fb);
    const nyq = e.ctx!.sampleRate / 2, bins = d.n.fb.length, lo = d.st.rng ? -70 : -100, bw = (w - 80) / 31;
    BANDS.forEach((f, i) => { const a0 = Math.floor((f / Math.SQRT2 / (nyq)) * bins), a1 = Math.max(a0 + 1, Math.floor((f * Math.SQRT2 / nyq) * bins)); let m = -140;
      for (let k = a0; k < Math.min(a1, bins); k++) m = Math.max(m, d.n.fb[k]); const f01 = Math.max(0, Math.min(1, (m - lo) / (-10 - lo)));
      d.n.pk[i] = Math.max(m, d.n.pk[i] - 12 * elapsed); const pk = Math.max(0, Math.min(1, (d.n.pk[i] - lo) / (-10 - lo)));
      c.fillStyle = f01 > .85 ? "#ff4d4d" : f01 > .6 ? "#ffc13b" : "#3be07a"; c.fillRect(40 + i * bw + 1, h - 14 - f01 * (h - 44), bw - 2, f01 * (h - 44));
      if (d.st.hold) { c.fillStyle = "#fff"; c.fillRect(40 + i * bw + 1, h - 14 - pk * (h - 44), bw - 2, 2); } if (i % 3 === 1) txt(c, bandLabel(f), 40 + i * bw + bw / 2, h - 8, 8, "#8b919b", "center"); });
  },
};

export const FOSI: DevDef = {
  ...VU, id: "fosi", model: "Fosi Audio MC351", name: "Stereo monitor amplifier", U: 3,
  ctls: [...VU.ctls, knob("vol", "Gain", -60, 12, -6, "dB", { step: 1 }), tog("mu", "Mute")],
  init(d, e) {
    d.n.amps = ["l", "r"].map(side => {
      const gain = G(e.ctx!, 0);
      e.port(d, "i" + side).node.connect(gain);
      gain.connect(e.port(d, "t" + side).node);
      return gain;
    });
  },
  apply(d, e) {
    for (const amp of d.n.amps) S(e, amp.gain, d.st.mu ? 0 : DB(d.st.vol));
  },
  info: (d, e) => [power(e, d), d.st.mu ? "Muted" : d.st.vol + " dB"],
};
