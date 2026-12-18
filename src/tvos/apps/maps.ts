import type { Ctx, SharedApp } from "../types";

export default function mapsApp(ctx: Ctx): SharedApp {
  const { getFrom, bindSearch, jget } = ctx;
  return {
      run(b) {
        b.innerHTML = '<form class="bar" role="search"><input class="q" type="search" name="q" aria-label="Search a place" placeholder="Search a place"><button class="bt" type="submit">Search</button></form><div class="art" id="mp"></div>';
        const view = (w: number, s: number, e: number, n: number, lat: number, lon: number) => {
          getFrom(b, "#mp").innerHTML = `<iframe style="max-height:62vh" sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer" src="https://www.openstreetmap.org/export/embed.html?bbox=${w},${s},${e},${n}&layer=mapnik&marker=${lat},${lon}"></iframe>`;
        };
        view(-73.75, 40.71, -73.68, 40.75, 40.728, -73.716);
        let id = 0;
        bindSearch(b, async (query) => {
          if (!query) return;
          const my = ++id;
          type Hit = { lat: string; lon: string; boundingbox: string[] };
          try {
            const [hit] = await jget<Hit[]>(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`);
            if (my != id || !b.isConnected) return;
            if (!hit) return void (getFrom(b, "#mp").innerHTML = '<p class="msg">Place not found.</p>');
            const [s, n, w, e] = hit.boundingbox.map(Number);
            view(w, s, e, n, Number(hit.lat), Number(hit.lon));
          } catch {
            if (my == id && b.isConnected) getFrom(b, "#mp").innerHTML = '<p class="msg">Maps unavailable. Try again.</p>';
          }
        });
      },
    };
}
