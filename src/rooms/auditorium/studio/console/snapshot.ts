import {worldAppearance as appearance} from "../../../../appearance.ts";
import { USER, drawWallpaper } from "../../../../windows-common";

// A single small texture survives closing the DOM overlay. Sample its layout
// before display:none, including the selected controls and last preview frame.
export function freezeDesktop(screen: HTMLElement, canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d")!;
  c.setTransform(canvas.width / 1280, 0, 0, canvas.height / 716, 0, 0);
  c.save();
  c.translate(0, -602);
  drawWallpaper(c);
  c.restore();
  c.textBaseline = "middle";
  if (screen.dataset.s === "dsk" && screen.hidden) {
    // Login can finish after leaving during the welcome animation.
    c.fillStyle = "#fff9";
    c.fillRect(0,664,1280,52);
    c.textAlign = "center";
    screen.querySelectorAll<HTMLElement>(".icons .ic").forEach((icon,i) => {
      const x = 62 + Math.floor(i/5)*110, y = 58 + i%5*120;
      c.fillStyle = "#675ba8";
      c.fillRect(x-26,y-26,52,52);
      c.fillStyle = "white";
      c.font = "bold 17px system-ui";
      c.fillText(icon.querySelector(".tile")!.textContent!,x,y);
      c.fillStyle = appearance().desktop==="birthday"?"#402a46":"#fff";
      c.font = "14px system-ui";
      c.fillText(icon.dataset.name!,x,y+41,105);
    });
    return;
  }
  if (screen.dataset.s !== "dsk") {
    // Never retain entered digits on a physical monitor.
    c.textAlign = "center";
    c.fillStyle = appearance().desktop==="birthday"?"#542a45":"#fff";
    c.font = "600 92px system-ui";
    const now = new Date();
    c.fillText(screen.dataset.s === "lock" ? now.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"}) : USER, 640, 255);
    c.font = "32px system-ui";
    c.fillText(screen.dataset.s === "pin" ? "Enter your PIN" : screen.dataset.s === "boot" ? "Starting…" : "Tap to continue", 640, 350);
    return;
  }
  // Undo the runtime's portrait rotation and scaling without changing layout.
  const root = screen.getBoundingClientRect(), portrait = root.height > root.width;
  const k = 1280 / (portrait ? root.height : root.width);
  function paint(el: HTMLElement) {
    if (el.hidden) return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = k * (portrait ? r.top - root.top : r.left - root.left);
    const y = k * (portrait ? root.right - r.right : r.top - root.top);
    const w = k * (portrait ? r.height : r.width), h = k * (portrait ? r.width : r.height);
    if (x >= 1280 || y >= 716 || x+w <= 0 || y+h <= 0) return;
    const s = getComputedStyle(el);
    if (s.visibility === "hidden" || s.opacity === "0") return;
    c.save();
    c.beginPath();
    c.roundRect(x,y,w,h,parseFloat(s.borderRadius) || 0);
    c.clip();
    c.fillStyle = el.classList.contains("tile") ? (s.backgroundImage.match(/rgb\([^)]+\)/g)?.pop() ?? "#4f82de") : s.backgroundColor;
    c.fill();
    if (el instanceof HTMLCanvasElement) {
      if (el.width && el.height) c.drawImage(el,x,y,w,h);
    } else {
      const label = el instanceof HTMLSelectElement ? el.selectedOptions[0]?.text :
        el instanceof HTMLInputElement ? (el.type === "range" ? "━●━" : "") :
        Array.from(el.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join("").trim();
      if (label) {
        c.font = s.fontWeight+" "+s.fontSize+" "+s.fontFamily;
        c.fillStyle = s.color;
        const center = s.textAlign === "center" || el.classList.contains("tile");
        c.textAlign = center ? "center" : "left";
        c.fillText(label, x+(center ? w/2 : parseFloat(s.paddingLeft)||0), y+h/2, w);
      }
      if (!(el instanceof HTMLSelectElement)) {
        for (const child of el.children) if (child instanceof HTMLElement) paint(child);
      }
    }
    c.restore();
  }
  paint(screen.querySelector<HTMLElement>(".dsk")!);
}
