// Desktop and iOS lock: dev/testing only. Client-side gate (not real security).
const HASH = "64915d049757c06befce3d2d7f11992e68516b61fe2097f8d0eb4e373598ea4a";
const KEY = "desk-unlock";

async function sha(s: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

const desktop =
  navigator.maxTouchPoints === 0 && matchMedia("(pointer: fine)").matches;
const ios =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const label = ios ? "iOS" : "Desktop";

let unlocked = false;
try {
  unlocked = sessionStorage.getItem(KEY) === HASH;
} catch {
  /* ignore */
}

if ((desktop || ios) && !unlocked) {
  await new Promise<void>((done) => {
    const o = document.createElement("div");
    o.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;background:#0b0b10;color:#fff;display:flex;align-items:center;justify-content:center;font-family:-apple-system,system-ui,sans-serif;padding:24px;text-align:center";
    o.innerHTML =
      '<div style="max-width:440px"><div style="font-size:44px;margin-bottom:12px">\u{1F512}</div>' +
      '<h1 style="font-size:22px;margin:0 0 12px">' + label + ' view is locked</h1>' +
      '<p style="opacity:.75;line-height:1.5;margin:0 0 8px">' + label + ' view for this page is currently locked to the owner only.</p>' +
      '<p style="opacity:.75;line-height:1.5;margin:0 0 8px">This is meant for development and testing only for now, please visit from ' + (ios ? "another device" : "a mobile device") + ' instead.</p>' +
      '<p style="opacity:.75;line-height:1.5;margin:0 0 20px">Or you may enter the authorized code below to access.</p>' +
      '<form style="display:flex;gap:8px;justify-content:center"><input type="password" inputmode="numeric" autocomplete="off" placeholder="Code" style="width:140px;padding:12px 14px;border-radius:10px;border:1px solid #444;background:#1a1a22;color:#fff;font-size:16px;text-align:center">' +
      '<button type="submit" style="padding:12px 20px;border-radius:10px;border:0;background:#fff;color:#000;font-weight:600;font-size:16px;cursor:pointer">Enter</button></form>' +
      '<p class="e" style="color:#ff6b6b;height:18px;margin:12px 0 0;font-size:14px"></p></div>';
    document.body.appendChild(o);
    const f = o.querySelector("form") as HTMLFormElement;
    const i = o.querySelector("input") as HTMLInputElement;
    const e = o.querySelector(".e") as HTMLElement;
    i.focus();
    f.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      if ((await sha(i.value.trim())) === HASH) {
        try {
          sessionStorage.setItem(KEY, HASH);
        } catch {
          /* ignore */
        }
        o.remove();
        done();
      } else {
        e.textContent = "Incorrect code";
        i.value = "";
      }
    });
  });
}

export {};
