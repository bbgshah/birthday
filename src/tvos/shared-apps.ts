import type { Ctx, SharedApp, TVApp } from "./types";

type AppEntry = Pick<TVApp, "n" | "bg" | "ic"> & {
  load: () => Promise<{ default: (ctx: Ctx) => SharedApp }>;
};

// Both launchers can render their icons before downloading any app implementation.
export const sharedApps = {
  weather: {
    n: "Weather",
    bg: "linear-gradient(135deg,#4facfe,#2a62d6)",
    ic: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="4.5" fill="#ffd54a"/><path d="M7 19h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 12a3.5 3.5 0 0 0 1 7z"/></svg>',
    load: () => import("./apps/weather"),
  },
  wikipedia: {
    n: "Wikipedia",
    bg: "linear-gradient(135deg,#f5f5f5,#cfd3da)",
    ic: '<b style="color:#111;font-family:Georgia,serif;font-size:calc(var(--w)*.28)">W</b>',
    load: () => import("./apps/wikipedia"),
  },
  space: {
    n: "Space",
    bg: "linear-gradient(135deg,#1b1f4b,#0b0b1e)",
    ic: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5.5" fill="#8fa8ff"/><ellipse cx="12" cy="12" rx="10.5" ry="3.2" fill="none" stroke="#fff" stroke-width="1.5" transform="rotate(-20 12 12)"/></svg>',
    load: () => import("./apps/space"),
  },
  news: {
    n: "News",
    bg: "linear-gradient(135deg,#ff8a3d,#e8570f)",
    ic: '<b style="font-size:calc(var(--w)*.3)">Y</b>',
    load: () => import("./apps/news"),
  },
  calculator: {
    n: "Calculator",
    bg: "linear-gradient(135deg,#ff9f0a,#c76a00)",
    ic: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="3" fill="none" stroke="#fff" stroke-width="1.8"/><path d="M8 7h8M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>',
    load: () => import("./apps/calculator"),
  },
  timer: {
    n: "Timer",
    bg: "linear-gradient(135deg,#30d158,#0a8f3c)",
    ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 13V9M9.5 3h5"/></svg>',
    load: () => import("./apps/timer"),
  },
  tictactoe: {
    n: "Tic-Tac-Toe",
    bg: "linear-gradient(135deg,#bf5af2,#6e2bb5)",
    ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>',
    load: () => import("./apps/tictactoe"),
  },
  memory: {
    n: "Memory",
    bg: "linear-gradient(135deg,#ff453a,#b3261e)",
    ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8"><rect x="3" y="4" width="8" height="10" rx="2"/><rect x="13" y="10" width="8" height="10" rx="2" fill="#fff" fill-opacity=".3"/></svg>',
    load: () => import("./apps/memory"),
  },
  maps: {
    n: "Maps",
    bg: "linear-gradient(135deg,#34c759,#0a84ff)",
    ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
    load: () => import("./apps/maps"),
  },
  twitch: {
    n: "Twitch",
    bg: "linear-gradient(135deg,#9146ff,#5a1fd1)",
    ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><path d="M5 3h15v11l-4 4h-4l-3 3v-3H5z"/><path d="M12 8v4M16 8v4" stroke-linecap="round"/></svg>',
    load: () => import("./apps/twitch"),
  },
  markets: {
    n: "Markets",
    bg: "linear-gradient(135deg,#ffd60a,#ff9f0a)",
    ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/></svg>',
    load: () => import("./apps/markets"),
  },
  pets: {
    n: "Pets",
    bg: "linear-gradient(135deg,#ff7eb3,#ff5e62)",
    ic: '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="7" cy="9" r="2"/><circle cx="12" cy="6.5" r="2"/><circle cx="17" cy="9" r="2"/><path d="M12 11c-3 0-5.5 3.2-5.5 5.4 0 1.7 1.4 2.3 2.8 2.3 1 0 1.6-.4 2.7-.4s1.7.4 2.7.4c1.4 0 2.8-.6 2.8-2.3C17.5 14.2 15 11 12 11z"/></svg>',
    load: () => import("./apps/pets"),
  },
  jokes: {
    n: "Jokes",
    bg: "linear-gradient(135deg,#64d2ff,#0a84ff)",
    ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.6 2.2 2.2 3.5 2.2s2.5-.6 3.5-2.2M9 9.5h.01M15 9.5h.01"/></svg>',
    load: () => import("./apps/jokes"),
  },
  photos: {
    n: "Photos",
    bg: "linear-gradient(135deg,#5ac8fa,#af52de)",
    ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/></svg>',
    load: () => import("./apps/photos"),
  },
} satisfies Record<string, AppEntry>;

export function sharedTVApp(entry: AppEntry, ctx: Ctx): TVApp {
  const { n, bg, ic, load } = entry;
  return {
    n, bg, ic,
    run(body) {
      let closed = false;
      let cleanup: (() => void) | undefined;
      const message = ctx.doc.createElement("p");
      message.className = "msg";
      message.setAttribute("role", "status");
      message.textContent = "Loading…";
      body.replaceChildren(message);

      void load().then(({ default: create }) => {
        if (closed) return;
        body.replaceChildren();
        cleanup = create(ctx).run(body) || undefined;
      }).catch(() => {
        if (closed) return;
        message.textContent = "Couldn’t open this app.";
        body.replaceChildren(message);
      });

      return () => {
        closed = true;
        cleanup?.();
        cleanup = undefined;
      };
    },
  };
}
