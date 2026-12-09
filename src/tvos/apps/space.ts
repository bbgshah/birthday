import type { Ctx, TVApp, NasaImage } from "../types";
import { webUrl } from "../types";

export default function spaceApp(ctx: Ctx): TVApp {
  const { getFrom, esc, jget } = ctx;
  return {
      n: "Space",
      bg: "linear-gradient(135deg,#1b1f4b,#0b0b1e)",
      ic: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.5" fill="#8fa8ff"/><ellipse cx="12" cy="12" rx="10.5" ry="3.2" fill="none" stroke="#fff" stroke-width="1.5" transform="rotate(-20 12 12)"/></svg>',
      run(b) {
        b.innerHTML =
          '<div class="art" id="sp"><p class="msg">Loading NASA picture of the day…</p></div>';
        jget<NasaImage>("https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY")
          .then((j) => {
            getFrom(b, "#sp").innerHTML =
              `${j.media_type == "video" ? `<iframe allowfullscreen referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" src="${esc(webUrl(j.url))}"></iframe>` : `<img src="${esc(webUrl(j.url))}">`}<h2>${esc(j.title)}</h2><p>${esc(j.explanation)}</p>`;
          })
          .catch(
            () =>
              (getFrom(b, "#sp").innerHTML =
                '<p class="msg">NASA is busy (demo key rate limit). Try again later.</p>'),
          );
      },
    };
}
