import workletUrl from "../discrete-worklet.ts?worker&url";
import { BANKS, BANK_WIDTH, CHANNEL_COUNT, HDMI_CHANNELS, LAYOUT, channelGroup, isSub } from "../channels";
import type { DevDef } from "../types";
import { safeSample } from "../discrete";
import {calibrationGain} from "../audio-reliability.ts";
import { renderer } from "../motion";
import { DB, G } from "../util";
import { face, ladder, lcd, led, txt } from "../gfx";
import { pinkBuf } from "../audio";
import { I, O, tog, sel, knob, range, OUT, NOUT, S, power, cabled } from "./shared";

// Four discrete PCM banks keep every Web Audio bus below its channel-count limit.
export const STEM_INPUT = 6;
const AVIN = ["HDMI 1", "HDMI 2", "HDMI 3", "HDMI 4", "COAX", "OPTICAL", `${CHANNEL_COUNT} PCM stems`, "Stereo line"];
const AVPORT = ["h1", "h2", "h3", "h4", "coax", "opt"];
const TT = ["Off", "Cycle", ...OUT];
export const AVP: DevDef = {
  id: "avp", model: "Object Renderer " + CHANNEL_COUNT, name: LAYOUT + " A/V Processor", U: 8, stage: 2, anim: true,
  ports: [
    ...range(4, k => I("h" + (k + 1), "HDMI IN " + (k + 1), "hdmi", "hdmi", 8)),
    I("coax", "COAX IN", "rca", "digital", 2), I("opt", "OPTICAL IN", "toslink", "digital", 2),
    I("sl", "STEREO IN L", "rca", "line"), I("sr", "STEREO IN R", "rca", "line"),
    I("dry", "DryTransientBus · C", "xlr", "line", 1), I("wet", "ReverbSendBus", "xlr", "line", 1),
    ...range(BANKS, bank => I("b" + bank, "PCM IN " + (bank + 1), "pcm", "digital", BANK_WIDTH)),
    O("ho", "HDMI OUT", "hdmi", "hdmi", 8),
    ...range(BANKS, bank => O("p" + bank, "PCM OUT " + (bank + 1), "pcm", "digital", BANK_WIDTH)),
  ],
  ctls: [sel("in", "Input", AVIN, 0), knob("vol", "Volume", -80, 10, -30, "dB", { step: .5 }),
    tog("mu", "Mute"), tog("surround", "Object upmix", 1), knob("sub", "LFE trim", -12, 12, 0, "dB", { step: .5 }), sel("tt", "Test tone", TT),
    ...range(NOUT, i => knob("tr" + i, "Trim " + OUT[i], -12, 12, 0, "dB", { step: .5, grp: channelGroup(i) }))],
  init(d, e) {
    const c = e.ctx!, n = d.n, P = (i: string) => e.port(d, i).node;
    const digital = G(c, 1, 8), videoSplit = c.createChannelSplitter(8);
    const banks = range(BANKS, () => c.createChannelMerger(BANK_WIDTH)) as ChannelMergerNode[];
    const stemGates = range(BANKS, bank => {
      const gain = G(c, 0, BANK_WIDTH);
      P("b" + bank).connect(gain);
      return gain;
    }) as GainNode[];
    const route = (source: AudioNode, output: number, channel: number) =>
      source.connect(banks[Math.floor(channel / BANK_WIDTH)], output, channel % BANK_WIDTH);
    const selectors = AVPORT.map((id, i) => {
      const gate = G(c, 0, i < 4 ? 8 : 2);
      P(id).connect(gate).connect(digital);
      return gate;
    });
    digital.connect(videoSplit);
    // HDMI picture and sound always follow the same upstream media element.
    digital.connect(P("ho"));
    // The stereo bypass is live until the object processor is connected.
    const curve = new Float32Array(4097);
    const limiterRange = 32;
    for (let i = 0; i < curve.length; i++) curve[i] = safeSample(limiterRange * (2 * i / (curve.length - 1) - 1));
    const mediaBanks = range(BANKS, bank => {
      const merger = c.createChannelMerger(BANK_WIDTH), limit = c.createWaveShaper();
      limit.curve = curve;
      merger.connect(limit).connect(P("p" + bank));
      return merger;
    }) as ChannelMergerNode[];
    const media = range(NOUT, channel => {
      const trim = G(c, 0, 1);
      trim.connect(mediaBanks[Math.floor(channel / BANK_WIDTH)], 0, channel % BANK_WIDTH);
      return trim;
    }) as GainNode[];
    const stereo = [G(c, 1, 1), G(c, 1, 1)] as const;
    const line = [G(c, 0, 1), G(c, 0, 1)];
    P("sl").connect(line[0]); P("sr").connect(line[1]);
    stereo.forEach((gain, i) => {
      videoSplit.connect(gain, i);
      line[i].connect(gain);

    });
    for (let i = 2; i < HDMI_CHANNELS.length; i++) videoSplit.connect(media[HDMI_CHANNELS[i]], i);
    const surround = renderer(c, stereo, media, videoSplit);
    const calibration = G(c, 1, 1);
    const test = range(NOUT, i => {
      const gain = G(c, 0, 1);
      calibration.connect(gain); route(gain, 0, i);
      return gain;
    }) as GainNode[];
    const live = banks.map(bank => { const gain = G(c, 0, BANK_WIDTH); bank.connect(gain); return gain; });
    const dry = G(c, 0, 1), wet = G(c, 0, 1);
    P("dry").connect(dry); P("wet").connect(wet);
    Object.assign(n, { selectors, stemGates, line, media, surround, live, dry, wet, test, calibration, workState: "Loading DSP" });
    const fail = () => { n.dsp?.disconnect(); n.dsp = undefined; n.workState = "Stem DSP unavailable · media ready"; e.emit(); };
    if (!c.audioWorklet) { fail(); return; }
    void c.audioWorklet.addModule(workletUrl).then(() => {
      const dsp = new AudioWorkletNode(c, "auditorium-discrete", {
        numberOfInputs: BANKS + 2, numberOfOutputs: BANKS,
        outputChannelCount: Array(BANKS).fill(BANK_WIDTH),
        channelCountMode: "max", channelInterpretation: "discrete",
      });
      live.forEach((node, bank) => {
        node.connect(dsp, 0, bank);
        stemGates[bank].connect(dsp, 0, bank);
        dsp.connect(P("p" + bank), bank);
      });
      dry.connect(dsp, 0, BANKS);
      wet.connect(dsp, 0, BANKS + 1);
      dsp.onprocessorerror = fail;
      n.dsp = dsp;
      n.workState = "LOCKED · " + c.sampleRate + " Hz";
      AVP.apply!(d, e);
      e.emit();
    }).catch(fail);
  },
  apply(d, e, id) {
    if (!e.ctx) return;
    const n = d.n, s = d.st, dsp = n.dsp as AudioWorkletNode | undefined;
    const on = e.pwr(d), programme = on && !s.tt && !s.mu, cycle = on && s.tt === 1;
    n.selectors.forEach((g: GainNode, k: number) => S(e, g.gain, Number(k === s.in && programme)));
    n.line.forEach((g: GainNode) => S(e, g.gain, Number(s.in === 7 && programme)));
    n.live.forEach((g: GainNode) => S(e, g.gain, Number(on && !s.mu && s.tt > 0)));
    // The processor's reference volume is -30 dB. At reference, peak
    // media enters the virtual hall at -6 dB before speaker attenuation.
    n.surround(Boolean(programme && s.in !== STEM_INPUT && s.surround && n.transmitting));
    for (let channel = 0; channel < NOUT; channel++) {
      const trim = n.media[channel] as GainNode;
      const gain = DB(s.vol + 24 + s["tr" + channel] + (isSub(channel) ? s.sub : 0));
      S(e, trim.gain, programme && s.in !== STEM_INPUT ? Math.min(32, gain) / 32 : 0);
    }
    n.stemGates.forEach((g: GainNode) => S(e, g.gain, Number(s.in === STEM_INPUT && programme)));
    S(e, n.dry.gain, Number(programme && s.in === STEM_INPUT));
    S(e, n.wet.gain, Number(programme && s.in === STEM_INPUT));
    if (on && s.tt && !s.mu && !n.noise) {
      const noise = n.noise = e.ctx.createBufferSource();
      noise.buffer = pinkBuf(e.ctx, 4);
      noise.loop = true;
      noise.connect(n.calibration);
      noise.start();
    } else if ((!on || !s.tt || s.mu) && n.noise) {
      n.noise.stop(); n.noise.disconnect(); n.noise = undefined;
    }
    if (cycle && !n.cyc) n.cyc = setInterval(() => { n.cs = ((n.cs ?? 0) + 1) % NOUT; AVP.apply!(d, e); }, 1100);
    if (!cycle && n.cyc) { clearInterval(n.cyc); n.cyc = 0; n.cs = 0; }
    const active = on && !s.mu && s.tt ? (cycle ? n.cs ?? 0 : s.tt - 2) : -1;
    for (let i = 0; i < NOUT; i++) {
      S(e, n.test[i].gain, active === i ? .6 : 0);
      const level=.5*DB(s.vol+s["tr"+i]+(isSub(i)?s.sub:0));
      const gain=s.tt?calibrationGain(level):level;
      if (dsp && n.sent?.[i] !== gain) {
        dsp.port.postMessage({ channel: i, gain });
        (n.sent ??= [])[i] = gain;
      }
    }
    if (id === "in" || id === "vol" || id === "mu") n.osdT = performance.now();
  },
  video(d, e) {
    // The HDMI picture remains routable while the discrete soundtrack input is selected.
    const k = d.st.in < 4 ? d.st.in : 0, v = e.video(e.port(d, "h" + (k + 1)));
    if (!v) return null;
    return performance.now() - (d.n.osdT ?? -1e9) < 3500
      ? { ...v, osd: [...v.osd, AVIN[d.st.in], d.st.mu ? "MUTE" : `VOL ${d.st.vol.toFixed(1)} dB`, LAYOUT] } : v;
  },
  meters: (d, e) => range(NOUT, i => ({ n: OUT[i], v: e.lvl(e.port(d, "p" + Math.floor(i / BANK_WIDTH)), i % BANK_WIDTH) })),
  info: (d, e) => [power(e, d), AVIN[d.st.in], d.n.workState ?? "DSP on standby",
    d.st.in !== STEM_INPUT && d.st.surround && d.n.transmitting ? `Object upmix · ${CHANNEL_COUNT} speaker feeds` : "",
    `${cabled(d, range(BANKS, i => "p" + i))}/${BANKS} PCM trunks patched`, d.st.tt ? "Test tone active" : ""].filter(Boolean),
  art(d, e, c, w, h) {
    face(c, w, h);
    txt(c, d.def.model, 26, 28, 21, "#f2f4f8");
    txt(c, LAYOUT + " A/V PROCESSOR", 26, 58, 11, "#8b919b");
    const on = e.pwr(d);
    led(c, 232, 30, 5, on);
    lcd(c, 265, 12, w - 285, 60, on ? [AVIN[d.st.in], d.st.mu ? "MUTE" : d.n.workState ?? "DSP on standby"] : ["", ""]);
    const m = on ? d.def.meters!(d, e) : [];
    const step = (w - 44) / BANK_WIDTH, row = (h - 90) / BANKS;
    OUT.forEach((name, i) => {
      const x = 22 + i % BANK_WIDTH * step, y = 82 + Math.floor(i / BANK_WIDTH) * row;
      ladder(c, x + 5, y, step - 10, row - 21, m[i]?.v ?? -90, -90, 10);
      txt(c, name, x + step / 2, y + row - 9, 9, "#c3cbd1", "center");
    });
  },
};
