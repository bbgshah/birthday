import type { DriveMovie } from "./rooms/auditorium/drive/library";
import * as THREE from 'three';
import { receive, snapshot as ytState, startYouTubeSync, type YtMsg } from './yt-sync';
import { replay, startUiSync, type UiMsg } from './ui-sync';
import { createAvatar, disposeAvatar, moveAvatar, stepAvatar, type Pose } from './party-avatars';

// Load PeerJS asynchronously so signaling never blocks the mansion.
type DataConnection = any;
let Peer: any;
const loadPeer = async () => {
  Peer = (await import('peerjs')).Peer;
};
// Metered TURN relay for players whose networks block a direct link. These values are public in the built game.
const relay = (urls: string) => ({ urls, username: '98cdae8fc4fd091f69a29636', credential: 'pPKLqCVy/W4qa+sJ' });
const PEER_OPTIONS = { config: { iceServers: [
  { urls: 'stun:stun.relay.metered.ca:80' },
  relay('turn:global.relay.metered.ca:80'),
  relay('turn:global.relay.metered.ca:80?transport=tcp'),
  relay('turn:global.relay.metered.ca:443'),
  relay('turns:global.relay.metered.ca:443?transport=tcp'),
] } };
type Cine = { drive?: DriveMovie; demo?: boolean; transmitting?: boolean; paused: boolean; t: number; at: number };
type Msg = UiMsg | YtMsg | { k: 'state'; key: string; v: any } | { k: 'pose'; p: Pose } | { k: 'hello'; id: string; name: string } | { k: 'cine'; s: Cine } | { k: 'bye'; id: string };
const ROOM = 'bbg-birthday-party-of-six', MAX = 6;
const room = () => (window as any).Room;
const conns = new Set<DataConnection>();
const avatars = new Map<string, ReturnType<typeof createAvatar>>();
const members = new Map<string, string>();
let myName = '';
let peer: any, hosting = false, last: Cine | null = null;
(window as Window & { isCinemaPartyHost?: () => boolean }).isCinemaPartyHost = () => hosting && Boolean(peer?.open);

const partyDialog = document.querySelector<HTMLDialogElement>('.party-dialog')!;
const partyStatus = partyDialog.querySelector<HTMLElement>('[data-party-status]')!;
const status = (text: string) => { partyStatus.textContent = text; };
const notices = document.querySelector<HTMLElement>("#party-notices")!;
function notice(text: string) {
  const item = document.createElement("div");
  item.textContent = text;
  while (notices.childElementCount >= 3) notices.firstElementChild?.remove();
  notices.append(item);
  window.setTimeout(() => item.remove(), 4000);
}

function send(m: Msg, except?: DataConnection) {
  for (const c of conns) if (c !== except && c.open) void c.send(m);
}

function trackMember(id: string, name: string) {
  const displayName = typeof name === "string" ? name.trim().slice(0, 16) : "";
  if (!id || id === peer?.id || !displayName || members.has(id)) return;
  members.set(id, displayName);
  notice(displayName + " joined");
}

function drop(id: string, announce = true) {
  const name = members.get(id);
  if (name && announce) notice(name + " left");
  members.delete(id);
  const avatar = avatars.get(id);
  if (!avatar) return;
  disposeAvatar(avatar);
  avatars.delete(id);
}

function clearPlayers() {
  for (const avatar of avatars.values()) disposeAvatar(avatar);
  avatars.clear();
  members.clear();
}

function pose(p: Pose) {
  if (!p || p.id === peer?.id || ![p.x, p.y, p.z, p.ry].every(Number.isFinite)) return;
  trackMember(p.id, p.n);
  const game = room();
  const name = members.get(p.id);
  if (!game || !name) return;
  let avatar = avatars.get(p.id);
  if (!avatar) {
    avatar = createAvatar({ ...p, n: name });
    avatars.set(p.id, avatar);
    game.scene.add(avatar.model);
  } else moveAvatar(avatar, p);
}

(window as Window & { updatePartyAvatars?: (dt: number) => void }).updatePartyAvatars = dt => {
  for (const avatar of avatars.values()) stepAvatar(avatar, dt);
};

