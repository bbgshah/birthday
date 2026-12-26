import { BANKS, BANK_WIDTH, CHANNELS, CHANNEL_COUNT } from "../channels";
import { lcd } from "../gfx";
import type { DevDef } from "../types";
import { I, O, cabled, plain, power, range, tog } from "./shared";

export const PCM_SOURCE: DevDef = {
  id: "stems", model: "PCM Transport", name: `${CHANNEL_COUNT}-stem Playback`, U: 2, stage: 1,
  ports: [
    ...range(BANKS, i => O("b" + i, "PCM OUT " + (i + 1), "pcm", "digital", BANK_WIDTH)),
    O("dry", "DryTransientBus", "xlr", "line"), O("wet", "ReverbSendBus", "xlr", "line"),
  ],
  ctls: [],
  info: (d, e) => [power(e, d), `Open a ${CHANNEL_COUNT}–${CHANNEL_COUNT + 2} channel PCM WAV on the left console`],
};

export const STAGEBOX: DevDef = {
  id: "io", model: "Stagebox " + CHANNEL_COUNT, name: `${CHANNEL_COUNT}-channel I/O · Gallery cable patch`, U: 6, stage: 2,
  ports: [
    ...range(BANKS, i => I("b" + i, "PCM IN " + (i + 1), "pcm", "digital", BANK_WIDTH)),
    ...CHANNELS.map((name, i) => O("o" + (i + 1), "XLR " + name, "xlr", "line")),
  ],
  ctls: [],
  ready(_d, e) { const pdu = e.dev("pdu"); return Boolean(pdu.st.a || pdu.st.b); },
  init(d, e) {
    const ctx = e.ctx!;
    for (let bank = 0; bank < BANKS; bank++) {
      const splitter = ctx.createChannelSplitter(BANK_WIDTH);
      e.port(d, "b" + bank).node.connect(splitter);
      for (let lane = 0; lane < BANK_WIDTH; lane++) {
        splitter.connect(e.port(d, "o" + (bank * BANK_WIDTH + lane + 1)).node, lane);
      }
    }
  },
  info: (d, e) => [power(e, d), `${cabled(d, range(BANKS, i => "b" + i))}/${BANKS} PCM links`,
    `${cabled(d, range(CHANNELS.length, i => "o" + (i + 1)))}/${CHANNEL_COUNT} lines patched to the amplifier bank`],
};

export const CLOCK: DevDef = {
  id: "clock", model: "Clock & Telemetry", name: "Sample Clock / Sync Diagnostics", U: 2, stage: 1, ports: [], ctls: [],
  info: (d, e) => {
    const latency=e.latency();
    const ms=(v:number|undefined)=>v===undefined?"—":v+" ms";
    return [power(e,d),e.ctx?`${e.ctx.sampleRate} Hz AudioContext master`:"Clock on standby",
      latency?`Base ${ms(latency.baseMs)} · output ${ms(latency.outputMs)} · quantum ${latency.quantumMs?.toFixed(2)} ms`:"Audio latency unavailable",
      e.dev("avp").n.workState??"DSP on standby",e.dev("stems").n.transportStatus??"No discrete programme loaded"];
  },
  art(d, e, c, w, h) {
    plain(d, e, c, w, h);
    lcd(c, 260, 12, w - 282, h - 24, d.def.info!(d, e).slice(1));
  },
};

export const REDUNDANT_POWER: DevDef = {
  id: "pdu", model: "Dual Feed PDU", name: "A/B Power and Network Distribution", U: 2, stage: 0, ports: [], ctls: [tog("a", "Feed A", 1), tog("b", "Feed B", 1)],
  info: (d, e) => [e.dev("pow").st.main ? `Feed A ${d.st.a ? "on" : "off"} · Feed B ${d.st.b ? "on" : "off"}` : "A/B distribution on standby"],
};
