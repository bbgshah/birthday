import type { Dev, Engine } from "../engine";

export function createMeterDisplay(e: Engine, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const main = e.dev("pow");
  const history: number[][] = [];
  const speakers = e.dev("spk").ports;
  return function draw() {
    const rms = speakers.map(p => e.lvl(p));
    history.push(rms);
    if (history.length > 100) history.shift();
    ctx.fillStyle = "#091420";
    ctx.fillRect(0, 0, 960, 540);
    ctx.font = "bold 24px monospace";
    ctx.fillStyle = "#bdeee9";
    ctx.fillText("AUD-N  /  7.1     " + (main.st.main ? "ACTIVE" : "STANDBY"), 26, 40);
    ctx.font = "18px monospace";
    ctx.fillText("RMS                       PEAK dBFS     CHANNEL HISTORY", 26, 84);
    speakers.forEach((port, i) => {
      const y = 104 + 40 * i;
      const pk = e.pk(port);
      ctx.fillStyle = "#dfebfa";
      ctx.fillText(port.def.name.split(" ")[1], 26, y + 18);
      ctx.fillText(pk < -89 ? "—" : pk.toFixed(1), 325, y + 18);
      ctx.fillStyle = "#223448";
      ctx.fillRect(82, y, 224, 20);
      ctx.fillStyle = pk >= -1 ? "#ff695a" : "#57e0b3";
      ctx.fillRect(82, y, Math.min(224, Math.max(0, rms[i] + 64) * 3.5), 20);
      history.forEach((sample, j) => {
        const level = Math.max(0, Math.min(1, (sample[i] + 70) / 70));
        ctx.fillStyle = 'hsl(' + (210 - 210 * level) + ' 80% ' + (10 + level * 48) + '%)';
        ctx.fillRect(420 + (100 - history.length + j) * 5, y, 4, 23);
      });
    });
    ctx.strokeStyle = "#ffc068";
    ctx.lineWidth = 3;
    ctx.beginPath();
    history.forEach((sample, j) => ctx.lineTo(26 + (100 - history.length + j) * 9, 495 - Math.max(0, 60 + Math.max(...sample))));
    ctx.stroke();
    ctx.fillStyle = "#a9bbd0";
    ctx.fillText("MAX RMS HISTORY", 26, 525);
  };
}

export function devicePeak(e: Engine, d: Dev) {
  const ports = d.ports.filter(p => p.cables.length);
  const peak = Math.max(-90, ...ports.flatMap(p => Array.from({ length: p.def.ch ?? 1 }, (_, i) => e.pk(p, i))));
  return ports.length ? "Port peak " + (peak <= -90 ? "—" : peak.toFixed(1)) + " dBFS" : "No signal ports";
}
