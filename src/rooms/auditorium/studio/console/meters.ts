import { BANK_WIDTH, LAYOUT } from "../channels";
import type { Engine } from "../engine";

export function createMeterDisplay(e: Engine, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  const main = e.dev("pow");
  const speakers = e.dev("spk").ports;
  const history = new Float32Array(100).fill(-90);
  let next = 0, last = -Infinity;
  return function draw() {
    let loudest = -90;
    ctx.setTransform(canvas.width/960,0,0,canvas.height/540,0,0);
    ctx.fillStyle = "#091420";
    ctx.fillRect(0, 0, 960, 540);
    ctx.font = "bold 24px monospace";
    ctx.fillStyle = "#bdeee9";
    ctx.fillText("AUD-N  /  " + LAYOUT + (main.st.main ? "  ACTIVE" : "  STANDBY"), 26, 40);
    ctx.font = "13px monospace";
    speakers.forEach((port, i) => {
      const bank = Math.floor(i / BANK_WIDTH);
      const x = 26 + 235 * bank, y = 62 + 25 * (i % BANK_WIDTH);
      const sample=e.meter(port),rms=sample.rms,pk=sample.peak;
      const measured=sample.state==="signal"||sample.state==="silent";
      if(measured)loudest=Math.max(loudest,rms);
      ctx.fillStyle = "#dfebfa";
      ctx.fillText(port.def.name.split(" ")[1], x, y + 13);
      ctx.fillText(!measured?"—":sample.clip?"CLIP":pk<-89?"−∞":pk.toFixed(1),x+160,y+13);
      ctx.fillStyle = "#223448";
      ctx.fillRect(x + 58, y + 1, 94, 13);
      if(measured){
        ctx.fillStyle=sample.clip?"#ff695a":"#57e0b3";
        ctx.fillRect(x+58,y+1,Math.min(94,Math.max(0,rms+72)*94/72),13);
        if(sample.hold>-72){
          ctx.fillStyle="#ffd381";
          ctx.fillRect(x+58+Math.min(92,Math.max(0,sample.hold+72)*94/72),y+1,2,13);
        }
      }
    });
    const now = performance.now();
    if (now - last >= 60) {
      last = now;
      history[next] = loudest;
      next = (next + 1) % history.length;
    }
    ctx.strokeStyle = "#ffc068";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < history.length; i++) {
      const x = 26 + i * 9, y = 509 - Math.max(0, (72 + history[(next + i) % history.length]) * .68);
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#a9bbd0";
    ctx.fillText("MAX RMS HISTORY  /  PEAK HOLD · CLIP · dBFS", 26, 529);
  };
}
