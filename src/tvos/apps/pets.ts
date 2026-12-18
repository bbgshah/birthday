import type { Ctx, SharedApp } from "../types";
import { webUrl } from "../types";

export default function petsApp(ctx: Ctx): SharedApp {
  const { getFrom, esc, on, jget } = ctx;
  return {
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
