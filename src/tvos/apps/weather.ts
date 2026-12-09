import type { Ctx, TVApp, City, Forecast } from "../types";

// WMO weather code -> emoji.
const WX: Record<number, string> = {
  0: "☀️",
  1: "🌤️",
  2: "⛅",
  3: "☁️",
  45: "🌫️",
  48: "🌫️",
  51: "🌦️",
  53: "🌦️",
  55: "🌦️",
  61: "🌧️",
  63: "🌧️",
  65: "🌧️",
  71: "🌨️",
  73: "❄️",
  75: "❄️",
  80: "🌧️",
  81: "🌧️",
  82: "⛈️",
  95: "⛈️",
  96: "⛈️",
  99: "⛈️",
};

export default function weatherApp(ctx: Ctx): TVApp {
  const { getFrom, esc, bindSearch, jget } = ctx;
  return {
      n: "Weather",
      bg: "linear-gradient(135deg,#4facfe,#2a62d6)",
      ic: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="4.5" fill="#ffd54a"/><path d="M7 19h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 12a3.5 3.5 0 0 0 1 7z"/></svg>',
      run(b) {
        b.innerHTML = `<form class="bar" role="search"><input class="q" type="search" name="q" inputmode="search" enterkeyhint="search" aria-label="Search a city" placeholder="Search a city"><button class="bt" type="submit">Go</button></form><div id="wx"></div>`;
        const o = getFrom(b, "#wx");
        const show = async (la: number, lo: number, name: string) => {
          o.innerHTML = '<p class="msg">Loading…</p>';
          try {
            const j = await jget<Forecast>(
                `https://api.open-meteo.com/v1/forecast?latitude=${la}&longitude=${lo}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`,
              ),
              c = j.current,
              d = j.daily;
            o.innerHTML = `<div class="big" style="margin-top:2vh"><div class="e">${WX[c.weather_code] || "🌡️"}</div><h1 style="font-size:clamp(50px,9vw,120px);font-weight:600">${Math.round(c.temperature_2m)}°</h1><div style="opacity:.75;font-size:22px">${esc(name)} · wind ${Math.round(c.wind_speed_10m)} km/h</div></div><div class="dl">${d.time.map((t, i) => `<div>${new Date(t + "T12:00").toLocaleDateString([], { weekday: "short" })}<span>${WX[d.weather_code[i]] || "🌡️"}</span>${Math.round(d.temperature_2m_max[i])}° <small style="opacity:.55">${Math.round(d.temperature_2m_min[i])}°</small></div>`).join("")}</div>`;
          } catch (e) {
            o.innerHTML = '<p class="msg">Weather unavailable.</p>';
          }
        };
        const find = async (query: string) => {
          if (!query) return;
          try {
            const r = (
              await jget<{ results?: City[] }>(
                "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" +
                  encodeURIComponent(query),
              )
            ).results?.[0];
            if (!r) throw new Error();
            show(r.latitude, r.longitude, r.name + ", " + (r.country || ""));
          } catch (e) {
            o.innerHTML = '<p class="msg">City not found.</p>';
          }
        };
        bindSearch(b, find);
        show(40.728, -73.716, "Bellerose, NY");
      },
    };
}
