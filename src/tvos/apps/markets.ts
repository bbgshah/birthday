import type { Ctx, TVApp } from "../types";

export default function marketsApp(ctx: Ctx): TVApp {
  const { getFrom, esc, jget } = ctx;
  return {
      n: "Markets",
      bg: "linear-gradient(135deg,#ffd60a,#ff9f0a)",
      ic: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-9"/><path d="M15 6h6v6"/></svg>',
      run(b) {
        b.innerHTML = '<h2 style="margin-bottom:16px">Markets</h2><div id="fin"><p class="msg">Loading…</p></div>';
        type Px = Record<string, { usd: number; usd_24h_change: number }>;
        const names: Record<string, string> = { bitcoin: "Bitcoin", ethereum: "Ethereum", solana: "Solana", dogecoin: "Dogecoin" };
        Promise.allSettled([
          jget<Px>("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,solana,dogecoin&vs_currencies=usd&include_24hr_change=true"),
          jget<{ rates: Record<string, number> }>("https://open.er-api.com/v6/latest/USD"),
        ]).then(([cr, fx]) => {
          if (!b.isConnected) return;
          let html = "";
          if (cr.status == "fulfilled")
            html += Object.entries(cr.value).map(([k, v]) => `<div class="fr"><span>${esc(names[k] ?? k)}</span><span>$${v.usd.toLocaleString()} <small class="${v.usd_24h_change >= 0 ? "fup" : "fdn"}">${v.usd_24h_change >= 0 ? "▲" : "▼"} ${Math.abs(v.usd_24h_change).toFixed(2)}%</small></span></div>`).join("");
          if (fx.status == "fulfilled")
            html += '<h3 style="margin:18px 0 10px;opacity:.7">1 USD =</h3>' + ["EUR", "GBP", "JPY", "INR", "CAD", "AUD"].map((k) => `<div class="fr"><span>${k}</span><span>${(fx.value.rates[k] ?? 0).toFixed(k == "JPY" ? 2 : 3)}</span></div>`).join("");
          getFrom(b, "#fin").innerHTML = html || '<p class="msg">Market data unavailable. Try again later.</p>';
        });
      },
    };
}
