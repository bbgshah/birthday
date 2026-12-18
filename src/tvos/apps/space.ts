import type { Ctx, SharedApp, NasaImage } from "../types";
import { webUrl } from "../types";

export default function spaceApp(ctx: Ctx): SharedApp {
  const { getFrom, esc, jget } = ctx;
  return {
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
