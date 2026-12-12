import type { Dev, Engine, Port } from "./engine";
import type { Ctl } from "./types";
import { cableColor, drawFront, frontSize } from "./panel";

type View = { k: "dev"; d: Dev; side: "front" | "rear" } | { k: "list" } | { k: "cables" } | { k: "check" } | { k: "pick"; p: Port; back: View };
type Kid = Node | string | null | false | undefined;

function h<K extends keyof HTMLElementTagNameMap>(t: K, p: Record<string, any> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(t);
  for (const k in p) { const v = p[k]; if (k === "class") el.className = v; else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else if (k === "style") el.setAttribute("style", v); else (el as any)[k] = v; }
  for (const c of kids) if (c) el.append(c);
  return el;
}
const CSS = `
#studio{position:fixed;inset:0;z-index:10000;background:#0d0f13;color:#e4e7ec;font:14px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif;display:none;flex-direction:column;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);user-select:none;-webkit-user-select:none;touch-action:manipulation}
#studio.on{display:flex}
#studio .top{display:flex;gap:6px;align-items:center;padding:8px 10px;background:#15181e;border-bottom:1px solid #262a33;flex-wrap:wrap}
#studio .top b{flex:1;min-width:120px;font-size:15px}
#studio button,#studio select{font:inherit;color:#e4e7ec;background:#262b35;border:1px solid #343a47;border-radius:8px;padding:7px 11px;min-height:36px}
#studio button.on{background:#2f6f4a;border-color:#3b8f5f}
#studio button.act{background:#35507f;border-color:#4b6faa}
#studio button.bad{background:#6b2b2b;border-color:#8c3a3a}
#studio .body{flex:1;overflow:auto;padding:10px;-webkit-overflow-scrolling:touch}
#studio canvas.pv{width:100%;max-width:900px;border-radius:6px;display:block;background:#000;margin:0 auto 10px}
#studio .grp{background:#161a21;border:1px solid #262c37;border-radius:10px;padding:8px;margin-bottom:10px}
#studio .grp h4{margin:0 0 6px;font-size:12px;letter-spacing:.08em;color:#8b93a3;text-transform:uppercase}
#studio .row{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}
#studio .strips,#studio .faders{display:flex;gap:8px;overflow-x:auto;padding-bottom:6px}
#studio .strips .grp,#studio .faders .grp{flex:0 0 auto;margin:0}
#studio .strips .row{flex-direction:column;align-items:center;width:104px;gap:8px}
#studio .faders .row{flex-wrap:nowrap;gap:2px}
#studio .kn,#studio .fd,#studio .tg,#studio .sl{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:54px;font-size:11px;color:#9aa3b2;text-align:center}
#studio .dial{width:46px;height:46px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#4b505c,#1a1c21);border:2px solid #0a0b0d;position:relative;touch-action:none}
#studio .dial i{position:absolute;left:50%;top:50%;width:3px;height:19px;margin-left:-1.5px;margin-top:-19px;background:#ffb347;border-radius:2px;transform-origin:50% 19px}
#studio .trk{width:30px;height:140px;position:relative;touch-action:none}
#studio .trk:before{content:"";position:absolute;left:50%;top:0;bottom:0;width:6px;margin-left:-3px;background:#07080a;border-radius:3px}
#studio .cap{position:absolute;left:1px;right:1px;height:22px;margin-top:-11px;background:linear-gradient(#e9ecf1,#aab0bb);border-radius:4px;border:1px solid #111}
#studio .v{color:#8dffb8;font-variant-numeric:tabular-nums;font-size:11px}
#studio .seg{display:flex;flex-wrap:wrap;gap:4px;justify-content:center}
#studio .seg button{padding:5px 8px;min-height:30px;font-size:12px}
#studio .met{display:grid;grid-template-columns:70px 1fr 54px;gap:4px 8px;align-items:center;font-size:12px}
#studio .bar{height:10px;background:#0a0b0e;border-radius:3px;overflow:hidden}
#studio .bar i{display:block;height:100%;width:0;background:#3be07a}
#studio .pr{display:flex;gap:8px;align-items:center;padding:8px;border-bottom:1px solid #1f242d}
#studio .pr .nm{flex:1;min-width:0}
#studio .pr small{display:block;color:#8b93a3}
#studio .tag{display:inline-block;padding:1px 6px;border-radius:4px;font-size:11px;font-weight:700;color:#111;margin-right:6px}
#studio .dot{width:10px;height:10px;border-radius:50%;background:#444;display:inline-block;margin-right:8px}
#studio .dot.on{background:#38e07b;box-shadow:0 0 6px #38e07b}.dot.st{background:#ffb347}.dot.no{background:#ff5a5a}
#studio .warn{color:#ffb347}
#studio .toast{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);background:#1d222b;border:1px solid #3a4150;border-radius:10px;padding:9px 14px;max-width:90%;display:none;z-index:2}
#studio .help{color:#8b93a3;font-size:12px;margin:4px 0 8px}
`;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export class Ui {
  root: HTMLElement; body: HTMLElement; top: HTMLElement; toastEl: HTMLElement;
  view: View = { k: "list" };
  active = false;
  onToggle: (on: boolean) => void = () => {};
  private syncs: (() => void)[] = [];
  private frame: (() => void) | null = null;
  private raf = 0; private last = 0; private tt = 0;
  private key = (ev: KeyboardEvent) => { ev.stopImmediatePropagation(); if (ev.key === "Escape") { ev.preventDefault(); this.back(); } };

  constructor(private e: Engine) {
    document.head.append(h("style", {}, CSS));
    this.top = h("div", { class: "top" }); this.body = h("div", { class: "body" }); this.toastEl = h("div", { class: "toast" });
    this.root = h("div", { id: "studio" }, this.top, this.body, this.toastEl);
    document.body.append(this.root);
    e.subs.add(() => { if (!this.active) return; if (this.view.k === "dev" && this.view.side === "front") this.syncs.forEach(f => f()); else this.render(); });
  }

  open(d?: Dev, side: "front" | "rear" = "front") {
    this.e.ensure();
    this.view = d ? { k: "dev", d, side } : { k: "list" };
    if (!this.active) {
      this.active = true; this.root.classList.add("on"); document.exitPointerLock?.();
      window.addEventListener("keydown", this.key, true); window.addEventListener("keyup", this.key, true);
      (window as any).WINFULL = true; this.onToggle(true); this.loop();
    }
    this.render();
  }
  close() {
    if (!this.active) return;
    this.active = false; this.root.classList.remove("on"); cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.key, true); window.removeEventListener("keyup", this.key, true);
    (window as any).WINFULL = false; this.onToggle(false);
  }
  back() { const v = this.view; if (v.k === "pick") this.go(v.back); else if (v.k === "dev" || v.k === "cables" || v.k === "check") this.go({ k: "list" }); else this.close(); }
  go(v: View) { this.view = v; this.render(); this.body.scrollTop = 0; }
  toast(s: string) { this.toastEl.textContent = s; this.toastEl.style.display = "block"; clearTimeout(this.tt); this.tt = window.setTimeout(() => (this.toastEl.style.display = "none"), 3800); }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const t = performance.now(); if (t - this.last < 70) return; this.last = t;
    this.frame?.();
  };

  private bar() {
    const v = this.view, b = (t: string, f: () => void, c = "") => h("button", { class: c, onclick: f }, t);
    this.top.replaceChildren(
      b(v.k === "list" ? "✕" : "‹", () => this.back()),
      h("b", {}, v.k === "dev" ? `${v.d.def.model} · ${v.d.def.name}` : v.k === "cables" ? "Patch list" : v.k === "check" ? "System check" : v.k === "pick" ? "Patch to…" : "Control room equipment"),
      b("Devices", () => this.go({ k: "list" }), v.k === "list" ? "on" : ""), b("Cables", () => this.go({ k: "cables" }), v.k === "cables" ? "on" : ""), b("Check", () => this.go({ k: "check" }), v.k === "check" ? "on" : ""), b("Close", () => this.close()),
    );
  }

  render() {
    this.syncs = []; this.frame = null; this.bar(); this.body.replaceChildren();
    const v = this.view;
    if (v.k === "list") this.list(); else if (v.k === "cables") this.cables(); else if (v.k === "check") this.check(); else if (v.k === "pick") this.pick(v.p, v.back); else this.device(v.d, v.side);
  }

  private dot(d: Dev) { const e = this.e; return h("span", { class: "dot " + (e.pwr(d) ? "on" : d.def.stage && d.st.pwr === 1 ? "no" : d.def.stage ? "st" : "on") }); }
  private list() {
    const e = this.e, b = this.body;
    b.append(h("div", { class: "help" }, "Tap a device, or tap it in the room. Patch cables on a device's REAR tab. Nothing plays until the chain is complete, powered and connected."));
    const mains = e.dev("pow");
    b.append(h("div", { class: "grp" }, h("h4", {}, "Mains"), h("div", { class: "row" }, h("button", { class: mains.st.main ? "on" : "bad", onclick: () => e.set(mains, "main", mains.st.main ? 0 : 1) }, mains.st.main ? "Main breaker ON (tap to cut)" : "Main breaker OFF (tap to power up)"),
      h("span", { class: "v" }, [1, 2, 3].map(i => `stage ${i}: ${e.mains[i] ? "up" : "—"}`).join("  ")))));
    for (const d of e.devs) b.append(h("div", { class: "pr", onclick: () => this.go({ k: "dev", d, side: "front" }) }, this.dot(d), h("div", { class: "nm" }, h("b", {}, d.def.model), "  " + d.def.name, h("small", {}, `${d.ports.filter(p => p.cables.length).length}/${d.ports.length} ports patched`)), h("span", {}, "›")));
  }

  private device(d: Dev, side: "front" | "rear") {
    const e = this.e, b = this.body, def = d.def;
    const sw = def.stage ? h("button", { class: d.st.pwr ? "on" : "bad", onclick: () => e.set(d, "pwr", d.st.pwr ? 0 : 1) }, d.st.pwr ? "Power ON" : "Power OFF") : null;
    b.append(h("div", { class: "row", style: "margin-bottom:8px" }, h("button", { class: side === "front" ? "act" : "", onclick: () => this.go({ k: "dev", d, side: "front" }) }, "Front"), h("button", { class: side === "rear" ? "act" : "", onclick: () => this.go({ k: "dev", d, side: "rear" }) }, `Rear · ports (${d.ports.length})`), sw));
    const info = def.info?.(d, e) ?? []; if (info.length) b.append(h("div", { class: "help" }, ...info.map(s => h("div", {}, s))));
    if (side === "rear") { this.rear(d); return; }
    const sz = frontSize(d), cv = h("canvas", { class: "pv", width: sz.w, height: sz.h }), cx = cv.getContext("2d")!;
    b.append(cv);
    const mt = def.meters ? h("div", { class: "grp" }, h("h4", {}, "Metering")) : null, rows: { bar: HTMLElement; val: HTMLElement }[] = [];
    if (mt) { const g = h("div", { class: "met" }); (def.meters!(d, e).length ? def.meters!(d, e) : Array.from({ length: 8 }, (_, i) => ({ n: "", v: -90 + i * 0 }))).forEach(m => { const bar = h("i"), val = h("span", { class: "v" }); g.append(h("span", {}, m.n), h("div", { class: "bar" }, bar), val); rows.push({ bar, val }); }); mt.append(g); b.append(mt); }
    this.frame = () => {
      drawFront(d, e, cx, sz.w, sz.h);
      if (mt && e.ctx) def.meters!(d, e).forEach((m, i) => { const r = rows[i]; if (!r) return; const f = m.gr ? clamp(-m.v / 24, 0, 1) : clamp((m.v + 60) / 60, 0, 1); r.bar.style.width = f * 100 + "%"; r.bar.style.background = m.gr ? "#ffb347" : f > .93 ? "#ff4d4d" : f > .75 ? "#ffc13b" : "#3be07a"; r.val.textContent = m.v <= -89 ? "—" : m.v.toFixed(0) + (m.gr ? " GR" : " dB"); });
    };
    const groups = new Map<string, Ctl[]>(); for (const c of def.ctls) { const k = c.grp ?? ""; (groups.get(k) ?? groups.set(k, []).get(k)!).push(c); }
    const wrap = h("div", { class: def.layout ?? "" });
    for (const [g, cs] of groups) {
      const row = h("div", { class: "row" }); for (const c of cs) row.append(this.widget(d, c));
      const box = h("div", { class: "grp" }, g ? h("h4", {}, g) : null, row); (def.layout ? wrap : b).append(box);
    }
    if (def.layout) b.append(wrap);
  }

  private widget(d: Dev, c: Ctl): HTMLElement {
    const e = this.e;
    if (c.k === "toggle") { const bt = h("button", { onclick: () => e.set(d, c.id, d.st[c.id] ? 0 : 1) }, c.name); this.syncs.push(() => bt.classList.toggle("on", d.st[c.id] === 1)); bt.classList.toggle("on", d.st[c.id] === 1); return bt; }
    if (c.k === "button") return h("button", { class: "act", onclick: () => e.act(d, c.id) }, c.name);
    if (c.k === "select") {
      const w = h("div", { class: "sl" }, h("span", {}, c.name));
      if (c.opts.length <= 4) { const seg = h("div", { class: "seg" }), bs = c.opts.map((o, i) => h("button", { onclick: () => e.set(d, c.id, i) }, o)); bs.forEach(x => seg.append(x)); w.append(seg); const up = () => bs.forEach((x, i) => x.classList.toggle("on", d.st[c.id] === i)); up(); this.syncs.push(up); }
      else { const s = h("select", { onchange: () => e.set(d, c.id, +s.value) }, ...c.opts.map((o, i) => h("option", { value: String(i) }, o))); const up = () => (s.value = String(d.st[c.id])); up(); this.syncs.push(up); w.append(s); }
      return w;
    }
    const fr = (v: number) => (c.log ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min));
    const vl = (f: number) => clamp(c.step ? Math.round((c.log ? c.min * Math.pow(c.max / c.min, f) : c.min + f * (c.max - c.min)) / c.step) * c.step : c.log ? c.min * Math.pow(c.max / c.min, f) : c.min + f * (c.max - c.min), c.min, c.max);
    const fmt = (v: number) => (c.unit === "dB" && c.min <= -79 && v <= -79 ? "−∞" : (c.step && c.step < 1 ? v.toFixed(c.step < .1 ? 2 : 1) : String(Math.round(v))) + (c.unit ?? ""));
    const val = h("span", { class: "v" }), mark = h("i"), cap = h("div", { class: "cap" });
    const el = c.v ? h("div", { class: "trk" }, cap) : h("div", { class: "dial" }, mark);
    const up = () => { const f = clamp(fr(d.st[c.id]), 0, 1); val.textContent = fmt(d.st[c.id]); if (c.v) cap.style.top = (1 - f) * 100 + "%"; else mark.style.transform = `rotate(${f * 270 - 135}deg)`; };
    up(); this.syncs.push(up);
    let y0 = 0, f0 = 0, drag = false;
    el.addEventListener("pointerdown", ev => { drag = true; y0 = ev.clientY; f0 = clamp(fr(d.st[c.id]), 0, 1); el.setPointerCapture(ev.pointerId); ev.preventDefault();
      if (c.v) { const r = el.getBoundingClientRect(); f0 = 1 - clamp((ev.clientY - r.top) / r.height, 0, 1); y0 = ev.clientY; e.set(d, c.id, vl(f0)); } });
    el.addEventListener("pointermove", ev => { if (!drag) return; const span = c.v ? 140 : 170; e.set(d, c.id, vl(clamp(f0 + (y0 - ev.clientY) / span, 0, 1))); });
    const end = () => { drag = false; }; el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
    el.addEventListener("dblclick", () => e.set(d, c.id, c.def));
    return h("div", { class: c.v ? "fd" : "kn" }, c.v ? val : null, el, c.v ? null : val, h("span", {}, c.name));
  }

  private rear(d: Dev) {
    const e = this.e, b = this.body;
    b.append(h("div", { class: "help" }, "Tap Patch on a port, then choose the other end. Only plugs that physically fit are offered."));
    for (const dir of ["in", "out"] as const) {
      const ps = d.ports.filter(p => p.def.dir === dir); if (!ps.length) continue;
      const box = h("div", { class: "grp" }, h("h4", {}, dir === "in" ? "Inputs" : "Outputs"));
      for (const p of ps) {
        const cb = p.cables[0], o = cb ? (cb.a === p ? cb.b : cb.a) : null, col = cableColor(p);
        box.append(h("div", { class: "pr" }, h("span", { class: "tag", style: `background:${col}` }, p.def.conn.toUpperCase()),
          h("div", { class: "nm" }, p.def.name, h("small", { class: cb && cb.mode !== "ok" ? "warn" : "" }, o ? `→ ${o.label}${cb && cb.mode !== "ok" ? " · " + e.note(cb) : ""}` : `${p.def.sig} · not patched`)),
          cb ? h("button", { class: "bad", onclick: () => { e.unplug(cb); this.toast("Cable removed"); } }, "Unplug") : h("button", { class: "act", onclick: () => this.go({ k: "pick", p, back: this.view }) }, "Patch ▸")));
      }
      b.append(box);
    }
  }

  private pick(p: Port, back: View) {
    const e = this.e, b = this.body;
    b.append(h("div", { class: "help" }, `Connecting ${p.label} (${p.def.conn.toUpperCase()}, ${p.def.sig}). Pick the other end:`));
    let n = 0;
    for (const d of e.devs) {
      const list = d.ports.filter(q => q.def.dir !== p.def.dir && e.check(p, q).ok); if (!list.length) continue;
      const box = h("div", { class: "grp" }, h("h4", {}, `${d.def.model} · ${d.def.name}`));
      for (const q of list) { n++; box.append(h("div", { class: "pr", onclick: () => { const r = e.plug(p, q); this.toast(r.ok ? "Connected: " + (r.msg || `${p.label} ↔ ${q.label}`) : r.msg); if (r.ok) this.go(back); } }, h("span", { class: "tag", style: `background:${cableColor(q)}` }, q.def.conn.toUpperCase()), h("div", { class: "nm" }, q.def.name, h("small", {}, q.def.sig)), h("span", {}, "＋"))); }
      b.append(box);
    }
    if (!n) b.append(h("div", { class: "help" }, "Nothing compatible and free: every matching socket is already in use."));
  }

  private cables() {
    const e = this.e, b = this.body;
    if (!e.cables.length) b.append(h("div", { class: "help" }, "No cables patched yet."));
    for (const cb of e.cables) b.append(h("div", { class: "pr" }, h("span", { class: "tag", style: `background:${cableColor(cb.a)}` }, cb.a.def.conn.toUpperCase()), h("div", { class: "nm" }, `${cb.a.label}`, h("small", { class: cb.mode !== "ok" ? "warn" : "" }, `→ ${cb.b.label}${cb.mode !== "ok" ? " · " + e.note(cb) : ""}`)), h("button", { class: "bad", onclick: () => e.unplug(cb) }, "Unplug")));
    if (e.cables.length) b.append(h("button", { class: "bad", onclick: () => { [...e.cables].forEach(c => e.unplug(c)); this.toast("All cables removed"); } }, "Unplug everything"));
  }

  private check() {
    const e = this.e, b = this.body;
    b.append(h("div", { class: "help" }, "Status of every device. Work down the chain: source → processor → amplifier → speakers."));
    const spk = e.dev("spk"), live = spk.ports.filter(p => p.cables.length).length;
    b.append(h("div", { class: "grp" }, h("h4", {}, "Result"), h("div", {}, `Speaker lines connected: ${live}/8. Picture ${e.screen() ? "reaching the cinema screen." : "not reaching the cinema screen."}`)));
    for (const d of e.devs) { const lines = d.def.info?.(d, e) ?? []; b.append(h("div", { class: "grp", onclick: () => this.go({ k: "dev", d, side: "front" }) }, h("h4", {}, this.dot(d), d.def.model + " · " + d.def.name), ...lines.map(s => h("div", {}, s)))); }
  }
}
