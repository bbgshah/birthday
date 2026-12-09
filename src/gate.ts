// Desktop access gate: development and testing only. Client-side check, not real security.
const HASH = "64915d049757c06befce3d2d7f11992e68516b61fe2097f8d0eb4e373598ea4a";
const KEY = "desk-unlock";

async function sha(s: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

// iOS and iPadOS report touch points, so they never match and are not gated.
const desktop =
  navigator.maxTouchPoints === 0 && matchMedia("(pointer: fine)").matches;

let unlocked = false;
try {
  unlocked = sessionStorage.getItem(KEY) === HASH;
} catch {
  /* ignore */
}

if (desktop && !unlocked) {
  await new Promise<void>((done) => {
    const o = document.createElement("div");
    o.style.cssText =
      "position:fixed;inset:0;z-index:2147483647;background:#000;color:#fff;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;padding:32px;text-align:center";
    o.innerHTML =
      '<div style="max-width:380px">' +
      '<h1 style="font-size:20px;font-weight:500;letter-spacing:.01em;margin:0 0 14px">Desktop access is restricted</h1>' +
      '<p style="font-size:14px;color:rgba(255,255,255,.6);line-height:1.6;margin:0 0 6px">This experience is limited to its owner on desktop while it remains in development.</p>' +
      '<p style="font-size:14px;color:rgba(255,255,255,.6);line-height:1.6;margin:0 0 28px">For the intended experience, please open it on a mobile device, or enter an access code below.</p>' +
      '<form style="display:flex;gap:12px;justify-content:center;align-items:center">' +
      '<input type="password" inputmode="numeric" autocomplete="off" placeholder="Access code" style="width:150px;padding:10px 2px;border:0;border-bottom:1px solid rgba(255,255,255,.3);border-radius:0;background:transparent;color:#fff;font:inherit;font-size:15px;text-align:center;outline:none">' +
      '<button type="submit" style="padding:10px 18px;border:1px solid rgba(255,255,255,.4);border-radius:999px;background:transparent;color:#fff;font:inherit;font-size:14px;cursor:pointer">Continue</button></form>' +
      '<p class="e" style="color:rgba(255,255,255,.55);height:18px;margin:16px 0 0;font-size:13px"></p></div>';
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
