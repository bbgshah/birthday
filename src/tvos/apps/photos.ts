import type { Ctx, SharedApp } from "../types";

export default function photosApp(ctx: Ctx): SharedApp {
  const { win, getFrom, on } = ctx;
  return {
      run(b) {
        b.innerHTML = '<div class="art"><img id="ph" alt="" style="max-height:58vh"></div><div class="tr"><button class="bt" data-s="-1">‹ Prev</button><button class="bt" data-s="1">Next ›</button></div>';
        let n = Math.floor(Math.random() * 1000);
        const show = () => {
          getFrom<HTMLImageElement>(b, "#ph").src = `https://picsum.photos/seed/tv${n}/1280/720`;
        };
        const step = (d: number) => {
          n += d;
          show();
        };
        on(b, "[data-s]", (t) => {
          step(Number(t.dataset.s));
          win.clearInterval(id);
          id = win.setInterval(() => step(1), 7000);
        });
        let id = win.setInterval(() => step(1), 7000);
        show();
        return () => win.clearInterval(id);
      },
    };
}
