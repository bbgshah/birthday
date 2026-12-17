import type { Engine } from "./engine";
import { OUT } from "./devices/shared";

const lamps = ["#233037","#38bba9","#73eaff","#ff5454"];
const history = ["#102330","#194663","#197890","#2fbcb3","#81f0bf","#ffcd72","#ff7463"];
const stereo = ["L","R"];
const titles = ["01   HDMI   /   INPUT","02   7.1.4   /   OUTPUT","03   CHANNEL HISTORY   /   6 s"];

export function createScopes(e: Engine, panels: CanvasRenderingContext2D[]) {
  const source = e.port(e.dev("ms"), "hdmi"), outputs = e.dev("spk").ports;
  const cache = [-1,-1];
  let last = -Infinity, running = false;
  return (k: number, now: number) => {
    const c = panels[k], on = !!e.dev("pow").st.main && !!e.ctx;
    const header = () => {
      c.fillStyle = "#111419"; c.fillRect(0,0,420,160);
      c.fillStyle = "#96b1c4"; c.font = "bold 15px monospace";
      c.fillText(titles[k],19,28);
    };
    if (k < 2) {
      const labels = k === 0 ? stereo : OUT;
      let key = 0;
      for (let i = 0; i < labels.length; i++) {
        const peak = !on ? -120 : k === 0 ? e.pk(source,i) : e.pk(outputs[i]);
        key |= (peak > -1 ? 3 : peak > -24 ? 2 : peak > -72 ? 1 : 0) << (2*i);
      }
      if (cache[k] === key) return false;
      cache[k] = key;
      header();
      const cols = k ? 6 : 2, step = 384 / cols;
      labels.forEach((label,i) => {
        const x = 18 + (i % cols + .5) * step, y = k ? 39 + 58*Math.floor(i/6) : 47;
        c.fillStyle = "#030509"; c.fillRect(x-step*.42,y,step*.84,k ? 30 : 56);
        c.fillStyle = lamps[(key >> (2*i)) & 3];
        c.fillRect(x-step*.29,y+(k ? 10 : 23),step*.58,10);
        c.fillStyle = "#b9ccda"; c.fillText(label,x-label.length*4.5,y+(k ? 46 : 85));
      });
      return true;
    }
    // Scroll a bounded six-second strip. Each column is 1/15 s of speaker RMS.
    const reset = running !== on || now - last >= 6000;
    if (reset) {
      header();
      c.font = "bold 9px monospace";
      OUT.forEach((label,i) => c.fillText(label,12,47+i*9.3));
      last = now - 67;
      running = on;
    }
    if (!on) return reset;
    const steps = Math.floor((now - last)*.015);
    if (!steps) return reset;
    last += steps / .015;
    const dx = steps*4;
    if (dx < 360) c.drawImage(c.canvas,48+dx,39,360-dx,112,48,39,360-dx,112);
    c.fillStyle = "#111419"; c.fillRect(408-dx,39,dx,112);
    outputs.forEach((port,i) => {
      const level = Math.max(0, Math.min(6, Math.ceil((e.lvl(port)+72)/12)));
      c.fillStyle = history[level]; c.fillRect(404,39+i*9.3,4,8);
    });
    return true;
  };
}
