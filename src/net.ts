import * as THREE from 'three';
import { receive, snapshot as ytState, startYouTubeSync, type YtMsg } from './yt-sync';
import { replay, startUiSync, type UiMsg } from './ui-sync';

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
type Cine = { demo?: boolean; paused: boolean; t: number; at: number };
type Pose = { id: string; n: string; x: number; y: number; z: number; ry: number };
type Msg = UiMsg | YtMsg | { k: 'state'; key: string; v: any } | { k: 'pose'; p: Pose } | { k: 'cine'; s: Cine } | { k: 'bye'; id: string };
const ROOM = 'bbg-birthday-party-of-six', MAX = 6;
// SHA-256 of the PIN. This only keeps casual visitors out: the site and its source are public.
const PIN_HASH = '184fb349ba346443919db20ea9b26701bbf38fe6dd7ef9673e0d312bc1a1bc0c';
const room = (window as any).Room;
const conns = new Set<DataConnection>();
const avatars = new Map<string, THREE.Group>();
let myName = '';
let peer: any, hosting = false, last: Cine | null = null;

const box = document.createElement('div');
box.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:2147483000;display:flex;gap:6px;align-items:center;font:13px system-ui;color:#fff;background:#151922cc;padding:6px 10px;border-radius:12px';
box.innerHTML = '<button type="button">Play with friends</button><input inputmode="numeric" maxlength="6" placeholder="6-digit PIN" aria-label="PIN" hidden style="width:9em;font-size:16px"><input maxlength="12" placeholder="Your name" aria-label="Your name" hidden style="width:9em;font-size:16px"><button type="button" data-join hidden>Join</button><span></span>';
document.body.append(box);
const status = (s: string) => { box.querySelector('span')!.textContent = s; };

function send(m: Msg, except?: DataConnection) {
  for (const c of conns) if (c !== except && c.open) void c.send(m);
}

function drop(id: string) {
  const a = avatars.get(id);
  if (!a) return;
  room.scene.remove(a);
  avatars.delete(id);
  a.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose();
      if (node.material instanceof THREE.Material) node.material.dispose();
    } else if (node instanceof THREE.Sprite) {
      node.material.map?.dispose();
      node.material.dispose();
    }
  });
}

const SHIRTS = [0xe84a6a, 0x3d8bfd, 0x2fbf71, 0xf5a524, 0x9b5de5, 0x14b8c4];
const paint = (color: number) => new THREE.MeshBasicMaterial({ color });

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) {
  const m = new THREE.Mesh(geo, paint(color));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

function nameTag(name: string) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 128;
  const c = cv.getContext('2d')!;
  c.font = '600 60px system-ui';
  const w = Math.min(500, c.measureText(name).width + 56);
  c.fillStyle = 'rgba(0,0,0,.65)';
  c.fillRect((512 - w) / 2, 16, w, 96);
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(name, 256, 66, 470);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv) }));
  tag.scale.set(.9, .225, 1);
  tag.position.y = 2.02;
  return tag;
}

