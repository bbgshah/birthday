import type { DevDef } from "../types";
import type { Dev, Engine } from "../engine";
import { DB, F, G, sat } from "../util";
import { knobArt, lcd, led, rr, txt } from "../gfx";
import { music, noise8, pinkBuf, tour, loopSrc } from "../audio";
import { I, O, tog, sel, btn, knob, range, CH8, S, power, cabled, plain } from "./shared";

// ---- power sequencer ----
export const POW: DevDef = {
  id: "pow", model: "PS-8", name: "Power Sequencer", U: 1, stage: 0, ports: [], ctls: [tog("main", "MAIN BREAKER", 0)], anim: true,
  info: (d, e) => [d.st.main ? "Breaker ON. " + [1, 2, 3].map(i => `stage ${i} ${e.mains[i] ? "up" : "..."}`).join(", ") : "Breaker OFF: nothing in the room has power.", "Stage 1 sources · 2 processing · 3 amplifiers (last on, first off)."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h, () => {
    led(c, 320, h * .5, 8, d.st.main === 1, "#eeaf31"); txt(c, "MAIN", 320, h * .85, 10, "#9aa0aa", "center");
    ["SRC", "PROC", "AMP"].forEach((s, i) => { led(c, 420 + i * 60, h * .5, 8, e.mains[i + 1], "#38e07b"); txt(c, s, 420 + i * 60, h * .85, 10, "#9aa0aa", "center"); });
  }),
};

