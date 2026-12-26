import {worldAppearance as appearance} from "./appearance.ts";
import {DESKTOPS} from "./appearance-model.ts";
export const PIN = "0201";
export const USER = "Zaina";
export const LOGO = '<svg class="lg" viewBox="0 0 88 88" fill="currentColor"><rect x="4" y="4" width="38" height="38" rx="4"/><rect x="46" y="4" width="38" height="38" rx="4"/><rect x="4" y="46" width="38" height="38" rx="4"/><rect x="46" y="46" width="38" height="38" rx="4"/></svg>';
export const HEART = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z"/></svg>';

function heart(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  x.beginPath();
  x.moveTo(cx, cy + r * 0.9);
  x.bezierCurveTo(cx - r * 1.6, cy - r * 0.1, cx - r * 0.9, cy - r * 1.2, cx, cy - r * 0.45);
  x.bezierCurveTo(cx + r * 0.9, cy - r * 1.2, cx + r * 1.6, cy - r * 0.1, cx, cy + r * 0.9);
  x.fill();
}
function star(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  x.beginPath();
  x.moveTo(cx, cy - r);
  x.quadraticCurveTo(cx, cy, cx + r, cy);
  x.quadraticCurveTo(cx, cy, cx, cy + r);
  x.quadraticCurveTo(cx, cy, cx - r, cy);
  x.quadraticCurveTo(cx, cy, cx, cy - r);
  x.fill();
}

let wall: { url: string; blur: string; id:string } | undefined;
// Shared desktop wallpaper (plus a pre-blurred copy for PIN/welcome) for every desktop in the house.
export function wallpaper() {
  const id=appearance().desktop;
  if (wall?.id===id) return wall;
  const c = document.createElement("canvas");
  c.width = 1280; c.height = 1920;
  const x = c.getContext("2d")!;
  drawWallpaper(x);
  const url = c.toDataURL("image/jpeg", 0.88);
  // pre-blurred copy for PIN/welcome: a live CSS blur under a per-frame perspective matrix3d makes Chrome re-raster at unbounded scale (GPU context loss)
  // Login art is deliberately blurred: downsample 4-fold before the scaled
  // blur to avoid a full-resolution temporary filter surface on mobile.
  const b = document.createElement("canvas"); b.width = c.width/4; b.height = c.height/4;
  const bx = b.getContext("2d")!; bx.filter = "blur(5.5px) brightness(.82) saturate(1.15)"; bx.drawImage(c, 0, 0, b.width, b.height);
  wall = { url, blur: b.toDataURL("image/jpeg", 0.88),id };
  return wall;
}

export function applyDesktopWallpaper(root:HTMLElement) {
  const id=appearance().desktop;
  if(root.dataset.wallpaper===id)return;
  const wall=wallpaper();
  root.querySelector<HTMLElement>(".wp")!.style.backgroundImage=`url(${wall.url})`;
  root.querySelector<HTMLElement>(".wpb")!.style.backgroundImage=`url(${wall.blur})`;
  root.dataset.wallpaper=id;
}
export function drawWallpaper(x: CanvasRenderingContext2D) {
  const p=DESKTOPS.find(p=>p.id===appearance().desktop)!;
  if(p.id!=="birthday"){
    const g=x.createLinearGradient(0,0,1280,1920);
    g.addColorStop(0,p.colors[0]);g.addColorStop(.6,p.colors[1]);g.addColorStop(1,p.colors[0]);
    x.fillStyle=g;x.fillRect(0,0,1280,1920);
    const light=x.createRadialGradient(920,430,0,920,430,840);light.addColorStop(0,p.colors[2]);light.addColorStop(1,p.colors[1]+"00");
    x.fillStyle=light;x.fillRect(0,0,1280,1920);
    for(let i=0;i<8;i++){
      const offset=i*180;const tint=x.createLinearGradient(0,400+offset,1000,950+offset);
      tint.addColorStop(0,p.colors[0]+"ee");tint.addColorStop(.55,p.colors[1]+"f0");tint.addColorStop(1,p.colors[2]+"88");
      x.beginPath();x.moveTo(0,700+offset);x.bezierCurveTo(340,380+offset,820,1120+offset,1280,640+offset);x.lineTo(1280,1920);x.lineTo(0,1920);x.closePath();x.fillStyle=tint;x.fill();
      x.strokeStyle=p.colors[2]+"35";x.lineWidth=1.6;x.stroke();
    }
    return;
  }
  x.fillStyle = "#eeb0c8"; x.fillRect(0, 0, 1280, 1920);
  const S = 1.6, T = 256 * S;
  for (let ty = -1; ty <= 1920 / T + 1; ty++) for (let tx = -1; tx <= 1280 / T + 1; tx++) {
    x.save(); x.translate(tx * T, ty * T); x.scale(S, S);
    x.fillStyle = "#f9cadb"; heart(x, 64, 70, 20); heart(x, 192, 198, 20);
    x.fillStyle = "#f6bdd2"; heart(x, 192, 70, 13); heart(x, 64, 198, 13);
    x.restore();
  }
  let g = x.createRadialGradient(1280 * 0.5, 1920 * 0.3, 0, 1280 * 0.5, 1920 * 0.3, 1920 * 0.7);
  g.addColorStop(0, "rgba(255,240,247,.6)"); g.addColorStop(1, "rgba(255,240,247,0)");
  x.fillStyle = g; x.fillRect(0, 0, 1280, 1920);
  g = x.createLinearGradient(0, 1920, 1280, 0);
  g.addColorStop(0, "rgba(168,140,255,.4)"); g.addColorStop(0.6, "rgba(168,140,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 1280, 1920);
  x.fillStyle = "rgba(255,255,255,.85)";
  for (let i = 0; i < 28; i++) {
    const a = Math.sin(i * 12.9898) * 43758.5453, b = Math.sin(i * 78.233) * 12345.6789;
    star(x, (a - Math.floor(a)) * 1280, (b - Math.floor(b)) * 1920, 6 + (i % 4) * 4);
  }
}
