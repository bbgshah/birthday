import type { Engine } from "./engine";
import { CH8 } from "./devices/shared";

// Passive signal lamps share the engine's cached peak samples with the field monitor.
export function createScopes(e: Engine, panels: CanvasRenderingContext2D[]) {
  const source = e.port(e.dev("ms"), "hdmi"), outputs = e.dev("spk").ports;
  const spectrum = new Float32Array(512);
  const cache = ["", ""];
  return (k: number) => {
    const c = panels[k], on = !!e.dev("pow").st.main && !!e.ctx;
    const labels = k === 0 ? ["L", "R"] : CH8;
    const levels = k === 2 ? [] : labels.map((_, i) => {
      const peak = !on ? -120 : k === 0 ? e.pk(source, i) : e.pk(outputs[i]);
      return peak > -1 ? 3 : peak > -24 ? 2 : peak > -72 ? 1 : 0;
    });
    if (k < 2) {
      const key = Number(on) + levels.join("");
      if (cache[k] === key) return false;
      cache[k] = key;
    }
    c.fillStyle = "#111419"; c.fillRect(0,0,420,160);
    c.fillStyle = "#96b1c4"; c.font = "bold 15px monospace";
    c.fillText(["01   HDMI   /   INPUT", "02   OUTPUT   /   SIGNAL", "03   LFE   /   0–400 Hz"][k],19,28);
    if (k < 2) {
      const step = 384 / labels.length;
      labels.forEach((label,i) => {
        const x = 18 + (i + .5) * step;
        c.fillStyle = "#030509"; c.fillRect(x-step*.42,47,step*.84,56);
        c.fillStyle = ["#233037","#38bba9","#73eaff","#ff5454"][levels[i]];
        c.fillRect(x-step*.29,70,step*.58,10);
        c.fillStyle = "#b9ccda"; c.fillText(label,x-label.length*4.5,132);
      });
      return true;
    }
    c.fillStyle = "#03121c"; c.fillRect(16,39,388,104);
    if (on) {
      const peak = e.pk(outputs[3]);
      outputs[3].an![0].getFloatFrequencyData(spectrum);
      const bins = Math.max(1, Math.round(400*1024/e.ctx!.sampleRate));
      for (let i=0;i<bins;i++) {
        const height = Math.min(24, Math.round((90+spectrum[i])/3.75));
        for (let j=0;j<24;j++) {
          c.fillStyle = j >= height ? "#102631" : j < 18 ? "#6ccaff" : "#ff8176";
          c.fillRect(18+i*384/bins,137-j*4,384/bins-3,3);
        }
      }
      c.fillStyle = "#6ccaff"; c.fillText(peak < -90 ? "—" : peak.toFixed(1)+" dB", 312, 28);
    }
    return true;
  };
}
