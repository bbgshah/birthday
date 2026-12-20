import type { DevDef } from "../types";
import { DB, G } from "../util";
import { led, rr, txt } from "../gfx";
import { I, O, tog, sel, btn, knob, range, S, power, cabled } from "./shared";

// HDMI PCM input and picture routing
const DCP_IN = ["HDMI 1", "HDMI 2", "COAX"], DCP_PORT = ["h1", "h2", "coax"], DCP_CH = ["L", "R", "C", "LFE", "SL", "SR", "SBL", "SBR"];
const DCP_IP = "192.168.1.151";
export const DCP: DevDef = {
  id: "dcp", model: "Dolby CP950A", name: "Cinema Processor", U: 2.25, stage: 2, anim: true,
  ports: [I("h1", "HDMI IN 1", "hdmi", "hdmi", 8), I("h2", "HDMI IN 2", "hdmi", "hdmi", 8), I("coax", "COAX IN", "rca", "digital", 2), O("ho", "HDMI OUT", "hdmi", "hdmi", 8),
    ...range(8, i => O("o" + (i + 1), "OUT " + DCP_CH[i], "xlr", "line"))],
  ctls: [sel("in", "Input", DCP_IN, 0), knob("fader", "Fader", 0, 10, 7, "", { step: .1 }), tog("mu", "Mute", 0), sel("page", "Page", ["Home", "Inputs", "Meters", "Settings"], 0),
    btn("pg0", "Home"), btn("pg1", "Inputs"), btn("pg2", "Meters"), btn("pg3", "Settings")],
  init(d, e) {
    const c = e.ctx!, n = d.n, P = (i: string) => e.port(d, i), bus = G(c, 1, 8); n.sel = [];
    const add = (src: AudioNode) => { const g = G(c, 0); src.connect(g); g.connect(bus); n.sel.push(g); };
    add(P("h1").node); add(P("h2").node);
    { const m = c.createChannelMerger(8), s2 = c.createChannelSplitter(2); P("coax").node.connect(s2); s2.connect(m, 0, 0); s2.connect(m, 1, 1); add(m); }
    n.mg = G(c, 1, 8); bus.connect(n.mg); n.mg.connect(P("ho").node); const sp = c.createChannelSplitter(8); n.mg.connect(sp);
    for (let i = 0; i < 8; i++) { const g = G(c, 1, 1); sp.connect(g, i); g.connect(P("o" + (i + 1)).node); }
  },
  apply(d, e) {
    if (!e.ctx || !d.n.mg) return; const s = d.st;
    d.n.sel.forEach((g: GainNode, k: number) => S(e, g.gain, k === s.in ? 1 : 0));
    S(e, d.n.mg.gain, s.mu || s.fader < .05 ? 0 : DB((s.fader - 7) * 5)); // 7.0 is reference, 0.1 = 0.5 dB
  },
  action(d, e, id) { if (id.startsWith("pg")) e.set(d, "page", +id.slice(2)); },
  video(d, e) { return d.st.in < 2 ? e.video(e.port(d, DCP_PORT[d.st.in])) : null; },
  meters: (d, e) => range(8, i => ({ n: DCP_CH[i], v: e.lvl(e.port(d, "o" + (i + 1))) })),
  info: (d, e) => { const p = e.port(d, DCP_PORT[d.st.in]); return [power(e, d), `Input ${DCP_IN[d.st.in]}: ` + (p.cables.length ? "source patched" : "NOTHING PATCHED"), d.st.mu ? "MUTED" : `Fader ${d.st.fader.toFixed(1)} (7.0 = reference)`, `${cabled(d, range(8, i => "o" + (i + 1)))}/8 outputs patched`]; },
  art(d, e, c, w, h) {
    const on = e.pwr(d), s = d.st, m = on && d.n.mg ? (d.def.meters!(d, e) as { v: number }[]) : [], conn = d.by.get(DCP_PORT[s.in])!.cables.length > 0;
    const live = m.some(x => x.v > -75);
    c.save(); c.scale(w / 1280, h / 265);
    const R = (x: number, y: number, ww: number, hh: number, r: number, f: string | CanvasGradient) => { rr(c, x, y, ww, hh, r); c.fillStyle = f; c.fill(); };
    R(0, 0, 1280, 265, 10, "#0a0a0c"); c.strokeStyle = "#24242a"; c.lineWidth = 3; c.stroke();
    const g = c.createLinearGradient(0, 0, 640, 0); g.addColorStop(0, "#0c0c0e"); g.addColorStop(1, "#151519"); R(8, 8, 632, 249, 8, g);
    R(800, 8, 470, 249, 8, "#101012");
    if (!d.n.gp) { const t = document.createElement("canvas"); t.width = t.height = 4; const x = t.getContext("2d")!; x.fillStyle = "#16161a"; x.fillRect(0, 0, 4, 4); x.fillStyle = "#2c2c32"; x.beginPath(); x.arc(2, 2, 1.1, 0, 7); x.fill(); d.n.gp = c.createPattern(t, "repeat"); }
    c.fillStyle = d.n.gp; c.fillRect(822, 30, 436, 202); c.strokeStyle = "#2a2a2f"; c.lineWidth = 2; c.strokeRect(822, 30, 436, 202);
    const knobAt = (x: number, y: number, r: number, a: number) => {
      const gr = c.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); gr.addColorStop(0, "#2a2a2f"); gr.addColorStop(1, "#08080a");
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = gr; c.fill(); c.strokeStyle = "#2e2e34"; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = "#5d616b"; c.lineWidth = 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * .66, y + Math.sin(a) * r * .66); c.lineTo(x + Math.cos(a) * r * .86, y + Math.sin(a) * r * .86); c.stroke();
    };
    knobAt(190, 133, 48, (-225 + s.fader / 10 * 270) * Math.PI / 180); knobAt(703, 133, 22, (-90 + s.in * 120) * Math.PI / 180);
    const sg = c.createLinearGradient(0, 20, 0, 245); sg.addColorStop(0, "#1a2c58"); sg.addColorStop(.5, on ? "#3b78f0" : "#12151c"); sg.addColorStop(1, "#1a2c58");
    if (on) { c.shadowColor = "#3b78f0"; c.shadowBlur = 18; } R(643, 20, 14, 225, 5, on ? sg : "#12151c"); c.shadowBlur = 0;
    // Dolby mark
    c.fillStyle = "#f2f4f8"; c.beginPath(); c.arc(50, 224, 11, -Math.PI / 2, Math.PI / 2); c.fill(); c.beginPath(); c.arc(46, 224, 11, Math.PI / 2, Math.PI * 1.5); c.fill();
    c.fillStyle = "#0a0a0c"; c.fillRect(47.5, 211, 1, 26); txt(c, "Dolby", 68, 225, 25, "#f2f4f8", "left", "700");
    // LCD
    R(305, 55, 250, 150, 4, "#030405");
    const bars = (x0: number, pitch: number, y0: number, y1: number, bw: number, lab: boolean) => {
      const n = Math.round((y1 - y0) / 4);
      for (let i = 0; i < DCP_CH.length; i++) {
        const lit = Math.round(Math.max(0, Math.min(1, ((m[i]?.v ?? -90) + 60) / 60)) * n);
        for (let k = 0; k < n; k++) { c.fillStyle = k < lit ? "#4a86e8" : "#23262c"; c.fillRect(x0 + i * pitch, y1 - (k + 1) * 4, bw, 3); }
        if (lab) txt(c, DCP_CH[i], x0 + i * pitch + bw / 2, y1 + 13, 7, "#8b919b", "center", "600");
      }
    };
    if (on) {
      if (s.page === 0) {
        c.fillStyle = s.mu ? "#ff6a5a" : "#f2f4f8"; c.beginPath(); c.moveTo(314, 72); c.lineTo(320, 72); c.lineTo(327, 66); c.lineTo(327, 84); c.lineTo(320, 78); c.lineTo(314, 78); c.closePath(); c.fill();
        txt(c, "FADER", 348, 73, 9, "#c8ccd4", "left", "600"); txt(c, s.mu ? "MUTE" : s.fader.toFixed(1), 372, 73, 15, "#fff", "left", "800");
        txt(c, DCP_IP, 541, 73, 8, "#8b919b", "right", "500");
        txt(c, s.in < 2 ? "7.1 PCM INPUT" : "2.0 PCM STEREO", 310, 100, 12.5, "#f2f4f8", "left", "700");
        [["INPUT STATUS", 312, conn ? "CONNECTED" : "NO SIGNAL", conn], ["SAMPLE RATE", 392, "48 KHZ", true], ["SIGNAL", 471, live ? "ACTIVE" : "SILENT", live]].forEach(([t, x, v, ok]) => {
          txt(c, t as string, x as number, 126, 7.5, "#f2f4f8", "left", "700"); led(c, (x as number) + 4, 139, 2.6, !!ok, "#52d86b"); txt(c, v as string, (x as number) + 11, 139, 7, ok ? "#52d86b" : "#8b919b", "left", "600");
        });
        bars(312, 19.5, 152, 192, 14, true);
      } else if (s.page === 1) {
        txt(c, "INPUT SELECT", 312, 75, 13, "#f2f4f8", "left", "700");
        DCP_IN.forEach((n, i) => { const ok = d.by.get(DCP_PORT[i])!.cables.length > 0, y = 108 + i * 28; if (i === s.in) R(310, y - 12, 240, 24, 3, "#1e3a74");
          txt(c, n, 322, y, 11, "#f2f4f8", "left", "700"); led(c, 470, y, 3, ok, "#52d86b"); txt(c, ok ? "CONNECTED" : "NO SIGNAL", 478, y, 7, ok ? "#52d86b" : "#8b919b", "left", "600"); });
        txt(c, "Turn the input knob to change source", 312, 190, 8, "#8b919b", "left", "500");
      } else if (s.page === 2) {
        txt(c, "OUTPUT LEVELS", 312, 72, 11, "#f2f4f8", "left", "700"); bars(312, 19.5, 85, 185, 14, true);
      } else {
        txt(c, "SETTINGS", 312, 72, 13, "#f2f4f8", "left", "700");
        [["FORMAT", "7.1 PCM INPUT"], ["FADER REFERENCE", "7.0"], ["SAMPLE RATE", e.ctx ? e.ctx.sampleRate / 1000 + " KHZ" : "—"], ["IP ADDRESS", DCP_IP], ["MODEL", "CP950A SIM"]].forEach(([a, b], i) => { txt(c, a, 312, 100 + i * 20, 8.5, "#8b919b", "left", "600"); txt(c, b, 545, 100 + i * 20, 9, "#f2f4f8", "right", "700"); });
      }
    }
    // navigation
    R(556, 55, 32, 150, 3, "#141417");
    for (let i = 0; i < 4; i++) {
      const y = 55 + i * 37.5, sel = i === s.page; if (sel) R(557, y + 1, 30, 35.5, 2, "#dcdde2");
      const col = sel ? "#101114" : "#aeb2ba", x = 572, yy = y + 19; c.strokeStyle = col; c.lineWidth = 1.6; c.lineJoin = "round";
      if (i === 0) { c.beginPath(); c.moveTo(x - 8, yy + 1); c.lineTo(x, yy - 7); c.lineTo(x + 8, yy + 1); c.moveTo(x - 5, yy); c.lineTo(x - 5, yy + 8); c.lineTo(x + 5, yy + 8); c.lineTo(x + 5, yy); c.stroke(); }
      else if (i === 1) { [-5, 0, 5].forEach((j, q) => { c.beginPath(); c.moveTo(x + j, yy - 8); c.lineTo(x + j, yy + 8); c.stroke(); c.fillStyle = col; c.fillRect(x + j - 2.5, yy - 3 + q * 3, 5, 3); }); }
      else if (i === 2) { c.beginPath(); [[-9, 0], [-5, 0], [-2, -7], [2, 7], [5, 0], [9, 0]].forEach(([a, b], q) => (q ? c.lineTo(x + a, yy + b) : c.moveTo(x + a, yy + b))); c.stroke(); }
      else { c.beginPath(); c.arc(x, yy, 5, 0, 7); c.stroke(); for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; c.beginPath(); c.moveTo(x + Math.cos(a) * 6.5, yy + Math.sin(a) * 6.5); c.lineTo(x + Math.cos(a) * 9, yy + Math.sin(a) * 9); c.stroke(); } }
    }
    c.restore();
  },
};