function character(id: string, name: string) {
  const g = new THREE.Group();
  const shirt = SHIRTS[[...id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % SHIRTS.length];
  const skin = 0xe0ac7e;
  part(g, new THREE.CapsuleGeometry(.2, .34, 4, 10), shirt, 0, 1.12);
  part(g, new THREE.SphereGeometry(.17, 16, 12), skin, 0, 1.63);
  part(g, new THREE.SphereGeometry(.18, 16, 8, 0, Math.PI * 2, 0, Math.PI * .42), 0x2b1b12, 0, 1.65);
  for (const x of [-.06, .06]) part(g, new THREE.SphereGeometry(.022, 8, 6), 0x111111, x, 1.65, -.16);
  // Limbs pivot at the shoulder and hip so they can swing.
  const limbs = [[-.27, 1.36, .5, shirt], [.27, 1.36, .5, shirt], [-.11, .82, .7, 0x283044], [.11, .82, .7, 0x283044]].map(([x, y, len, color]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    part(pivot, new THREE.CapsuleGeometry(.07, len, 4, 8), color, 0, -len / 2 - .03);
    g.add(pivot);
    return pivot;
  });
  g.add(nameTag(name));
  g.userData = { limbs, step: 0 };
  return g;
}

function pose(p: Pose) {
  let a = avatars.get(p.id);
  const fresh = !a;
  if (!a) {
    a = character(p.id, p.n);
    avatars.set(p.id, a);
    room.scene.add(a);
  }
  const moved = fresh ? 0 : Math.hypot(p.x - a.position.x, p.z - a.position.z);
  a.userData.step += moved * 5;
  const swing = moved > .01 ? Math.sin(a.userData.step) * .6 : 0;
  (a.userData.limbs as THREE.Group[]).forEach((l, i) => { l.rotation.x = i === 0 || i === 3 ? swing : -swing; });
  a.position.set(p.x, p.y - 1.6, p.z);
  a.rotation.y = p.ry;
}

const cinema = () => (window as any).Cinema as { video: HTMLVideoElement; controls: HTMLElement; active(): boolean } | undefined;
const snapshot = (): Cine => { const c = cinema()!; return { paused: c.video.paused, t: c.video.currentTime, at: Date.now() }; };
const target = (s: Cine) => s.t + (s.paused ? 0 : (Date.now() - s.at) / 1000);

function apply() {
  const c = cinema(), s = last;
  if (!c || !s) return;
  if (s.demo || !c.active()) return;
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

// Shared state is compared a few times a second; only changes are sent.
// Doors and the lift register themselves on window.SyncShared.
const shared: Record<string, { get(): any; set(v: any): boolean | void }> = {
  ...(window as any).SyncShared,
  house: {
    get: () => ({ ...room.state }),
    set: v => { Object.assign(room.state, v); room.refresh(); },
  },
  studio: {
    get: () => {
      const e = (window as any).StudioEngine;
      return e && { s: Object.fromEntries(e.devs.map((d: any) => [d.def.id, d.def.id === 'ms' ? { pwr: d.st.pwr, loop: d.st.loop } : d.st])), c: e.cables.map((c: any) => c.a.key + '>' + c.b.key).sort() };
    },
    set: v => {
      const e = (window as any).StudioEngine;
      for (const c of [...e.cables]) if (!v.c.includes(c.a.key + '>' + c.b.key)) e.unplug(c);
      const port = (key: string) => { const [d, p] = key.split('.'); return e.port(e.dev(d), p); };
      const have = new Set(e.cables.map((c: any) => c.a.key + '>' + c.b.key));
      for (const k of v.c as string[]) if (!have.has(k)) { const [a, b] = k.split('>'); e.plug(port(a), port(b)); }
      for (const d of e.devs) for (const [id, n] of Object.entries(v.s[d.def.id] ?? {})) if (!(d.def.id === 'ms' && id === 'play') && d.st[id] !== n) e.set(d, id, n);
    },
  },
};
const known: Record<string, string> = {}, pending: Record<string, any> = {};
function syncShared() {
  if (!conns.size) return;
  for (const key in shared) {
    const channel = shared[key];
    const state = channel.get();
    if (!state) continue;
    if (key in pending) {
      if (channel.set(pending[key]) === false) continue;
      delete pending[key];
      known[key] = JSON.stringify(channel.get());
      continue;
    }
    const now = JSON.stringify(state), before = known[key];
    known[key] = now;
    // The first reading is only a baseline, so a newcomer never overwrites the room.
    if (before !== undefined && before !== now) send({ k: 'state', key, v: state });
  }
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
    if (el.matches('[data-play=video]') && wasPaused && last && !last.paused) apply();
    else if (el.matches('[data-play=video]')) publish();
  });
  c.controls.addEventListener('input', e => { if (peer && (e.target as HTMLElement).matches('[data-seek]') && c.controls.querySelector('[data-play=video]')) publish(); });
  c.video.addEventListener('loadeddata', () => { if (!hosting) apply(); });
}

function wire(c: DataConnection) {
  const owner = peer;
  const timer = hosting ? 0 : window.setTimeout(() => { if (joined && peer === owner && !c.open) retry(); }, 8000);
  c.on('open', () => {
    clearTimeout(timer);
    if (!joined || peer !== owner) { c.close(); return; }
    if (hosting && conns.size >= MAX - 1) { c.close(); return; }
    conns.add(c);
    if (hosting) for (const m of ytState()) void c.send(m);
    if (hosting) for (const [key, channel] of Object.entries(shared)) {
      const v = channel.get();
      if (!v) continue;
      if (conns.size === 1) known[key] = JSON.stringify(v);
      void c.send({ k: 'state', key, v });
    }
    status(hosting ? `Friends ${conns.size + 1}/${MAX}` : 'Joined');
    if (hosting && cinema()?.active()) void c.send({ k: 'cine', s: snapshot() });
  });
  c.on('data', (d: any) => {
    if (!conns.has(c)) return;
    const m = d as Msg;
    if (m.k === 'pose') pose(m.p);
    else if (m.k === 'bye') drop(m.id);
    else if (m.k === 'state') pending[m.key] = m.v;
    else if (m.k === 'yid' || m.k === 'yt') receive(m);
    else if (m.k === 'ui') replay(m);
    else { m.s.at = Date.now(); last = m.s; apply(); }
    if (hosting) send(m, c);
  });
  c.on('close', () => {
    if (!conns.delete(c)) return;
    drop(c.peer);
    if (hosting) { send({ k: 'bye', id: c.peer }); status(`Friends ${conns.size + 1}/${MAX}`); }
    else retry();
  });
}

let joined = false, again = 0, joinAttempt = 0;
let partyTimers: number[] = [];
let stopYouTube: (() => void) | undefined;
let stopUi: (() => void) | undefined;
const direction = new THREE.Vector3();

function resetShared() {
  for (const key of Object.keys(known)) delete known[key];
  for (const key of Object.keys(pending)) delete pending[key];
  last = null;
}

