// Keeps the TV YouTube players on the same video, position and play state.
type Source = { get(): string; set(id: string): boolean | void; frame(): HTMLIFrameElement | null };
type Play = { id: string; paused: boolean; t: number; at: number };
export type YtMsg = { k: 'yid'; key: string; id: string } | { k: 'yt'; key: string; s: Play };

const KEYS = ['tv'];
const source = (key: string): Source | undefined => key === 'tv' ? (window as any).SyncTV : undefined;
const ids: Record<string, string> = {}, wanted: Record<string, string> = {}, remote: Record<string, Play> = {};
const local: Record<string, { frame: HTMLIFrameElement; last?: Play }> = {};
let emit: (m: YtMsg) => void = () => {};

const post = (f: HTMLIFrameElement, data: object) => f.contentWindow?.postMessage(JSON.stringify(data), 'https://www.youtube.com');
const target = (s: Play) => s.t + (s.paused ? 0 : (Date.now() - s.at) / 1000);

function apply(key: string) {
  const l = local[key], r = remote[key];
  if (!l?.last || !r || r.id !== ids[key]) return;
  const t = target(r);
  post(l.frame, { event: 'command', func: 'seekTo', args: [t, true] });
  post(l.frame, { event: 'command', func: r.paused ? 'pauseVideo' : 'playVideo', args: [] });
  l.last = { id: r.id, paused: r.paused, t, at: Date.now() };
}

window.addEventListener('message', e => {
  if (e.origin !== 'https://www.youtube.com') return;
  const key = KEYS.find(k => local[k]?.frame.contentWindow === e.source);
  if (!key) return;
  let info: any;
  try { info = JSON.parse(e.data).info; } catch { return; }
  const l = local[key], prev = l.last;
  const state = info?.playerState ?? (prev ? (prev.paused ? 2 : 1) : undefined);
  if (typeof info?.currentTime !== 'number' || (state !== 1 && state !== 2)) return;
  const now: Play = { id: ids[key], paused: state === 2, t: info.currentTime, at: Date.now() };
  l.last = now;
  // A freshly loaded player catches up with the room instead of rewinding it.
  if (!prev) { apply(key); return; }
  const jumped = Math.abs(now.t - prev.t) > 3 && Math.abs(now.t - target({ ...prev, at: prev.at })) > 3;
  if (now.paused !== prev.paused || jumped) { remote[key] = now; emit({ k: 'yt', key, s: now }); }
});

export function receive(m: YtMsg) {
  if (!KEYS.includes(m.key)) return;
  if (m.k === 'yid') { wanted[m.key] = m.id; delete remote[m.key]; return; }
  m.s.at = Date.now();
  remote[m.key] = m.s;
  apply(m.key);
}

export function snapshot(): YtMsg[] {
  return KEYS.flatMap(key => {
    const id = source(key)?.get();
    if (!id) return [];
    const s = local[key]?.last ?? remote[key];
    const list: YtMsg[] = [{ k: 'yid', key, id }];
    if (s) list.push({ k: 'yt', key, s: { ...s, t: target(s) } });
    return list;
  });
}

export function startYouTubeSync(send: (m: YtMsg) => void) {
  emit = send;
  setInterval(() => {
    for (const key of KEYS) {
      const src = source(key);
      if (!src) continue;
      if (key in wanted) {
        if (src.set(wanted[key]) === false) continue;
        ids[key] = wanted[key];
        delete wanted[key];
      }
      const id = src.get();
      if (ids[key] !== undefined && ids[key] !== id) { delete remote[key]; emit({ k: 'yid', key, id }); }
      ids[key] = id;
      const frame = src.frame();
      if (!frame) { delete local[key]; continue; }
      if (local[key]?.frame !== frame) local[key] = { frame };
      post(frame, { event: 'listening' });
    }
  }, 500);
}
