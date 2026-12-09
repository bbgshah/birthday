import type { Ctx, TVApp, Article } from "../types";
import { webUrl } from "../types";

export default function wikipediaApp(ctx: Ctx): TVApp {
  const { getFrom, esc, on, jget } = ctx;
  return {
      n: "Wikipedia",
      bg: "linear-gradient(135deg,#f5f5f5,#cfd3da)",
      ic: '<b style="color:#111;font-family:Georgia,serif;font-size:calc(var(--w)*.28)">W</b>',
      run(b) {
        b.innerHTML = `<div class="bar"><button class="bt">Another article →</button></div><div class="art" id="wk"></div>`;
        const o = getFrom(b, "#wk");
        const go = async () => {
          o.innerHTML = '<p class="msg">Fetching…</p>';
          try {
            const j = await jget<Article>(
              "https://en.wikipedia.org/api/rest_v1/page/random/summary",
            );
            o.innerHTML = `${j.originalimage ? `<img src="${esc(webUrl(j.originalimage.source))}">` : ""}<h2>${esc(j.title)}</h2><p>${esc(j.extract)}</p><p><a style="color:#9cf" target="_blank" rel="noopener noreferrer" href="${esc(webUrl(j.content_urls.desktop.page))}">Read on Wikipedia</a></p>`;
          } catch (e) {
            o.innerHTML = '<p class="msg">Unavailable.</p>';
          }
        };
        getFrom(b, ".bt").onclick = go;
        go();
      },
    };
}
