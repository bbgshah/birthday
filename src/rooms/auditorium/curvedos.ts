import * as THREE from "three";

// Native curved UI for the auditorium. The TV OS is a DOM iframe and can only be projected flat,
// so this draws its own interface on a canvas and wraps it around the cylinder panel itself.
type Hit = { id: string; x: number; y: number; w: number; h: number };
const W = 2304, H = 1024, K = .6, FONT = "-apple-system, 'SF Pro Display', Inter, system-ui, sans-serif";
const APPS = [
  { id: "wishes", n: "Wishes", e: "🎂", c: ["#ff6b81", "#ff2d6f"] },
  { id: "clock", n: "Clock", e: "🕒", c: ["#4facfe", "#0080ff"] },
  { id: "aurora", n: "Scenes", e: "🌌", c: ["#7f5af0", "#2cb67d"] },
  { id: "eq", n: "Equalizer", e: "🎚️", c: ["#f9a826", "#ff5e3a"] },
  { id: "flat", n: "TV Apps", e: "📺", c: ["#3b4252", "#5e6a82"] },
];

function rr(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

export function createCurvedOS(panel: THREE.Mesh, off: THREE.Material, o: { toggle?: () => void }) {
  const cv = document.createElement("canvas");
  // Drawn in 2304×1024 logical units on a 0.6× backing canvas: the texture upload is the main cost.
  cv.width = Math.round(W * K); cv.height = Math.round(H * K);
  const c = cv.getContext("2d")!;
  const tex = new THREE.CanvasTexture(cv);
  tex.encoding = THREE.sRGBEncoding;
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  // The panel is seen from inside, where u runs right-to-left: mirror it back.
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = -1; tex.offset.x = 1;
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, toneMapped: false });

  let settling = false, dirty = true, view = "home", hover = "", cx = -1, cy = -1, pcx = -1, pcy = -1, hits: Hit[] = [], variant = 0, last = 0, lastPick = 0, lt = 0;
  let active = false, locked = false, cam: THREE.Camera | null = null, mx = 0, my = 0, down: number[] | null = null;
  const hv: Record<string, number> = {};
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  type P = { x: number; y: number; vx: number; vy: number; r: number; h: number; a: number };
  const conf: P[] = [];
  const spawn = (n: number, up: boolean) => {
    for (let i = 0; i < n; i++) conf.push({
      x: Math.random() * W, y: up ? H * (.6 + Math.random() * .3) : Math.random() * H,
      vx: (Math.random() - .5) * (up ? 14 : 2), vy: up ? -8 - Math.random() * 14 : 2 + Math.random() * 4,
      r: 8 + Math.random() * 14, h: Math.random() * 360, a: Math.random() * 6,
    });
  };
  spawn(140, false);

  const text = (s: string, x: number, y: number, size: number, w = "600", al: CanvasTextAlign = "left", col: string | CanvasGradient = "#fff") => {
    c.font = `${w} ${size}px ${FONT}`; c.textAlign = al; c.fillStyle = col; c.fillText(s, x, y);
  };
  const hit = (id: string, x: number, y: number, w: number, h: number) => hits.push({ id, x, y, w, h });

  const pick = () => {
    cx = cy = -1; hover = "";
    if (!cam) return;
    ndc.set(locked ? 0 : (mx / innerWidth) * 2 - 1, locked ? 0 : 1 - (my / innerHeight) * 2);
    ray.setFromCamera(ndc, cam);
    const h = ray.intersectObject(panel)[0];
    if (!h || !h.uv) return;
    cx = (1 - h.uv.x) * W; cy = (1 - h.uv.y) * H;
    hover = hits.find(t => cx >= t.x && cx <= t.x + t.w && cy >= t.y && cy <= t.y + t.h)?.id ?? "";
  };

  const bc = document.createElement("canvas");
  bc.width = 112; bc.height = 51;
  const b = bc.getContext("2d")!;
  const bg = (t: number) => {
    b.fillStyle = "#04050b"; b.fillRect(0, 0, 112, 51);
    const hue = (t * 6 + variant * 80) % 360;
    for (let i = 0; i < 3; i++) {
      const x = 112 * (.15 + .35 * i + .08 * Math.sin(t * .3 + i)), y = 51 * (.5 + .25 * Math.cos(t * .25 + i * 2));
      const g = b.createRadialGradient(x, y, 0, x, y, 48);
      g.addColorStop(0, `hsla(${hue + i * 60},75%,50%,.38)`); g.addColorStop(1, "hsla(0,0%,0%,0)");
      b.fillStyle = g; b.fillRect(0, 0, 112, 51);
    }
    c.globalCompositeOperation = "source-over";
    c.drawImage(bc, 0, 0, W, H);
  };

  const pill = (id: string, x: number, y: number, w: number, h: number) => {
    hit(id, x, y, w, h);
    c.fillStyle = `rgba(255,255,255,${hover === id ? .3 : .14})`; rr(c, x, y, w, h, h / 2); c.fill();
  };

  const home = () => {
    settling = false;
    const d = new Date();
    text(d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }), 110, 230, 150, "700");
    text(d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }), 116, 295, 44, "500", "left", "rgba(255,255,255,.65)");
    pill("power", W - 206, 74, 112, 112);
    c.strokeStyle = "#fff"; c.lineWidth = 8; c.lineCap = "round";
    c.beginPath(); c.arc(W - 150, 132, 26, -Math.PI * .3, Math.PI * 1.3 + 0, false); c.stroke();
    c.beginPath(); c.moveTo(W - 150, 96); c.lineTo(W - 150, 130); c.stroke();
    const S = 300, G = 90, x0 = (W - (APPS.length * S + (APPS.length - 1) * G)) / 2, y0 = H / 2 - 120;
    APPS.forEach((a, i) => {
      const x = x0 + i * (S + G);
      hit(a.id, x, y0, S, S + 90);
      const to = hover === a.id ? 1 : 0, k = hv[a.id] = (hv[a.id] || 0) + (to - (hv[a.id] || 0)) * .25, s = 1 + .1 * k;
      if (Math.abs(to - k) > .01) settling = true;
      c.save(); c.translate(x + S / 2, y0 + S / 2); c.scale(s, s);
      const g = c.createLinearGradient(-S / 2, -S / 2, S / 2, S / 2);
      g.addColorStop(0, a.c[0]); g.addColorStop(1, a.c[1]);
      c.fillStyle = g; rr(c, -S / 2, -S / 2, S, S, 64); c.fill();
      if (k > .02) { c.lineWidth = 8; c.strokeStyle = `rgba(255,255,255,${k * .85})`; c.stroke(); }
      text(a.e, 0, 52, 150, "400", "center");
      c.restore();
      text(a.n, x + S / 2, y0 + S + 75, 40, hover === a.id ? "700" : "500", "center", hover === a.id ? "#fff" : "rgba(255,255,255,.7)");
    });
    text("Paina’s Birthday", W / 2, H - 70, 36, "500", "center", "rgba(255,255,255,.4)");
  };

  const app = (t: number, dt: number) => {
    pill("back", 70, 60, 300, 100);
    text("‹ Home", 220, 128, 46, "600", "center");
    if (view === "wishes") {
      for (const p of conf) {
        p.x += p.vx * dt * 60 * .5; p.y += p.vy * dt * 60 * .5; p.vy += .06 * dt * 60 * (p.vy < 3 ? 1 : 0); p.a += .08;
        if (p.y > H + 30) { p.y = -30; p.x = Math.random() * W; p.vx = (Math.random() - .5) * 2; p.vy = 2 + Math.random() * 4; }
        c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.fillStyle = `hsl(${p.h},90%,60%)`;
        c.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); c.restore();
      }
      if (conf.length > 260) conf.splice(0, conf.length - 260);
      const g = c.createLinearGradient(0, 0, W, 0);
      for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, `hsl(${(t * 40 + i * 70) % 360},95%,68%)`);
      text("Happy Birthday", W / 2, H / 2 + 80, 320, "800", "center", g);
      text("Make a wish 🎉  ·  click for more confetti", W / 2, H / 2 + 200, 60, "500", "center", "rgba(255,255,255,.7)");
    } else if (view === "clock") {
      const d = new Date();
      text(d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" }), W / 2, H / 2 + 120, 420, "200", "center");
      text(d.toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" }), W / 2, H / 2 + 230, 60, "500", "center", "rgba(255,255,255,.7)");
      c.fillStyle = "rgba(255,255,255,.15)"; rr(c, 200, H - 170, W - 400, 20, 10); c.fill();
      c.fillStyle = "#fff"; rr(c, 200, H - 170, Math.max(20, (W - 400) * ((d.getSeconds() + d.getMilliseconds() / 1000) / 60)), 20, 10); c.fill();
    } else if (view === "aurora") {
      c.globalCompositeOperation = "lighter";
      if (variant === 2) {
        for (let i = 0; i < 220; i++) {
          const z = ((t * .12 + i / 220) % 1), a = (i * 2.399) % (Math.PI * 2), r = z * z * W * .7;
          const x = W / 2 + Math.cos(a) * r, y = H / 2 + Math.sin(a) * r * .55;
          c.fillStyle = `rgba(255,255,255,${z})`; c.fillRect(x, y, 2 + z * 8, 2 + z * 8);
        }
      } else {
        for (let k = 0; k < 6; k++) {
          c.beginPath();
          for (let x = 0; x <= W; x += 32) {
            const y = H * (.3 + .09 * k) + 90 * Math.sin(x * .003 + t * .6 + k) + 60 * Math.sin(x * .007 - t * .4 + k * 2);
            x ? c.lineTo(x, y) : c.moveTo(x, y);
          }
          c.lineWidth = 150; c.lineJoin = "round"; c.strokeStyle = `hsla(${(variant ? 15 : 140) + k * 28},85%,55%,.2)`; c.stroke();
        }
      }
      c.globalCompositeOperation = "source-over";
      text("Click to change scene", W / 2, H - 70, 40, "500", "center", "rgba(255,255,255,.6)");
    } else if (view === "eq") {
      const n = 72, bw = (W - 240) / n;
      for (let i = 0; i < n; i++) {
        const h = 60 + H * .5 * Math.abs(Math.sin(t * 2 + i * .35) * Math.cos(t * 1.3 + i * .12));
        c.fillStyle = `hsl(${(i * 5 + t * 30) % 360},85%,60%)`; rr(c, 120 + i * bw + 4, H - 180 - h, bw - 8, h, 10); c.fill();
        c.globalAlpha = .18; rr(c, 120 + i * bw + 4, H - 170, bw - 8, h * .4, 10); c.fill(); c.globalAlpha = 1;
      }
    }
  };

  const draw = (t: number) => {
    const dt = Math.min(.1, t - lt); lt = t; hits = [];
    c.setTransform(K, 0, 0, K, 0, 0);
    bg(t);
    view === "home" ? home() : app(t, dt);
    if (cx >= 0) {
      c.lineWidth = 5; c.strokeStyle = "rgba(255,255,255,.9)";
      c.beginPath(); c.arc(cx, cy, hover ? 22 : 14, 0, 7); c.stroke();
    }
  };

  const click = () => {
    dirty = true;
    pick();
    if (!hover) return;
    if (hover === "power") return o.toggle?.();
    if (hover === "back") { view = "home"; return; }
    if (view === "home") {
      if (hover === "flat") os.flat = true; else { view = hover; if (view === "wishes") spawn(90, true); }
      return;
    }
    if (view === "aurora") variant = (variant + 1) % 3; else if (view === "wishes") spawn(90, true);
  };

  addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; }, { passive: true });
  addEventListener("pointerdown", e => { mx = e.clientX; my = e.clientY; down = [e.clientX, e.clientY]; });
  addEventListener("pointerup", e => {
    const d = down; down = null;
    if (!active || !d) return;
    if (!locked && Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 10) return;
    mx = e.clientX; my = e.clientY; click();
  });
  addEventListener("keydown", e => {
    if (e.code === "KeyC" && os.flat) os.flat = false;
    else if (e.code === "Backspace" && active && view !== "home") { view = "home"; dirty = true; }
  });

  // External picture (the studio's display processor): replaces the curved UI while a signal arrives.
  let fed: THREE.MeshBasicMaterial | null = null, fedTex: THREE.CanvasTexture | null = null;
  const os = {
    on: false,
    feed(src: HTMLCanvasElement | null) {
      if (!src) { if (fed) { fed = null; panel.material = os.on && !os.flat ? mat : off; dirty = true; } return; }
      if (!fedTex || fedTex.image !== src) {
        fedTex = new THREE.CanvasTexture(src); fedTex.encoding = THREE.sRGBEncoding; fedTex.generateMipmaps = false; fedTex.minFilter = THREE.LinearFilter;
        fedTex.wrapS = THREE.RepeatWrapping; fedTex.repeat.x = -1; fedTex.offset.x = 1;
        fed = new THREE.MeshBasicMaterial({ map: fedTex, side: THREE.BackSide, toneMapped: false });
      }
      fedTex.needsUpdate = true; panel.material = fed!;
    },
    // True while the flat TV OS (YouTube, Music…) is shown over the panel instead of the curved UI.
    flat: false,
    update(camera: THREE.Camera, power: boolean, inFront: boolean, lock: boolean, now: number) {
      cam = camera; locked = lock; os.on = power;
      if (fed) { active = false; panel.material = fed; return; }
      if (!power) { os.flat = false; view = "home"; active = false; panel.material = off; return; }
      panel.material = os.flat ? off : mat;
      const was = active;
      active = inFront && !os.flat;
      if (!active) return;
      if (!was) dirty = true;
      // Aim at ~15 Hz; redraw (and re-upload the texture, the costly part) only when something changed:
      // animated views and hover easing ~24 FPS, an idle home screen ~4 FPS.
      if (now - lastPick >= 66) {
        lastPick = now;
        const h = hover;
        pick();
        if (h !== hover || Math.hypot(cx - pcx, cy - pcy) > 4) { dirty = true; pcx = cx; pcy = cy; }
      }
      if (!dirty && now - last < (view !== "home" || settling ? 42 : 250)) return;
      last = now; dirty = false;
      draw(now / 1000); tex.needsUpdate = true;
    },
  };
  return os;
}
