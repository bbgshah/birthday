import PCMWorker from "./pcm-worker.ts?worker";
import { BANKS, BANK_WIDTH, CHANNEL_COUNT } from "./channels";
import { STEM_INPUT } from "./devices/processing";
import type { Engine } from "./engine";
import { readPCM, type PCMFormat } from "./pcm";

type Clip = { file: File; format: PCMFormat };
type Block = { frame: number; count: number; planes: Float32Array<ArrayBuffer>[]; short: boolean };

export function createStemTransport(e: Engine) {
  const source = e.dev("stems"), avp = e.dev("avp");
  let clip: Clip | undefined, worker: Worker | undefined, cancelRead: (() => void) | undefined;
  let loadId = 0, playId = 0, timer = 0, frame = 0, scheduled = 0, misses = 0;
  let origin: number | undefined;
  let playing = false;
  const nodes = new Set<AudioBufferSourceNode>();

  const currentFrame = () => origin === undefined || !clip ? frame :
    Math.min(clip.format.frames, Math.max(frame, Math.floor((e.ctx!.currentTime - origin) * clip.format.rate)));
  function stop(at = currentFrame()) {
    playId++;
    playing = false;
    frame = at;
    origin = undefined;
    clearTimeout(timer);
    cancelRead?.();
    worker?.terminate();
    worker = undefined;
    for (const node of nodes) { node.onended = null; node.stop(); node.disconnect(); }
    nodes.clear();
  }
  function report(status: string) { source.n.transportStatus = status; }

  async function read(media: Clip, start: number): Promise<Block> {
    const count = Math.min(Math.floor(media.format.rate / 4), media.format.frames - start);
    const decoder = worker ??= new PCMWorker();
    return new Promise<Block>((resolve, reject) => {
      const done = () => { cancelRead = undefined; decoder.onmessage = decoder.onerror = null; };
      const failed = () => { done(); reject(new Error("Could not read the PCM programme")); };
      cancelRead = failed;
      decoder.onerror = failed;
      decoder.onmessage = ({ data }) => {
        if (data.error) { failed(); return; }
        done();
        resolve({ frame: start, count, planes: data.planes, short: data.short });
      };
      decoder.postMessage({ ...media, frame: start, count });
    });
  }

  function schedule(ctx: AudioContext, format: PCMFormat, block: Block) {
    const rate = format.rate;
    const intended = origin! + block.frame / rate;
    const safeTime = Math.ceil((ctx.currentTime + .025) * rate) / rate;
    const skip = Math.max(0, Math.round((safeTime - intended) * rate));
    if (skip > 0 || block.short) misses++;
    if (skip >= block.count) return;
    const banks = BANKS + format.channels - CHANNEL_COUNT;
    for (let bank = 0; bank < banks; bank++) {
      const width = bank < BANKS ? BANK_WIDTH : 1;
      const buffer = ctx.createBuffer(width, block.count, rate);
      const first = bank < BANKS ? bank * BANK_WIDTH : CHANNEL_COUNT + bank - BANKS;
      for (let lane = 0; lane < width; lane++) buffer.copyToChannel(block.planes[first + lane], lane);
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(e.port(source, bank < BANKS ? "b" + bank : bank === BANKS ? "dry" : "wet").node);
      nodes.add(node);
      node.onended = () => { nodes.delete(node); node.disconnect(); };
      node.start(intended + skip / rate, skip / rate);
    }
  }

  async function fill(id: number) {
    const ctx = e.ctx!, media = clip!;
    const { rate, frames } = media.format;
    try {
      const pending: Block[] = [];
      while (id === playId && scheduled < frames && scheduled < currentFrame() + 2 * rate) {
        // Drop only frames already missed. Never shift an entire bank or catch up by replaying it.
        if (origin !== undefined && scheduled < currentFrame()) {
          misses++;
          scheduled = currentFrame();
        }
        if (scheduled === frames) break;
        const block = await read(media, scheduled);
        if (id !== playId) return;
        scheduled += block.count;
        if (origin === undefined) pending.push(block);
        else schedule(ctx, media.format, block);
      }
      if (id !== playId) return;
      if (pending.length) {
        origin = (Math.ceil((ctx.currentTime + .12) * rate) - pending[0].frame) / rate;
        for (const block of pending) schedule(ctx, media.format, block);
      }
      if (currentFrame() >= frames) { stop(frames); report("Programme ended"); return; }
      report(misses ? `Playing · ${misses} late or incomplete blocks` : "Playing · sample clock locked");
      timer = window.setTimeout(() => void fill(id), 150);
    } catch {
      if (id === playId) { stop(); report("Could not read the PCM programme"); }
    }
  }

  e.subs.add(() => {
    if (playing && (!e.pwr(source) || !e.pwr(avp) || avp.st.in !== STEM_INPUT || !avp.n.dsp)) {
      stop();
      report("Programme paused");
    }
  });

  return {
    async load(file: File) {
      const id = ++loadId;
      const ctx = e.ensure();
      report("Reading PCM header");
      try {
        const format = await readPCM(file, ctx.sampleRate);
        if (id !== loadId) return;
        stop(0);
        clip = { file, format };
        report("Ready");
      } catch (error) {
        if (id === loadId) report(error instanceof Error ? error.message : "Could not read the WAV file");
      }
    },
    play() {
      if (!clip || playing) return;
      const ctx = e.ensure();
      if (!e.pwr(source) || !e.pwr(avp) || !avp.n.dsp || !e.dev("pa").n.ready || ctx.state !== "running") {
        report("Power the rack and wait for the DSP and amplifiers");
        return;
      }
      e.set(e.dev("ms"), "play", 0);
      e.stopTests();
      e.set(avp, "in", STEM_INPUT);
      if (frame >= clip.format.frames) frame = 0;
      misses = 0;
      scheduled = frame;
      playing = true;
      report("Buffering PCM");
      void fill(++playId);
    },
    pause() { if (playing) { stop(); report("Programme paused"); } },
    seek(seconds: number) {
      if (!clip || !Number.isFinite(seconds)) return;
      const resume = playing;
      stop(Math.round(Math.min(clip.format.frames, Math.max(0, seconds * clip.format.rate))));
      if (resume && frame < clip.format.frames) this.play();
    },
    state() {
      const rate = clip?.format.rate ?? 1;
      return { playing, duration: (clip?.format.frames ?? 0) / rate, time: currentFrame() / rate,
        title: clip?.file.name ?? "", status: source.n.transportStatus ?? "",
        sampleRate:clip?.format.rate,channelCount:clip?.format.channels };
    },
  };
}
