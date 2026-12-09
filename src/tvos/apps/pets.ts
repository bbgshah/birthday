import type { Ctx, TVApp } from "../types";
import { webUrl } from "../types";

export default function petsApp(ctx: Ctx): TVApp {
  const { getFrom, esc, on, jget } = ctx;
  return {
      n: "Pets",
      bg: "linear-gradient(135deg,#ff7eb3,#ff5e62)",
      ic: '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="7" cy="9" r="2"/><circle cx="12" cy="6.5" r="2"/><circle cx="17" cy="9" r="2"/><path d="M12 11c-3 0-5.5 3.2-5.5 5.4 0 1.7 1.4 2.3 2.8 2.3 1 0 1.6-.4 2.7-.4s1.7.4 2.7.4c1.4 0 2.8-.6 2.8-2.3C17.5 14.2 15 11 12 11z"/></svg>',
      run(b) {
        b.innerHTML = '<div class="chips"><button class="bt" data-p="dog">🐶 Dog</button><button class="bt" data-p="cat">🐱 Cat</button><button class="bt" data-p="next">Another</button></div><div class="art" id="pt"><p class="msg">Loading…</p></div>';
        let kind: "dog" | "cat" = "dog";
        let id = 0;
        const load = async () => {
          const my = ++id;
          getFrom(b, "#pt").innerHTML = '<p class="msg">Loading…</p>';
          try {
            const url = kind == "dog"
              ? (await jget<{ message: string }>("https://dog.ceo/api/breeds/image/random")).message
              : (await jget<{ url: string }[]>("https://api.thecatapi.com/v1/images/search"))[0].url;
            if (my == id && b.isConnected) getFrom(b, "#pt").innerHTML = `<img style="max-height:58vh" alt="" src="${esc(webUrl(url))}">`;
          } catch {
            if (my == id && b.isConnected) getFrom(b, "#pt").innerHTML = '<p class="msg">Could not load a picture. Try again.</p>';
          }
        };
        on(b, "[data-p]", (t) => {
          const k = t.dataset.p;
          if (k == "dog" || k == "cat") kind = k;
          void load();
        });
        void load();
      },
    };
}