const cinema = () => (window as any).Cinema as {
  video: HTMLVideoElement; controls: HTMLElement; active(): boolean; transmitting(): boolean;
  output(on: boolean): void; drive(): DriveMovie | undefined; useSharedDrive(movie: DriveMovie): boolean; clearSharedDrive(): void;
} | undefined;
const snapshot = (): Cine => {
  const c = cinema()!, transmitting = c.transmitting();
  return { transmitting, drive: hosting && transmitting ? c.drive() : undefined,
    paused: c.video.paused, t: c.video.currentTime, at: Date.now() };
};
const target = (s: Cine) => s.t + (s.paused ? 0 : (Date.now() - s.at) / 1000);

function apply() {
  const c = cinema(), s = last;
  if (!c || !s) return;
  if (!hosting) {
    if (s.drive && !c.useSharedDrive(s.drive)) return;
    if (!s.drive) c.clearSharedDrive();
  }
  if (s.demo || !c.active()) return;
  const v = c.video;
  if (!v.src) return;
  const go = () => {
    if (last !== s || !c.active()) return;
    if (s.transmitting !== undefined && c.transmitting() !== s.transmitting) c.output(s.transmitting);
    const position = Math.max(0,Math.min(Number.isFinite(v.duration) ? v.duration : Infinity,target(s)));
    if (Number.isFinite(position) && Math.abs(v.currentTime-position) > .7) v.currentTime = position;
    if (s.paused) v.pause(); else void v.play().catch(() => status('Tap Play on the cinema screen'));
  };
  if (v.readyState) go(); else v.addEventListener('loadedmetadata', go, { once: true });
}

function publish() {
  const c = cinema();
  if (!c || (!hosting && (last?.drive || c.drive()))) return;
  // Stamp times on receipt, so differing device clocks do not matter.
  last = snapshot();
  send({ k: 'cine', s: last });
}

