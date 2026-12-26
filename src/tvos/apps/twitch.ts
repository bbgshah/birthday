import type { Ctx, SharedApp } from "../types";

export default function twitchApp(ctx: Ctx): SharedApp {
  const { win, getFrom, on, bindSearch } = ctx;
  return {
      run(b) {
        b.innerHTML = '<form class="bar" role="search"><input class="q" type="search" name="q" aria-label="Twitch channel" placeholder="Twitch channel name"><button class="bt" type="submit">Watch</button></form><div class="chips"><button class="bt" data-ch="monstercat">monstercat</button><button class="bt" data-ch="chillhopmusic">chillhopmusic</button><button class="bt" data-ch="gamesdonequick">gamesdonequick</button></div><div class="art" id="tw"></div>';
        let host = "pidailey.github.io";
        try {
          host = win.parent.location.hostname || win.location.hostname || host;
        } catch {
          host = win.location.hostname || host;
        }
        const watch = (ch: string) => {
          const name = ch.replace(/[^\w]/g, "");
          if (!name) return;
          getFrom(b, "#tw").innerHTML = `<iframe style="max-height:58vh" allowfullscreen allow="autoplay;fullscreen" src="https://player.twitch.tv/?channel=${name}&parent=${encodeURIComponent(host)}&muted=false"></iframe>`;
        };
        bindSearch(b, watch);
        on(b, "[data-ch]", (t) => watch(t.dataset.ch || ""));
        return () => {
          getFrom(b, "#tw").innerHTML = "";
        };
      },
    };
}
