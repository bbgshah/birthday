import type { Engine } from "../engine";

export function createMeterDisplay(e: Engine, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const main = e.dev("pow");
  const speakers = e.dev("spk").ports;
  const names = speakers.map(port => port.def.name.split(" ")[1]);
  const history: { bands: number[]; loudest: number }[] = [];
  const palette = Array.from({ length: 101 }, (_, i) => {
    const level = i / 100;
    return `hsl(${210 - 210 * level} 80% ${10 + level * 48}%)`;
  });
  return function draw() {
    const rms = speakers.map(p => e.lvl(p));
    const bands = rms.map(db => Math.max(0, Math.min(100, Math.round((db + 70) * 100 / 70))));
    history.push({ bands, loudest: Math.max(...rms) });
    if (history.length > 100) history.shift();
    ctx.fillStyle = "#091420";
    ctx.fillRect(0, 0, 960, 540);
    ctx.font = "bold 24px monospace";
    ctx.fillStyle = "#bdeee9";
    ctx.fillText("AUD-N  /  20.4.12     " + (main.st.main ? "ACTIVE" : "STANDBY"), 26, 40);
    ctx.font = "18px monospace";
    ctx.fillText("RMS                       PEAK dBFS     CHANNEL HISTORY", 26, 84);
    speakers.forEach((port, i) => {
      const y = 104 + 28 * i;
      const pk = e.pk(port);
      ctx.fillStyle = "#dfebfa";
      ctx.fillText(names[i], 26, y + 16);
      ctx.fillText(pk < -89 ? "—" : pk.toFixed(1), 325, y + 16);
      ctx.fillStyle = "#223448";
      ctx.fillRect(82, y, 224, 18);
      ctx.fillStyle = pk >= -1 ? "#ff695a" : "#57e0b3";
      ctx.fillRect(82, y, Math.min(224, Math.max(0, rms[i] + 64) * 3.5), 18);
      history.forEach((sample, j) => {
        ctx.fillStyle = palette[sample.bands[i]];
        ctx.fillRect(420 + (100 - history.length + j) * 5, y, 4, 20);
      });
    });
    ctx.strokeStyle = "#ffc068";
    ctx.lineWidth = 3;
    ctx.beginPath();
    history.forEach((sample, j) => ctx.lineTo(26 + (100 - history.length + j) * 9, 495 - Math.max(0, 60 + sample.loudest)));
    ctx.stroke();
    ctx.fillStyle = "#a9bbd0";
    ctx.fillText("MAX RMS HISTORY", 26, 525);
  };
}
