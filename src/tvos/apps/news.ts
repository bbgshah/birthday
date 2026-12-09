import type { Ctx, TVApp, NewsItem } from "../types";
import { webUrl } from "../types";

export default function newsApp(ctx: Ctx): TVApp {
  const { getFrom, esc, jget } = ctx;
  return {
      n: "News",
      bg: "linear-gradient(135deg,#ff8a3d,#e8570f)",
      ic: '<b style="font-size:calc(var(--w)*.3)">Y</b>',
      run(b) {
        b.innerHTML = '<div id="nw"><p class="msg">Loading…</p></div>';
        const o = getFrom(b, "#nw");
        jget<number[]>("https://hacker-news.firebaseio.com/v0/topstories.json")
          .then((ids) =>
            Promise.all(
              ids
                .slice(0, 24)
                .map((i) =>
                  jget<NewsItem | null>(
                    `https://hacker-news.firebaseio.com/v0/item/${i}.json`,
                  ),
                ),
            ),
          )
          .then((a) => {
            o.innerHTML = a
              .flatMap((x) => (x?.title ? [x] : []))
              .map(
                (x) =>
                  `<a class="li" style="color:#fff;text-decoration:none" target="_blank" rel="noopener noreferrer" href="${esc(webUrl(x.url || "https://news.ycombinator.com/item?id=" + x.id))}"><div style="font-size:26px;width:50px;text-align:center;opacity:.7">${x.score}</div><div>${esc(x.title)}<small>${esc(x.by)} · ${x.descendants || 0} comments</small></div></a>`,
              )
              .join("");
          })
          .catch(() => (o.innerHTML = '<p class="msg">Unavailable.</p>'));
      },
    };
}