function tickPose() {
  if (!peer?.id || !conns.size) return;
  const cam = room.camera;
  cam.getWorldDirection(direction);
  send({ k: 'pose', p: { id: peer.id, n: myName, x: cam.position.x, y: cam.position.y, z: cam.position.z, ry: Math.atan2(-direction.x, -direction.z) } });
}

function startPartySync() {
  partyTimers = [window.setInterval(syncShared, 300), window.setInterval(tickPose, 100)];
  stopYouTube = startYouTubeSync(send);
  stopUi = startUiSync(send);
}

function stopPartySync() {
  partyTimers.forEach(clearInterval);
  partyTimers = [];
  stopYouTube?.();
  stopYouTube = undefined;
  stopUi?.();
  stopUi = undefined;
  resetShared();
}
async function start() {
  if (joined) return;
  joined = true;
  const attempt = ++joinAttempt;
  form(false);
  status('Connecting…');
  try {
    if (!Peer) await loadPeer();
  } catch {
    if (attempt === joinAttempt) { leave(); status('Could not load. Try again.'); }
    return;
  }
  if (!joined || attempt !== joinAttempt) return;
  startPartySync();
  // The first player in takes the fixed room id and hosts; everyone after joins.
  open(true);
}

function open(asHost: boolean) {
  hosting = asHost;
  const p = peer = asHost ? new Peer(ROOM) : new Peer();
  p.on('open', () => {
    if (p !== peer || !joined) return;
    if (asHost) status(`Friends 1/${MAX}`);
    else wire(p.connect(ROOM, { reliable: true }));
  });
  if (asHost) p.on('connection', wire);
  p.on('error', (e: any) => {
    if (p !== peer || !joined) return;
    if (asHost && e.type === 'unavailable-id') { p.destroy(); open(false); }
    else if (e.type === 'peer-unavailable') retry();
    else retry();
  });
}

// If the host leaves, one of the remaining players takes over.
function retry() {
  if (!joined) return;
  clearTimeout(again);
  status('Reconnecting…');
  const previous = peer;
  peer = undefined;
  conns.clear();
  previous?.destroy();
  resetShared();
  [...avatars.keys()].forEach(drop);
  again = window.setTimeout(() => open(true), 500 + Math.random() * 2500);
}

hookCinema();
const button = box.querySelector('button')!, pin = box.querySelector('input')!;
const nameInput = box.querySelectorAll('input')[1], join = box.querySelector<HTMLButtonElement>('[data-join]')!;
const exit = document.createElement('button');
exit.type = 'button'; exit.textContent = 'Leave';
box.append(exit);

// The PIN and name are remembered on this device for the next visit.
const KEY = 'birthday-party';
const matches = async (value: string) => {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('') === PIN_HASH;
};
let saved: { pin: string; name: string } | null = null;
try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* storage unavailable */ }
const remember = (v: typeof saved) => {
  saved = v;
  try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
};

function form(open: boolean) {
  button.hidden = open || joined;
  exit.hidden = !joined;
  pin.hidden = true;
  nameInput.hidden = join.hidden = !open;
}

function leave() {
  joined = false;
  joinAttempt++;
  stopPartySync();
  clearTimeout(again);
  conns.clear();
  [...avatars.keys()].forEach(drop);
  peer?.destroy();
  peer = undefined;
  form(false);
  status('');
}

async function rejoin() {
  if (!saved || !(await matches(saved.pin))) return false;
  myName = saved.name;
  void start();
  return true;
}

button.onclick = async () => {
  if (await rejoin()) return;
  button.hidden = true; pin.hidden = false; pin.value = ''; pin.focus();
};
exit.onclick = leave;
pin.addEventListener('keydown', e => e.stopPropagation());
let entered = '';
pin.oninput = async () => {
  if (pin.value.length < 6) { status(''); return; }
  entered = pin.value;
  if (!(await matches(entered))) { pin.value = ''; status('Wrong PIN'); return; }
  status('');
  form(true);
  nameInput.focus();
};
function enter() {
  const name = nameInput.value.trim();
  if (!name) return;
  remember({ pin: entered, name });
  myName = name;
  void start();
}
join.onclick = enter;
nameInput.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') enter(); });
form(false);

// "Continue" brings you back in automatically; "Start new" forgets the saved PIN and name.
document.querySelector('#cCont')?.addEventListener('click', () => void rejoin());
document.querySelector('#cNew')?.addEventListener('click', () => { leave(); remember(null); });
// iPhones drop connections in the background.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && joined && peer && (peer.destroyed || peer.disconnected || (!hosting && !conns.size))) retry();
});

// Appears at the first selection screen and stays, so anyone can join or leave later.
const screens = [...document.querySelectorAll('#sv, #s3')];
let reached = false;
const place = () => { reached ||= screens.some(x => x.classList.contains('on')); box.style.display = reached ? 'flex' : 'none'; };
screens.forEach(x => new MutationObserver(place).observe(x, { attributes: true, attributeFilter: ['class'] }));
place();
