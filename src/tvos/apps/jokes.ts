import type { Ctx, TVApp } from "../types";

export default function jokesApp(ctx: Ctx): TVApp {
  const { $, getFrom, esc, on, jget } = ctx;
  return {
      n: "Jokes",
      bg: "linear-gradient(135deg,#64d2ff,#0a84ff)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2M9 9.5h.01M15 9.5h.01"/></svg>',
      run(b) {
        b.innerHTML = '<div class="big" id="jk"><p class="msg">Loading…</p></div>';
        type Joke = { setup: string; punchline: string };
        let id = 0;
        const next = async () => {
          const my = ++id;
          try {
            const j = await jget<Joke>("https://official-joke-api.appspot.com/random_joke");
            if (my != id || !b.isConnected) return;
            getFrom(b, "#jk").innerHTML = `<h2 style="font-size:clamp(22px,3.6vw,44px);max-width:780px">${esc(j.setup)}</h2><p id="jp" style="font-size:clamp(20px,3vw,38px);opacity:0;transition:opacity .5s">${esc(j.punchline)}</p><div class="tr"><button class="bt" data-j="show">Reveal</button><button class="bt" data-j="next">Next joke</button></div>`;
          } catch {
            if (my == id && b.isConnected) getFrom(b, "#jk").innerHTML = '<p class="msg">No jokes right now. Try again.</p>';
          }
        };
        on(b, "[data-j]", (t) => {
          if (t.dataset.j == "next") void next();
          else $("#jp")?.style.setProperty("opacity", "1");
        });
        void next();
      },
    };
}