// Shared state is compared a few times a second; only changes are sent.
// Doors and the lift register themselves on window.SyncShared.
const shared: Record<string, { get(): any; set(v: any): boolean | void }> = {
  house: {
    get: () => room()?.state,
    set: v => {
      const game = room();
      if (!game) return false;
      Object.assign(game.state, v);
      game.refresh();
    },
  },
  studio: {
    get: () => {
      const e = (window as any).StudioEngine;
      return e && { s: Object.fromEntries(e.devs.map((d: any) => [d.def.id, d.def.id === 'ms' ? { pwr: d.st.pwr, loop: d.st.loop } : d.st])), c: e.cables.map((c: any) => c.a.key + '>' + c.b.key).sort() };
    },
    set: v => {
      const e = (window as any).StudioEngine;
      if (!e) return false;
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

let cinemaHooked = false;
function hookRoom() {
  Object.assign(shared, (window as any).SyncShared);
  if (hosting && conns.size) for (const [key, channel] of Object.entries(shared)) {
    const value = channel.get();
    if (!value) continue;
    known[key] = JSON.stringify(value);
    send({ k: "state", key, v: value });
  }
  const c = cinema();
  if (!c || cinemaHooked) return;
  cinemaHooked = true;
  let wasPaused = true;
  c.controls.addEventListener('click', () => { wasPaused = c.video.paused; }, true);
  c.controls.addEventListener('click', e => {
    const el = e.target as HTMLElement;
    if (!peer) return;
    // A blocked or lagging guest catches up instead of rewinding everyone.
    if (el.matches('[data-play=video]') && wasPaused && last && !last.paused) apply();
    else if (el.matches('[data-play=video],[data-preview-mode],[data-transmit]') && c.active()) publish();
  });
  c.controls.addEventListener('input', e => { if (peer && (e.target as HTMLElement).matches('[data-seek]') && c.controls.querySelector('[data-play=video]')) publish(); });
  c.controls.addEventListener("cinema-drive-state", () => { if (hosting) publish(); });
  for (const event of ["play","pause","seeked","ended"])
    c.video.addEventListener(event, () => { if (hosting && c.drive() && c.transmitting()) publish(); });
  c.video.addEventListener('loadeddata', () => { if (!hosting) apply(); });
}

function wire(c: DataConnection) {
  const owner = peer;
  const timer = hosting ? 0 : window.setTimeout(() => { if (peer === owner && !c.open) retry(); }, 20000);
  c.on('open', () => {
    clearTimeout(timer);
    if (peer !== owner) { c.close(); return; }
    if (hosting && conns.size >= MAX - 1) { c.close(); return; }
    conns.add(c);
    if (peer?.id) void c.send({ k: "hello", id: peer.id, name: myName });
    if (hosting) for (const [id, name] of members) void c.send({ k: "hello", id, name });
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
    else if (m.k === 'hello') trackMember(m.id, m.name);
    else if (m.k === 'bye') drop(m.id);
    else if (m.k === 'state') pending[m.key] = m.v;
    else if (m.k === 'yid' || m.k === 'yt') receive(m);
    else if (m.k === 'ui') replay(m);
    else if (m.k === 'cine') {
      if (!m.s || typeof m.s.paused !== "boolean" || !Number.isFinite(m.s.t)) return;
      if (hosting && (m.s.drive || cinema()?.drive())) return;
      m.s.at = Date.now(); last = m.s; apply();
    }
    if (hosting) send(m, c);
  });
  c.on('close', () => {
    if (!conns.delete(c)) return;
    drop(c.peer);
    if (hosting) { send({ k: 'bye', id: c.peer }); status(`Friends ${conns.size + 1}/${MAX}`); }
    else retry();
  });
}

let again = 0;
const direction = new THREE.Vector3();

function resetShared() {
  for (const key of Object.keys(known)) delete known[key];
  for (const key of Object.keys(pending)) delete pending[key];
  last = null;
  cinema()?.clearSharedDrive();
}

function tickPose() {
  if (!peer?.id || !conns.size) return;
  const cam = room()?.camera;
  if (!cam) return;
  cam.getWorldDirection(direction);
  send({ k: 'pose', p: { id: peer.id, n: myName, x: cam.position.x, y: cam.position.y, z: cam.position.z, ry: Math.atan2(-direction.x, -direction.z) } });
}

export function startParty(name: string) {
  myName = name;
  partyDialog.querySelector('[data-party-name]')!.textContent = name;
  window.setInterval(syncShared, 300);
  window.setInterval(tickPose, 100);
  startYouTubeSync(send);
  startUiSync(send);
  void connect();
}

async function connect() {
  status('Connecting…');
  try {
    if (!Peer) await loadPeer();
    // The first player takes the room ID. Subsequent players connect to that host.
    open(true);
  } catch {
    status('Party connection unavailable. Retrying…');
    again = window.setTimeout(() => void connect(), 5000);
  }
}

function open(asHost: boolean) {
  hosting = asHost;
  const p = peer = asHost ? new Peer(ROOM, PEER_OPTIONS) : new Peer(PEER_OPTIONS);
  p.on('open', () => {
    if (p !== peer) return;
    if (asHost) status(`Friends 1/${MAX}`);
    else wire(p.connect(ROOM, { reliable: true }));
  });
  if (asHost) p.on('connection', wire);
  // Without the signaling server nobody new can reach this player.
  p.on('disconnected', () => { if (p === peer && !p.destroyed) p.reconnect(); });
  p.on('error', (e: any) => {
    if (p !== peer) return;
    if (asHost && e.type === 'unavailable-id') { p.destroy(); open(false); }
    else retry();
  });
}

// If the host leaves, one of the remaining players takes over.
function retry() {
  clearTimeout(again);
  status('Reconnecting…');
  const previous = peer;
  peer = undefined;
  conns.clear();
  previous?.destroy();
  resetShared();
  clearPlayers();
  again = window.setTimeout(() => open(true), 500 + Math.random() * 2500);
}

hookRoom();
window.addEventListener("mansion:room-ready", hookRoom);
partyDialog.addEventListener('keydown', event => event.stopPropagation());
window.addEventListener('mansion:party-settings', () => {
  if (!partyDialog.open) partyDialog.showModal();
});

// iPhones drop connections in the background.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && peer && (peer.destroyed || peer.disconnected || (!hosting && !conns.size))) retry();
});
