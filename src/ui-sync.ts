// Replays taps and typing on the TV and PC screens for everyone else.
import { validUiPacket } from "./party-wire.ts";
export type UiMsg = { k: 'ui'; root: string; path: number[]; tag: string; type: 'click' | 'input'; v?: string };

const roots: Record<string, () => Element | null | undefined> = {
  tv: () => (window as any).SyncTVDoc?.body,
  pc: () => document.querySelector('#win'),
};
const hooked = new WeakSet<Element>();
let sendUi: ((m: UiMsg) => void) | undefined;

export function startUiSync(send: (m: UiMsg) => void) {
  sendUi = send;
  const timer = window.setInterval(() => {
    for (const [root, find] of Object.entries(roots)) {
      const top = find();
      if (!top || hooked.has(top)) continue;
      hooked.add(top);
      for (const type of ['click', 'input'] as const) {
        top.addEventListener(type, e => {
          // Replayed events are untrusted, so they are never echoed back.
          if (!sendUi || !e.isTrusted) return;
          if (root==="pc" && top.getAttribute("data-s")!=="dsk") return;
          let el = e.target as Element;
          const tag = el.tagName, v = (el as HTMLInputElement).value;
          if (el.matches('input[type=file],input[type=password],input[type=hidden]')) return;
          const path: number[] = [];
          while (el !== top && el.parentElement) {
            path.unshift([...el.parentElement.children].indexOf(el));
            el = el.parentElement;
          }
          sendUi({ k: 'ui', root, path, tag, type, v: type === 'input' ? v : undefined });
        }, true);
      }
    }
  }, 500);
  return () => { clearInterval(timer); sendUi = undefined; };
}

export function replay(m: UiMsg) {
  if (!validUiPacket(m)) return;
  let el: Element | null | undefined = roots[m.root]?.();
  if (m.root==="pc" && el?.getAttribute("data-s")!=="dsk") return;
  for (const i of m.path) el = el?.children[i];
  // Screens that have drifted apart are left alone.
  if (!el || el.tagName !== m.tag || el.matches('input[type=file],input[type=password],input[type=hidden]')) return;
  const view = el.ownerDocument.defaultView;
  if(!view)return;
  if (m.type === 'input') {
    (el as HTMLInputElement).value = m.v ?? '';
    el.dispatchEvent(new view.Event('input', { bubbles: true }));
  } else el.dispatchEvent(new view.MouseEvent('click', { bubbles: true, cancelable: true }));
}
