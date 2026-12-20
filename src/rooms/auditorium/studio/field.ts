import { isSub, LAYOUT, LEFT_SIDE, CHANNEL_COUNT as N, BANK_WIDTH } from "./channels";
import { AUDITORIUM as room, DECK_Y, LISTENER, SEATS } from "../layout";
import type { createStemTransport } from "./stem-transport";
import { STEM_INPUT } from "./devices/processing";
import type { createCinemaPlayer } from "../movie";
import { OUT } from "./devices/shared";
import { hallTrim } from "./devices/speakers";
import type { Engine } from "./engine";
import { motionFrame } from "./motion";
import { hallDistanceGain, hallVolumeGain } from "./spatial";

type Player = ReturnType<typeof createCinemaPlayer>;
const teal = "#60f6cc", white = "#e8eff8", amber = "#ffbb60", muted = "#91a9be";
const clock = (t: number) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const width = room.x2 - room.x1, depth = room.z2 - room.z1;

// Passive taps after the patch panel. Approximate energy at ear height on the
// seating deck using the same distance attenuation as the positional panners.
export function fieldDisplay(e: Engine, player: Player, stems: ReturnType<typeof createStemTransport>) {
  let c: CanvasRenderingContext2D;
  const channels = e.dev("spk").ports;
  const levels = new Float32Array(N), peaks = new Float32Array(N);
  const power = new Float32Array(N);
  const heat = document.createElement("canvas");
  heat.width = 64; heat.height = 48;
  const ctx = heat.getContext("2d")!, data = ctx.createImageData(64, 48);
  // Build the grid only when Transmit is visible. Reuse each speaker's
  // contribution until it has moved at least 10 cm since its last update.
  const previous = new Float32Array(3 * N).fill(Infinity);
  let weights: Float32Array | undefined;
  function updateWeights(frame: Float32Array) {
    const grid = weights ??= new Float32Array(heat.width * heat.height * N);
    for (let j = 0; j < N; j++) {
      const k = j * 3, x = frame[k], y = frame[k + 1], z = frame[k + 2];
      if (Math.hypot(x - previous[k], y - previous[k + 1], z - previous[k + 2]) < .1) continue;
      previous[k] = x; previous[k + 1] = y; previous[k + 2] = z;
      const dy = DECK_Y + 1.2 - y;
      for (let row = 0; row < heat.height; row++) {
        const dz = room.z2 - (row + .5) * depth / heat.height - z;
        const yz = dy * dy + dz * dz;
        for (let col = 0; col < heat.width; col++) {
          const dx = room.x1 + (col + .5) * width / heat.width - x;
          grid[(row * heat.width + col) * N + j] = hallDistanceGain(j, Math.sqrt(dx * dx + yz)) ** 2;
        }
      }
    }
    return grid;
  }
  const label = (s: string, x: number, y: number, size = 15, color = muted, max = 460) => {
    c.font = '600 ' + size + 'px monospace'; c.fillStyle = color; c.fillText(s, x, y, max);
  };
  const box = (x: number, y: number, w: number, h: number, fill: string) => {
    c.fillStyle = fill; c.fillRect(x, y, w, h);
  };
  const dot = (x: number, y: number, r: number, color: string) => {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill();
  };
  const energy = new Float32Array(64 * 48);
  function coverage(frame: Float32Array) {
    const grid = updateWeights(frame);
    // Convert smoothed dB levels to relative power before summing, then compress for display.
    const volume = e.dev("hall-volume").st;
    const master = hallVolumeGain(volume.master);
    for (let j = 0; j < N; j++) {
      const gain = master * hallVolumeGain(hallTrim(volume, OUT[j]));
      power[j] = levels[j] < .01 ? 0 : 10 ** ((levels[j] * 66 - 72) / 10) * gain ** 2;
    }
    let max = 0;
    for (let i = 0; i < energy.length; i++) {
      let v = 0;
      for (let j = 0; j < N; j++) v += grid[i * N + j] * power[j];
      energy[i] = v;
      max = Math.max(max,v);
    }
    const brightness = clamp((Math.log10(max + 1e-12)+7)/3);
    for (let i=0;i<energy.length;i++) {
      const t = brightness * clamp(1 + Math.log10((energy[i]+1e-12)/(max+1e-12))), p = i * 4;
      data.data[p] = 6 + 249 * clamp((t - .53) * 2.7);
      data.data[p+1] = 16 + 207 * Math.sin(t * 2.5);
      data.data[p+2] = 29 + 180 * Math.sin(t * Math.PI);
      data.data[p+3] = 255;
    }
    ctx.putImageData(data, 0, 0);
  }
  function drawMap(frame: Float32Array) {
    c.drawImage(heat, 68, 384, 376, 272);
    c.strokeStyle = "#94e8ff66";
    for (let j = 0; j < 8; j++) c.strokeRect(68 + j * 47, 384, 47, 272);
    for (let j = 0; j < 6; j++) c.strokeRect(68, 384 + j * 45.33, 376, 45.33);
    for (let k = 0; k < N * 3; k += 3) {
      // Project external carriages onto their vents on the room plan.
      dot(68 + clamp((frame[k] - room.x1) / width) * 376,
          384 + clamp((room.z2 - frame[k + 2]) / depth) * 272, 4, white);
    }
    for (const seat of SEATS) box(64 + (seat.x - room.x1) / width * 376, 379 + (room.z2 - seat.z) / depth * 272, 9, 11, "#13202e");
    box(72, 414, 4, 212, white);
  }
  let last = 0, lastMap = -Infinity;
  // The labels, chassis and screw heads are fixed for each display size and power state.
  const bases = new WeakMap<HTMLCanvasElement, { layer: HTMLCanvasElement; on: boolean }>();
  function backdrop(target: CanvasRenderingContext2D, on: boolean) {
    const cached = bases.get(target.canvas);
    if (!cached || cached.on !== on) {
      const layer = cached?.layer ?? document.createElement("canvas");
      layer.width = target.canvas.width;
      layer.height = target.canvas.height;
      c = layer.getContext("2d")!;
      c.setTransform(target.getTransform());
      printFace(on);
      bases.set(target.canvas,{layer,on});
    }
    c = target;
    c.drawImage(bases.get(target.canvas)!.layer,0,0,512,1024);
  }
  function printFace(on: boolean) {
    box(0, 0, 512, 1024, "#121820");
    for (const [y, h] of [[8, 315], [335, 356], [704, 152], [870, 145]]) {
      box(7, y, 498, h, "#36404c"); box(9, y+2, 494, h-4, "#070f19");
      for (const x of [17, 495]) for (const yy of [y+12, y+h-12]) dot(x, yy, 3, "#758491");
    }
    label("RTW  TM9    /    " + LAYOUT + "  FIELD", 32, 40, 19, white);
    label("SPEAKER TAPS", 353, 40, 14, on ? teal : muted);
    label("EST. COVERAGE   /   DECK", 32, 369, 19, white);
    label("RELATIVE", 368, 369);
    label("DORROUGH    /    PEAK + RMS", 31, 727, 16, white);
    label("TASCAM  CD-400U", 31, 901, 16, white);
  }
  const discrete = () => e.dev("avp").st.in === STEM_INPUT ? stems.state() : undefined;
  function draw(now: number, target: CanvasRenderingContext2D) {
    const dt = Math.min(1, (now - last) / 1000); last = now;
    const on = !!e.dev("pow").st.main;
    const stem = discrete(), media = player.media();
    const duration = stem?.duration ?? (media && Number.isFinite(media.duration) ? media.duration : 0);
    const time = stem?.time ?? media?.currentTime ?? 0;
    channels.forEach((port, i) => {
      const db = on ? e.lvl(port) : -90;
      const v = clamp((db + 72) / 66);
      levels[i] += (v - levels[i]) * (1 - Math.exp(-dt / (v > levels[i] ? .025 : .19)));
      peaks[i] = Math.max(on ? clamp((e.pk(port) + 72) / 72) : 0, peaks[i] - dt * .6);
    });
    backdrop(target,on);
    if (on) {
      const project = (x: number, y: number, z: number) =>
        [255 + (room.z - z) * 13 + (x - room.x) * 6, 214 + (x - room.x) * 4 + (z - room.z) * 2 - y * 12];
      const line = (a: number[], b: number[], color: string) => {
        c.strokeStyle = color; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      };
      const corners = [[room.x1, room.z1], [room.x2, room.z1], [room.x2, room.z2], [room.x1, room.z2]];
      corners.forEach(([x,z], i) => {
        const [u,v] = corners[(i+1)%4];
        line(project(x,0,z), project(u,0,v), "#51718a");
        line(project(x,0,z), project(x,room.height,z), "#385066");
      });
      const center = project(LISTENER.x, DECK_Y + 1.2, room.z);
      const frame = motionFrame();
      for (let j = 0; j < N; j++) {
        const k = 3 * j;
        const p = project(frame[k], frame[k + 1], frame[k + 2]);
        line(center, p, levels[j] > .04 ? "#39897f" : "#213344");
        dot(p[0], p[1], 5 + levels[j] * 17, "#63ffd43d");
        dot(p[0], p[1], 3 + levels[j] * 7, levels[j] > .04 ? teal : muted);
        if (j < LEFT_SIDE || isSub(j)) {
          label(OUT[j], p[0] - 11, p[1] + 16, 10, white);
        }
      }
      dot(center[0], center[1], 5, amber);
      if (player.transmitting && now - lastMap >= 166) { coverage(frame); lastMap = now; }
      if (player.transmitting) drawMap(frame);
      else {
        label("HALL MUTED", 175, 504, 25, white);
        label("Choose Transmit to map the hall", 84, 540, 18);
      }
      if (player.transmitting) { label("SCREEN", 68, 679, 13); label("REAR", 404, 679, 13); }
      channels.forEach((_, i) => {
        const x = 30 + (i % BANK_WIDTH) * 28.5, y = 742 + Math.floor(i / BANK_WIDTH) * 25;
        box(x, y, 17, 13, "#1f3343");
        box(x, y + 13 - levels[i] * 13, 17, levels[i] * 13, peaks[i] > .97 ? "#ff6859" : teal);
        box(x, y + 13 - peaks[i] * 13, 17, 2, amber);
        label(OUT[i], x - 2, y + 22, 8, muted, 24);
      });
    }
    label(!on ? "STANDBY" : player.transmitting ? "TRANSMIT" : "PREVIEW", 377, 901, 15, on ? teal : muted);
    label(stem?.title || player.title || "Open media", 32, 935, 20, white, 442);
    box(30, 949, 82, 49, "#193f42");
    const active = stem?.title ? stem.playing : media && !media.paused;
    const loaded = stem?.title || media;
    label(!loaded ? "OPEN" : active ? "PAUSE" : "PLAY", 43, 980, 18, teal);
    box(133, 959, 339, 10, "#273849");
    if (duration) box(133, 959, 339 * clamp(time / duration), 10, teal);
    label(clock(time) + "  /  " + clock(duration), 133, 993, 16, amber);
  }
  function touch(x: number, y: number) {
    if (y < 870) return;
    const stem = discrete();
    if (stem?.title) {
      if (x < 125) {
        if (stem.playing) stems.pause();
        else { player.pause(); stems.play(); }
      } else if (y > 941) stems.seek(clamp((x - 133) / 339) * stem.duration);
      return;
    }
    const m = player.media();
    if (!m) player.pick();
    else if (x < 125) player.togglePlayback();
    else if (y > 941 && Number.isFinite(m.duration)) player.seekMedia(clamp((x - 133) / 339) * m.duration);
  }
  return { draw, touch };
}
