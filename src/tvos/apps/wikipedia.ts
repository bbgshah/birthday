import type { Ctx, SharedApp, Article } from "../types";
import { webUrl } from "../types";

export default function wikipediaApp(ctx: Ctx): SharedApp {
  const { getFrom, esc, jget } = ctx;
  return {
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