// ---- Media server ----
const MS_SRC = ["7.1 channel tour", "Stereo demo: Night Drive", "Pink noise 8ch -20 dBFS", "File"];
function msFrame(d: Dev, e: Engine) {
  const cv = d.n.cv as HTMLCanvasElement, c = cv.getContext("2d")!, w = cv.width, h = cv.height, hd = e.port(d, "hdmi");
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#10131c"); g.addColorStop(1, "#04050a"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  txt(c, "MS-8000", 24, 30, 22, "#8dffb8", "left", "800");
  txt(c, (d.st.play ? "PLAYING  " : "STOPPED  ") + (d.st.src === 3 ? (d.n.fileName || "no file loaded") : MS_SRC[d.st.src]), 24, 62, 17, "#cfd3da", "left", "500");
  const pos: [number, number][] = [[.25, .3], [.75, .3], [.5, .26], [.5, .6], [.1, .55], [.9, .55], [.25, .86], [.75, .86]];
  pos.forEach(([x, y], i) => {
    const l = d.st.play ? e.lvl(hd, i) : -90, a = Math.max(0, Math.min(1, (l + 55) / 45));
    c.fillStyle = `rgba(255,${Math.round(120 + 100 * a)},${Math.round(80 - 40 * a)},${.15 + .85 * a})`;
    rr(c, w * x - 38, h * y - 20, 76, 40, 8); c.fill(); txt(c, CH8[i], w * x, h * y, 17, "#fff", "center", "700");
  });
}
export const MS: DevDef = {
  id: "ms", model: "MS-8000", name: "Media Server / Disc Transport", U: 2, stage: 1, anim: true,
  ports: [O("hdmi", "HDMI OUT", "hdmi", "hdmi", 8), O("coax", "COAX OUT", "rca", "digital", 2), O("opt", "OPTICAL OUT", "toslink", "digital", 2),
    ...range(8, i => O("a" + (i + 1), "ANALOG " + CH8[i], "rca", "line"))],
  ctls: [sel("src", "Source", MS_SRC, 0), tog("play", "PLAY", 0), tog("loop", "Loop", 1), btn("load", "Load file…")],
  init(d, e) {
    const c = e.ctx!, P = (i: string) => e.port(d, i), mix = G(c, 1, 8);
    d.n.mix = mix; mix.connect(P("hdmi").node);
    const sp = c.createChannelSplitter(8); mix.connect(sp);
    range(8, i => { const g = G(c, 1); sp.connect(g, i); g.connect(P("a" + (i + 1)).node); });
    const lo = G(c, 1), ro = G(c, 1), tap = (i: number, v: number, dst: AudioNode) => { const x = G(c, v); sp.connect(x, i); x.connect(dst); };
    tap(0, 1, lo); tap(2, .707, lo); tap(4, .707, lo); tap(6, .707, lo); tap(1, 1, ro); tap(2, .707, ro); tap(5, .707, ro); tap(7, .707, ro);
    const mg = c.createChannelMerger(2); lo.connect(mg, 0, 0); ro.connect(mg, 0, 1); mg.connect(P("coax").node); mg.connect(P("opt").node);
    const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360; d.n.cv = cv;
  },
  apply(d, e, id) {
    if (!e.ctx) return;
    const n = d.n, run = e.pwr(d) && d.st.play === 1;
    if (n.stop && (!run || id === "src" || n.key !== d.st.src)) { n.stop(); n.stop = null; }
    if (run && !n.stop) {
      const c = e.ctx; n.key = d.st.src;
      if (d.st.src === 0) n.stop = tour(c, n.mix);
      else if (d.st.src === 1) n.stop = music(c, n.mix, { bpm: 104 });
      else if (d.st.src === 2) { n.pink ||= pinkBuf(c, 4); n.stop = noise8(c, n.mix, n.pink); }
      else if (n.el) { n.el.play().catch(() => 0); n.stop = () => n.el.pause(); }
    }
    if (n.el) n.el.loop = d.st.loop === 1;
  },
  action(d, e, id) {
    if (id !== "load" && id !== "loadAudio") return;
    const audioOnly = id === "loadAudio";
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = audioOnly ? "audio/*" : "audio/*,video/*";
    inp.onchange = () => {
      const f = inp.files?.[0]; if (!f) return;
      const n = d.n, c = e.ctx!;
      if (n.stop) { n.stop(); n.stop = null; }
      if (n.el) {
        n.el.pause();
        URL.revokeObjectURL(n.el.src);
        n.fileSource.disconnect();
      }
      n.isVideo = f.type.startsWith("video") || /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name);
      const el = n.el = document.createElement(n.isVideo ? "video" : "audio") as HTMLMediaElement;
      el.src = URL.createObjectURL(f); el.preload = "auto"; (el as HTMLVideoElement).playsInline = true;
      const source = n.fileSource = c.createMediaElementSource(el);
      source.connect(n.mix);
      n.fileName = f.name;
      if (audioOnly) {
        e.ensure();
        e.set(d, "pwr", 1);
        if (!e.dev("pow").st.main) e.set(e.dev("pow"), "main", 1);
      }
      e.set(d, "src", 3);
      if (audioOnly) e.set(d, "play", 1);
    };
    inp.click();
  },
  video: (d, e) => {
    if (d.n.nowPlaying) return d.n.nowPlaying;
    const movie = !d.st.play && d.n.movie?.();
    if (movie) return { el: movie, w: movie.videoWidth, h: movie.videoHeight, name: "Audi Screen 1", res: "movie", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
    if (d.st.src === 3 && d.n.isVideo && d.n.el) return { el: d.n.el, w: 1920, h: 1080, name: d.n.fileName, res: "file", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
    return { el: d.n.cv, w: 640, h: 360, render: () => msFrame(d, e), name: "MS-8000", res: "1080p60", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
  },
  info: (d, e) => [power(e, d), d.st.play ? "Playing: " + (d.st.src === 3 ? d.n.fileName || "no file loaded" : MS_SRC[d.st.src]) : "Stopped. Press PLAY.",
    "HDMI carries 7.1 audio + picture. COAX/OPTICAL carry a stereo downmix. Analog 7.1 RCA outputs are line level."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h, () => {
    lcd(c, 270, 12, 250, h - 24, [d.st.play && e.pwr(d) ? "▶ PLAY" : "■ STOP", (d.st.src === 3 ? d.n.fileName || "no file" : MS_SRC[d.st.src]).slice(0, 24)]);
    led(c, 560, h * .35, 6, d.st.play === 1 && e.pwr(d), "#38e07b"); txt(c, "PLAY", 560, h * .68, 10, "#9aa0aa", "center");
  }),
};

// ---- Signal generator ----
export const SG: DevDef = {
  id: "sg", model: "SG-4", name: "Audio Signal Generator", U: 1, stage: 1,
  ports: range(8, i => O("o" + (i + 1), "OUT " + (i + 1), "xlr", "line")),
  ctls: [sel("mode", "Signal", ["Pink noise", "White noise", "Sine", "Sweep 20-20k", "Channel ID 1→8"], 0), knob("f", "Freq", 20, 20000, 1000, "Hz", { log: true }),
    knob("lv", "Level", -60, 0, -20, "dBFS", { step: 1 }), sel("outs", "Outputs", ["1-2", "All 8"], 1)],
  init(d, e) {
    const c = e.ctx!, n = d.n; n.lvl = G(c, DB(-20)); n.gates = range(8, i => { const g = G(c, 0); n.lvl.connect(g); g.connect(e.port(d, "o" + (i + 1)).node); return g; });
    n.pink = pinkBuf(c, 4);
  },
  apply(d, e) {
    if (!e.ctx) return;
    const c = e.ctx, n = d.n, m = d.st.mode, key = m + ":" + e.pwr(d);
    S(e, n.lvl.gain, DB(d.st.lv));
    if (n.key !== key) {
      n.key = key; n.src?.forEach((s: AudioScheduledSourceNode) => { try { s.stop(); } catch { /* */ } s.disconnect(); }); clearInterval(n.t); n.src = [];
      if (e.pwr(d)) {
        const mk = (s: AudioNode) => { s.connect(n.lvl); n.src.push(s); };
        if (m === 0) mk(loopSrc(c, n.pink));
        else if (m === 1) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; const s = loopSrc(c, b); const g = G(c, .5); s.connect(g); n.src.push(s); g.connect(n.lvl); }
        else { const o = c.createOscillator(); n.osc = o; o.frequency.value = m === 4 ? 1000 : d.st.f; o.start(); mk(o);
          if (m === 3) { const sw = () => { const t = c.currentTime; o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(20, t); o.frequency.exponentialRampToValueAtTime(20000, t + 10); }; sw(); n.t = setInterval(sw, 10500); } }
        if (m === 4) { n.k = 0; n.t = setInterval(() => { n.k = (n.k + 1) % 8; d.def.apply!(d, e); }, 1000); }
      }
    }
    if (n.osc && m === 2) S(e, n.osc.frequency, d.st.f);
    n.gates.forEach((g: GainNode, i: number) => S(e, g.gain, m === 4 ? (i === n.k ? 1 : 0) : d.st.outs === 1 || i < 2 ? 1 : 0));
  },
  info: (d, e) => [power(e, d), `${cabled(d, range(8, i => "o" + (i + 1)))}/8 outputs patched`, d.st.mode === 4 ? "Channel ID: a 1 kHz tone steps through outputs 1 to 8 once a second - ideal for proving every cable is on the right channel." : "Use a test signal to check each link before playing programme."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};

// ---- Turntable + phono preamp + microphone ----
export const PH: DevDef = {
  id: "ph", model: "PH-1", name: "Phono Preamplifier (RIAA)", U: 1, stage: 1,
  ports: [I("l", "PHONO IN L", "rca", "phono"), I("r", "PHONO IN R", "rca", "phono"), O("ol", "LINE OUT L", "rca", "line"), O("or", "LINE OUT R", "rca", "line")],
  ctls: [sel("cart", "Cartridge", ["MM", "MC"], 0), tog("sub", "Subsonic", 1), knob("tr", "Trim", -6, 6, 0, "dB", { step: .5 })],
  init(d, e) {
    const c = e.ctx!, n = d.n; n.ch = ["l", "r"].map((s, k) => {
      const hp = F(c, "highpass", 20, .707), lo = F(c, "lowshelf", 500, .7, 16), hi = F(c, "highshelf", 2122, .7, -16), g = G(c, 110), st = sat(c);
      e.port(d, s).node.connect(hp); hp.connect(lo); lo.connect(hi); hi.connect(g); g.connect(st.i); st.o.connect(e.port(d, k ? "or" : "ol").node);
      return { hp, g };
    });
  },
  apply(d, e) { if (e.ctx) d.n.ch.forEach((x: any) => { S(e, x.hp.frequency, d.st.sub ? 20 : 2); S(e, x.g.gain, (d.st.cart ? 1100 : 110) * DB(d.st.tr)); }); },
  info: (d, e) => [power(e, d), d.st.cart ? "MC gain (+61 dB): too hot for an MM cartridge - it will overload." : "MM gain (+41 dB).", cabled(d, ["l", "r"]) ? "Turntable patched." : "No turntable patched."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
export const DAC: DevDef = {
  id: "dac", model: "DAC-1", name: "Reference D/A Converter", U: 1, stage: 1,
  ports: [I("coax", "COAX IN", "rca", "digital", 2), I("opt", "OPTICAL IN", "toslink", "digital", 2), O("xl", "XLR OUT L", "xlr", "line"), O("xr", "XLR OUT R", "xlr", "line"), O("rl", "RCA OUT L", "rca", "line"), O("rr", "RCA OUT R", "rca", "line")],
  ctls: [sel("in", "Input", ["COAX", "OPTICAL"], 0), sel("filt", "Filter", ["Sharp", "Slow", "Minimum"], 0), tog("ph", "Invert phase", 0), knob("vol", "Volume", -60, 0, 0, "dB", { step: .5 }), tog("mu", "Mute", 0)],
  init(d, e) {
    const c = e.ctx!, n = d.n, sum = G(c, 1, 2); n.gi = ["coax", "opt"].map(p => { const g = G(c, 0); e.port(d, p).node.connect(g); g.connect(sum); return g; });
    const sp = c.createChannelSplitter(2); sum.connect(sp);
    n.ch = [0, 1].map(k => { const lp = F(c, "lowpass", 21000, .7), g = G(c, 1); sp.connect(lp, k); lp.connect(g); g.connect(e.port(d, k ? "xr" : "xl").node); g.connect(e.port(d, k ? "rr" : "rl").node); return { lp, g }; });
  },
  lock(d: Dev, e: Engine) { const p = e.port(d, d.st.in ? "opt" : "coax"), cb = p.cables[0]; return !!cb && cb.mode === "ok" && e.pwr(cb.a.dev); },
  apply(d, e) {
    if (!e.ctx) return; const lk = (d.def as any).lock(d, e);
    d.n.gi.forEach((g: GainNode, i: number) => S(e, g.gain, i === d.st.in ? 1 : 0));
    d.n.ch.forEach((x: any) => { S(e, x.lp.frequency, [21000, 17000, 19000][d.st.filt]); S(e, x.g.gain, lk && !d.st.mu ? DB(d.st.vol) * (d.st.ph ? -1 : 1) : 0); });
  },
  info(d, e) { const lk = (this as any).lock(d, e); return [power(e, d), lk ? `LOCK ${(e.ctx?.sampleRate ?? 48000) / 1000} kHz` : "NO LOCK: patch a digital cable from the media server into the selected input.", d.st.mu ? "Muted" : ""].filter(Boolean); },
  art(d, e, c, w, h) { const lk = (this as any).lock(d, e) && e.pwr(d); plain(d, e, c, w, h, () => { lcd(c, 270, 10, 200, h - 20, [["COAX", "OPT"][d.st.in] + (lk ? " LOCK" : " --"), lk ? "48.0 kHz" : "no signal"]); knobArt(c, 520, h / 2, 15, (d.st.vol + 60) / 60); txt(c, "VOL", 520, h - 8, 9, "#9aa0aa", "center"); }); },
} as DevDef;
