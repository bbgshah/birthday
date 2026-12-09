import type { Ctx, TVApp } from "../types";

export default function twitchApp(ctx: Ctx): TVApp {
  const { win, getFrom, on, bindSearch } = ctx;
  return {
      n: "Twitch",
      bg: "linear-gradient(135deg,#9146ff,#5a1fd1)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><path d="M5 3h15v11l-4 4h-4l-3 3v-3H5z"/><path d="M12 8v4M16 8v4" stroke-linecap="round"/></svg>',
      run(b) {
        b.innerHTML = '<form class="bar" role="search"><input class="q" type="search" name="q" aria-label="Twitch channel" placeholder="Twitch channel name"><button class="bt" type="submit">Watch</button></form><div class="chips"><button class="bt" data-ch="monstercat">monstercat</button><button class="bt" data-ch="chillhopmusic">chillhopmusic</button><button class="bt" data-ch="gamesdonequick">gamesdonequick</button></div><div class="art" id="tw"></div>';
        let host = "bbgshah.github.io";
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
