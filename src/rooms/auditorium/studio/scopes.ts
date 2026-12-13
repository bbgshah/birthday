import type { Engine } from "./engine";

// Passively monitor the programme bus and the speaker-panel LFE return.
// The same analyser nodes supply both the rack and console meters.
export function createScopes(e: Engine, panels: CanvasRenderingContext2D[]) {
  const left = new Float32Array(1024), right = new Float32Array(1024);
  const spectrum = new Float32Array(512);
  const ports = [e.port(e.dev("ms"), "hdmi"), e.port(e.dev("spk"), "s4")];
  const titles = ["01   PROGRAMME   /   L + R", "02   PHASE   /   M + S", "03   LFE   /   0–400 Hz"];
  const colors = ["#5bfec9", "#f7b754", "#6ccaff"];
  return () => {
    const on = !!e.dev("pow").st.main && !!e.ctx;
    if (on) {
      e.lvl(ports[0]); e.lvl(ports[1]);
      ports[0].an![0].getFloatTimeDomainData(left);
      ports[0].an![1].getFloatTimeDomainData(right);
      ports[1].an![0].getFloatFrequencyData(spectrum);
    }
    let lr = 0, ll = 0, rr = 0;
    for (let i = 0; i < 1024; i++) {
      lr += left[i]*right[i]; ll += left[i]**2; rr += right[i]**2;
    }
    const gain = Math.min(100, .17 / Math.sqrt(Math.max(ll, rr, .001) / 1024));
    panels.forEach((c,k) => {
      c.fillStyle = "#172437"; c.fillRect(0,0,420,160);
      c.fillStyle = "#03121c"; c.fillRect(6,6,408,148);
      c.fillStyle = on ? colors[k] : "#72808a"; c.font = "bold 15px monospace";
      c.fillText(titles[k],19,28);
      if (!on) return;
      c.save(); c.beginPath(); c.rect(17,39,386,104); c.clip();
      c.strokeStyle = "#1e3641"; c.lineWidth = 1;
      for (let i=0;i<12;i++) c.strokeRect(18+i*32,40,32,102);
      for (let i=0;i<4;i++) c.strokeRect(18,40+i*25,384,25);
      c.lineWidth = 2; c.strokeStyle = colors[k];
      if (k === 0) {
        [left,right].forEach((samples,j) => {
          c.beginPath(); c.strokeStyle = j ? colors[2] : colors[0];
          for (let i=0;i<1024;i+=4) c.lineTo(18+i*.375,66+j*50-samples[i]*gain*65);
          c.stroke();
        });
      } else if (k === 1) {
        c.beginPath();
        for (let i=0;i<1024;i+=3) c.lineTo(210+(left[i]-right[i])*gain*90,91-(left[i]+right[i])*gain*70);
        c.stroke();
      } else {
        const bins = Math.max(1, Math.round(400*1024/e.ctx!.sampleRate));
        for (let i=0;i<bins;i++) {
          const height = Math.max(0, Math.min(24, Math.round((90+spectrum[i])/3.75)));
          for (let j=0;j<height;j++) {
            c.fillStyle = j < 18 ? colors[2] : colors[1];
            c.fillRect(18+i*384/bins,137-j*4,384/bins-3,3);
          }
        }
      }
      c.restore();
      const value = k === 0 ? e.ctx!.sampleRate / 1000 + " kHz" :
        k === 1 ? ll*rr > 1e-10 ? (lr/Math.sqrt(ll*rr)).toFixed(2) : "—" :
        e.pk(ports[1]) < -90 ? "—" : e.pk(ports[1]).toFixed(1)+" dB";
      c.fillText(value, 312, 28);
    });
  };
}
