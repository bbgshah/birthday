import type { Ctx, TVApp } from "../types";

export default function timerApp(ctx: Ctx): TVApp {
  const { win, getFrom, on } = ctx;
  return {
      n: "Timer",
      bg: "linear-gradient(135deg,#30d158,#0a8f3c)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 13V9M9.5 3h5"/></svg>',
      run(b) {
        b.innerHTML = '<div class="tm"><div class="td" id="td">00:00.0</div><div class="tr"><button class="bt" data-t="go" id="tgo">Start</button><button class="bt" data-t="rs">Reset</button><button class="bt" data-t="sw">Stopwatch</button></div><h3>Countdown</h3><div class="tr"><button class="bt" data-m="1">1 min</button><button class="bt" data-m="5">5 min</button><button class="bt" data-m="10">10 min</button><button class="bt" data-m="30">30 min</button></div></div>';
        let mode: "sw" | "cd" = "sw";
        let running = false;
        let acc = 0;
        let t0 = 0;
        let total = 0;
        const val = () => acc + (running ? Date.now() - t0 : 0);
        const f = (ms: number) => {
          const s = Math.max(0, ms) / 1000;
          return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s * 10) % 10)}`;
        };
        const paint = () => {
          if (mode == "cd" && running && val() >= total) {
            running = false;
            acc = total;
          }
          getFrom(b, "#td").textContent = f(mode == "sw" ? val() : total - val());
          getFrom(b, "#tgo").textContent = running ? "Pause" : acc ? "Resume" : "Start";
        };
        const go = () => {
          if (running) {
            acc += Date.now() - t0;
            running = false;
          } else {
            if (mode == "cd" && acc >= total) acc = 0;
            t0 = Date.now();
            running = true;
          }
          paint();
        };
        on(b, "[data-t]", (t) => {
          const k = t.dataset.t;
          if (k == "go") return go();
          running = false;
          acc = 0;
          if (k == "sw") mode = "sw";
          paint();
        });
        on(b, "[data-m]", (t) => {
          mode = "cd";
          total = Number(t.dataset.m) * 60000;
          running = false;
          acc = 0;
          go();
        });
        const id = win.setInterval(paint, 100);
        paint();
        return () => win.clearInterval(id);
      },
    };
}
