type C = CanvasRenderingContext2D;
const FONT = "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";

export function txt(c: C, s: string, x: number, y: number, size: number, col = "#cfd3da", al: CanvasTextAlign = "left", w = "600") {
  c.font = `${w} ${size}px ${FONT}`; c.textAlign = al; c.textBaseline = "middle"; c.fillStyle = col; c.fillText(s, x, y);
}
export function rr(c: C, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
export function led(c: C, x: number, y: number, r: number, on: boolean, col = "#38e07b") {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = on ? col : "#23262c";
  if (on) {
    c.save(); c.globalAlpha = .18; c.fillRect(x-r*1.3,y-r*1.3,2.6*r,2.6*r); c.restore();
  }
  c.fill(); c.shadowBlur = 0; c.lineWidth = 1; c.strokeStyle = "#0a0b0d"; c.stroke();
}
export function lcd(c: C, x: number, y: number, w: number, h: number, lines: string[], col = "#8dffb8") {
  rr(c, x, y, w, h, 4); c.fillStyle = "#050a08"; c.fill(); c.strokeStyle = "#3a3f47"; c.lineWidth = 2; c.stroke();
  const lh = (h - 8) / lines.length;
  lines.forEach((s, i) => txt(c, s, x + 8, y + 4 + lh * (i + .5), Math.min(lh * .78, 22), col, "left", "500"));
}
// Vertical LED ladder, dB scale -50 .. 0.
export function ladder(c: C, x: number, y: number, w: number, h: number, db: number, pk = -90, segs = 14) {
  const sh = h / segs, st = 50 / segs;
  for (let i = 0; i < segs; i++) {
    const thr = -50 + (i + 1) * st, on = db >= thr || (pk >= thr && pk < thr + st);
    c.fillStyle = on ? (i >= segs - 2 ? "#ff4d4d" : i >= segs - 5 ? "#ffc13b" : "#3be07a") : "#1b1e23";
    c.fillRect(x, y + h - (i + 1) * sh + 1, w, sh - 2);
  }
}
export function hbar(c: C, x: number, y: number, w: number, h: number, db: number, lo = -60) {
  c.fillStyle = "#14161a"; c.fillRect(x, y, w, h);
  const f = Math.max(0, Math.min(1, (db - lo) / -lo));
  c.fillStyle = f > .93 ? "#ff4d4d" : f > .75 ? "#ffc13b" : "#3be07a"; c.fillRect(x, y, w * f, h);
}
export function knobArt(c: C, x: number, y: number, r: number, f: number, col = "#c7ccd4") {
  c.beginPath(); c.arc(x, y, r, 0, 7); const g = c.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r);
  g.addColorStop(0, "#4a4e57"); g.addColorStop(1, "#17191d"); c.fillStyle = g; c.fill(); c.strokeStyle = "#0b0c0e"; c.lineWidth = 1.5; c.stroke();
  const a = (-135 + f * 270) * Math.PI / 180 - Math.PI / 2;
  c.strokeStyle = col; c.lineWidth = Math.max(2, r * .16); c.lineCap = "round";
  c.beginPath(); c.moveTo(x + Math.cos(a) * r * .35, y + Math.sin(a) * r * .35); c.lineTo(x + Math.cos(a) * r * .88, y + Math.sin(a) * r * .88); c.stroke();
}
export function face(c: C, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#20232a"); g.addColorStop(.12, "#14171b"); g.addColorStop(1, "#0b0d10");
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = "#4a4e57"; c.fillRect(0, 0, w, 2);
  c.fillStyle = "#15171b"; c.fillRect(0, 0, 24, h); c.fillRect(w - 24, 0, 24, h);
  for (const x of [12, w - 12]) for (const y of h > 100 ? [14, h - 14] : [h / 2]) {
    c.beginPath(); c.arc(x, y, 5, 0, 7); c.fillStyle = "#8d939d"; c.fill(); c.fillStyle = "#1c1e22"; c.fillRect(x - 4, y - 1, 8, 2);
  }
}
export const vuAngle = (v: number) => (-50 + ((Math.max(-21,Math.min(v,4))+20)/23)*100) * Math.PI/180 - Math.PI/2;
export function vuDial(h: number, round: boolean) {
  // Compensate for the controls column compressing the printed dial horizontally.
  return { pivot: h*(round ? .72 : .97), radius: h*(round ? .66 : .90), stretch: round ? 1/.78 : 1 };
}
export function vuMeter(c: C, x: number, y: number, w: number, h: number, vu: number | null, lamp: boolean, label: string, round: boolean) {
  const dial = vuDial(h,round), cx = x+w/2, cy = y+dial.pivot, R = dial.radius, ang = vuAngle;
  c.save();
  c.translate(cx,0); c.scale(dial.stretch,1); c.translate(-cx,0);
  const outline = () => {
    if (round) { c.beginPath(); c.arc(cx,y+h/2,h*.47,0,2*Math.PI); }
    else rr(c,x,y,w,h,6);
  };
  outline(); c.clip();
  const g = c.createRadialGradient(cx,y+h*.36,0,cx,y+h*.48,h*(round ? .51 : .92));
  g.addColorStop(0,lamp ? "#fff3ba" : "#85765d");
  g.addColorStop(.65,lamp ? "#ffcb64" : "#6b5b44");
  g.addColorStop(1,lamp ? "#bc631c" : "#40372c");
  c.fillStyle = g; c.fillRect(x, y, w, h);
  for (const t of [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3]) {
    const a = ang(t), red = t >= 0; c.strokeStyle = red ? "#b3261e" : "#2a2418"; c.lineWidth = t === 0 || t === -20 ? 3 : 2;
    c.beginPath(); c.moveTo(cx + Math.cos(a) * R * .8, cy + Math.sin(a) * R * .8); c.lineTo(cx + Math.cos(a) * R * .9, cy + Math.sin(a) * R * .9); c.stroke();
    if ((round ? [-20,-5,0,3] : [-20,-10,-5,0,3]).includes(t)) txt(c, String(t > 0 ? "+" + t : t), cx + Math.cos(a) * R * .7, cy + Math.sin(a) * R * .7, h * .11, red ? "#b3261e" : "#2a2418", "center", "700");
  }
  c.strokeStyle = "#b3261e"; c.lineWidth = 5; c.beginPath(); c.arc(cx, cy, R * .93, ang(0), ang(3)); c.stroke();
  txt(c, "VU", cx, y+h*(round ? .52 : .62), h*(round ? .14 : .2), "#382310", "center", "800");
  txt(c, label, round ? cx : x+10, y+h-(round ? 23 : 9), h*.1, "#4a321a", round ? "center" : "left", "700");
  if (vu !== null) {
    const a = ang(vu);
    c.strokeStyle = "#101010"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(cx,cy);
    c.lineTo(cx+Math.cos(a)*R*.92,cy+Math.sin(a)*R*.92); c.stroke();
  }
  c.beginPath(); c.arc(cx,cy,5,0,2*Math.PI); c.fillStyle="#342719"; c.fill();
  outline(); c.strokeStyle = round ? "#946732" : "#0a0a0c"; c.lineWidth = round ? 8 : 4; c.stroke();
  c.restore();
}
