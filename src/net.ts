import * as THREE from 'three';

// PeerJS is loaded from a pinned CDN build only when someone hosts or joins.
type DataConnection = any;
let Peer: any;
const loadPeer = () => new Promise<void>((ok, fail) => {
  const el = document.createElement('script');
  el.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
  el.onload = () => { Peer = (window as any).Peer; ok(); };
  el.onerror = () => fail(new Error('load'));
  document.head.append(el);
});
type Cine = { demo: boolean; paused: boolean; t: number; at: number };
type Pose = { id: string; x: number; y: number; z: number; ry: number };
type Msg = { k: 'pose'; p: Pose } | { k: 'cine'; s: Cine } | { k: 'bye'; id: string };
const PREFIX = 'bbg-birthday-', MAX = 6;
const room = (window as any).Room;
const conns = new Set<DataConnection>();
const avatars = new Map<string, THREE.Mesh>();
let peer: any, hosting = false, last: Cine | null = null;

const box = document.createElement('div');
box.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:2147483000;display:flex;gap:6px;align-items:center;font:13px system-ui;color:#fff;background:#151922cc;padding:6px 10px;border-radius:12px';
box.innerHTML = '<button data-h>Host</button><button data-j>Join</button><span></span>';
document.body.append(box);
const status = (s: string) => { box.querySelector('span')!.textContent = s; };

function send(m: Msg, except?: DataConnection) {
  for (const c of conns) if (c !== except && c.open) void c.send(m);
}

function drop(id: string) {
  const a = avatars.get(id);
  if (a) { room.scene.remove(a); avatars.delete(id); }
}

function pose(p: Pose) {
  let a = avatars.get(p.id);
  if (!a) {
    a = new THREE.Mesh(new THREE.CapsuleGeometry(.22, .8, 4, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(Math.random(), .6, .6) }));
    const nose = new THREE.Mesh(new THREE.BoxGeometry(.24, .09, .1), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    nose.position.set(0, .4, -.22);
    a.add(nose);
    avatars.set(p.id, a);
    room.scene.add(a);
  }
  a.position.set(p.x, p.y - .85, p.z);
  a.rotation.y = p.ry;
}

const cinema = () => (window as any).Cinema as { video: HTMLVideoElement; demo(): void; isDemo(): boolean; controls: HTMLElement } | undefined;
const snapshot = (): Cine => { const c = cinema()!; return { demo: c.isDemo(), paused: c.video.paused, t: c.video.currentTime, at: Date.now() }; };
const target = (s: Cine) => s.t + (s.paused ? 0 : (Date.now() - s.at) / 1000);

function apply() {
  const c = cinema(), s = last;
  if (!c || !s) return;
  if (s.demo && !c.isDemo()) c.demo();
  const v = c.video;
  if (!v.src) return;
  const go = () => {
    if (last !== s) return;
    if (Math.abs(v.currentTime - target(s)) > .7) v.currentTime = target(s);
    if (s.paused) v.pause(); else void v.play().catch(() => status('Tap Play on the cinema screen'));
  };
  if (v.readyState) go(); else v.addEventListener('loadedmetadata', go, { once: true });
}

function publish() {
  // Stamp times on receipt, so differing device clocks do not matter.
  last = snapshot();
  send({ k: 'cine', s: last });
}

function hookCinema() {
  const c = cinema();
  if (!c) return;
  let wasPaused = true;
  c.controls.addEventListener('click', () => { wasPaused = c.video.paused; }, true);
  c.controls.addEventListener('click', e => {
    const el = e.target as HTMLElement;
    if (!peer) return;
    // A blocked or lagging guest catches up instead of rewinding everyone.
    if (el.matches('[data-play]') && wasPaused && last && !last.paused) apply();
    else if (el.matches('[data-play],[data-demo]')) publish();
  });
  c.controls.addEventListener('input', e => { if (peer && (e.target as HTMLInputElement).type === 'range') publish(); });
  c.video.addEventListener('loadeddata', () => { if (!hosting) apply(); });
}

function wire(c: DataConnection) {
  c.on('open', () => {
    if (hosting && conns.size >= MAX - 1) { c.close(); return; }
    conns.add(c);
    status(hosting ? `${box.dataset.code} · ${conns.size + 1}/${MAX}` : 'Connected');
    if (hosting && cinema()?.video.src) void c.send({ k: 'cine', s: snapshot() });
  });
  c.on('data', (d: any) => {
    const m = d as Msg;
    if (m.k === 'pose') pose(m.p);
    else if (m.k === 'bye') drop(m.id);
    else { m.s.at = Date.now(); last = m.s; apply(); }
    if (hosting) send(m, c);
  });
  c.on('close', () => {
    if (!conns.delete(c)) return;
    drop(c.peer);
    if (hosting) { send({ k: 'bye', id: c.peer }); status(`${box.dataset.code} · ${conns.size + 1}/${MAX}`); }
    else { [...avatars.keys()].forEach(drop); status('Host left'); }
  });
}

async function start(code: string, asHost: boolean) {
  hosting = asHost;
  box.dataset.code = code;
  box.querySelectorAll('button').forEach(b => b.remove());
  status('Connecting…');
  try { await loadPeer(); } catch { status('Could not load. Reload to retry.'); return; }
  peer = asHost ? new Peer(PREFIX + code) : new Peer();
  peer.on('open', () => {
    if (asHost) status(`${code} · 1/${MAX}`);
    else wire(peer.connect(PREFIX + code, { reliable: true }));
  });
  if (asHost) peer.on('connection', wire);
  peer.on('error', (e: any) => status(`Error: ${e.type}. Reload to retry.`));
  setInterval(() => {
    const cam = room.camera, d = cam.getWorldDirection(new THREE.Vector3());
    if (peer?.id) send({ k: 'pose', p: { id: peer.id, x: cam.position.x, y: cam.position.y, z: cam.position.z, ry: Math.atan2(-d.x, -d.z) } });
  }, 100);
}

hookCinema();
box.querySelector<HTMLButtonElement>('[data-h]')!.onclick = () => start(Math.random().toString(36).slice(2, 7).toUpperCase(), true);
box.querySelector<HTMLButtonElement>('[data-j]')!.onclick = () => {
  const code = prompt('Room code')?.trim().toUpperCase();
  if (code) start(code, false);
};
