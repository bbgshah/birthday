import type { Ctx, SharedApp } from "../types";

export default function memoryApp(ctx: Ctx): SharedApp {
  const { win, getFrom, on } = ctx;
  return {
      run(b) {
        const em = ["🎂", "🎈", "🎁", "🎉", "🍰", "💖", "🌟", "🎀"];
        const shuffle = () => [...em, ...em].sort(() => Math.random() - 0.5);
        let deck = shuffle();
        let open: number[] = [];
        const done = new Set<number>();
        let lock = false;
        let moves = 0;
        let tid = 0;
        b.innerHTML = `<div class="mm"><h2 id="mmm">Moves: 0</h2><div class="mmg">${deck.map((_, i) => `<button class="mmc" data-mi="${i}"></button>`).join("")}</div><button class="bt" data-mnew>New game</button></div>`;
        const paint = () =>
          b.querySelectorAll<HTMLElement>(".mmc").forEach((el, i) => {
            const show = open.includes(i) || done.has(i);
            el.textContent = show ? deck[i] : "";
            el.classList.toggle("up", show);
          });
        const status = (s: string) => (getFrom(b, "#mmm").textContent = s);
        on(b, "[data-mi]", (t) => {
          const i = Number(t.dataset.mi);
          if (lock || open.includes(i) || done.has(i)) return;
          open.push(i);
          paint();
          if (open.length < 2) return;
          moves++;
          status(`Moves: ${moves}`);
          const [x, y] = open;
          if (deck[x] == deck[y]) {
            done.add(x);
            done.add(y);
            open = [];
            paint();
            if (done.size == deck.length) status(`You won in ${moves} moves! 🎉`);
          } else {
            lock = true;
            tid = win.setTimeout(() => {
              open = [];
              lock = false;
              paint();
            }, 800);
          }
        });
        on(b, "[data-mnew]", () => {
          win.clearTimeout(tid);
          deck = shuffle();
          open = [];
          done.clear();
          lock = false;
          moves = 0;
          status("Moves: 0");
          paint();
        });
        return () => win.clearTimeout(tid);
      },
    };
}
