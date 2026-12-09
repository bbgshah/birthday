import type { Ctx, TVApp } from "../types";

export default function photosApp(ctx: Ctx): TVApp {
  const { win, getFrom, on } = ctx;
  return {
      n: "Photos",
      bg: "linear-gradient(135deg,#5ac8fa,#af52de)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/></svg>',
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
