import { CHANNEL_COUNT, CENTRE, HEIGHT, LEFT, LEFT_SIDE, LFE, REAR, RIGHT, RIGHT_SIDE, TOP } from "./channels.ts";
import { F, G } from "./util.ts";

type Feed = "centre" | "screenSide" | "sideBody" | "sideDetail" | "sideLeft" | "sideRight" | "rearBody" | "rearAir" | "rearLeft" | "rearRight" | "room"
  | "heightBody" | "heightAir" | "heightLeft" | "heightRight"
  | "topBody" | "topAir" | "topLeft" | "topRight" | "upperRoom"
  | "bassFrontL" | "bassFrontR" | "bassRearL" | "bassRearR";
type Send = readonly [feed: Feed, gain: number];
const SUB_SENDS: readonly Send[] = [["bassFrontL", .38], ["bassFrontR", .38], ["bassRearL", .24], ["bassRearR", .24]];

// Keep full-band stereo at L/R. Additional speakers derive different blends
// of the side signal and a quiet room bed, with no tapped or delayed replicas.
export function mediaSends(channel: number): readonly Send[] {
  if (!Number.isInteger(channel) || channel < 0 || channel >= CHANNEL_COUNT || channel === LEFT || channel === RIGHT) return [];
  if (channel < RIGHT) {
    if (channel === CENTRE) return [["centre", .48]];
    const left = channel < CENTRE;
    return [["screenSide", left ? .16 : -.16], [left ? "sideLeft" : "sideRight", .12]];
  }
  if (channel < REAR) {
    const right = channel >= RIGHT_SIDE;
    const depth = (channel - (right ? RIGHT_SIDE : LEFT_SIDE)) / 4;
    const sign = right ? -1 : 1;
    // Panned instruments and effects (stereo minus the centre image) stay on their own side.
    // Neighbouring speakers lean on different bands, so each one reads as its own source.
    const lean = channel % 2 ? .04 : -.04;
    return [["sideBody", sign * (.09 + .10 * depth - lean)], ["sideDetail", sign * (.16 - .09 * depth + lean)], [right ? "sideRight" : "sideLeft", .22 - .06 * depth], ["room", .008]];
  }
  if (channel < LFE) {
    const pan = (REAR + 3 - channel) / 3;
    return [["rearBody", pan * .17], ["rearAir", pan * .07], ...(pan ? [[pan > 0 ? "rearLeft" : "rearRight", .15 * Math.abs(pan)] as Send] : []),
      ["room", .008 + (1 - Math.abs(pan)) * .016]];
  }
  if (channel < HEIGHT) return [SUB_SENDS[channel - LFE]];
  if (channel < TOP) {
    const wall = channel - HEIGHT, sign = wall < 4 ? 1 : -1, depth = (wall % 4) / 3;
    return [["heightBody", sign * (.07 + .08 * depth)], ["heightAir", sign * (.15 - .07 * depth)], [sign > 0 ? "heightLeft" : "heightRight", .13], ["upperRoom", .01]];
  }
  const tile = channel - TOP, sign = tile < 4 ? 1 : -1, depth = (tile % 4) / 3;
  return [["topBody", sign * (.065 + .07 * depth)], ["topAir", sign * (.13 - .06 * depth)], [sign > 0 ? "topLeft" : "topRight", .13], ["upperRoom", .014]];
}

export function connectMediaSurround(c: AudioContext, stereo: readonly [AudioNode, AudioNode], outputs: readonly AudioNode[]) {
  const left = G(c, 0, 1), right = G(c, 0, 1);
  stereo[0].connect(left); stereo[1].connect(right);
  const mix = (a: AudioNode, aGain: number, b: AudioNode, bGain: number) => {
    const sum = G(c, 1, 1);
    a.connect(G(c, aGain, 1)).connect(sum);
    b.connect(G(c, bGain, 1)).connect(sum);
    return sum;
  };
  const mid = mix(left, .5, right, .5), side = mix(left, .5, right, -.5);
  const band = (node: AudioNode, low: number, high: number) =>
    node.connect(F(c, "highpass", low)).connect(F(c, "lowpass", high));

  // A fast envelope compared with the running programme level ducks the
  // room feeds during attacks. Front channels never pass through this gain.
  const rectified = (channel: AudioNode) => {
    const shaper = c.createWaveShaper();
    shaper.curve = Float32Array.of(1, 0, 1);
    return band(channel, 140, 7400).connect(shaper);
  };
  const detected = mix(rectified(left), .5, rectified(right), .5);
  // The envelope must be smooth: feeding raw rectified audio into the gain
  // modulates the room feeds at audio rate, which sounds thin, hissy and cracked.
  const fast = detected.connect(F(c, "lowpass", 40, .5));
  const average = detected.connect(F(c, "lowpass", 7, .5));
  const onset = mix(fast, 1, average, -1.4);
  const duck = c.createWaveShaper();
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const magnitude = Math.max(0, 2 * i / (curve.length - 1) - 1);
    curve[i] = -.6 * magnitude / (magnitude + .03);
  }
  duck.curve = curve;
  onset.connect(duck);
  const ambience = G(c, 1, 1), room = G(c, 1, 1);
  side.connect(ambience);
  mid.connect(room);
  const smoothDuck = duck.connect(F(c, "lowpass", 30, .5));
  smoothDuck.connect(ambience.gain);
  smoothDuck.connect(room.gain);

  // Panned material with the centre image subtracted: instruments, effects and wide ambience.
  const panL = mix(left, 1, mid, -.8), panR = mix(right, 1, mid, -.8);
  const frontBass = (edge: AudioNode) => band(mix(mid, .72, edge, .28), 23, 57);
  const rearBass = (edge: AudioNode) => band(mix(mid, .44, edge, .56), 43, 94)
    .connect(F(c, "peaking", 68, .9, 2));
  // Every feed is wide-band so no speaker sounds like a narrow, radio-like
  // slice. Body and Air feeds of one speaker share a sign, so they sum into a
  // full-range signal whose tilt differs by position.
  const feeds: Record<Feed, AudioNode> = {
    centre: band(mid, 80, 18000),
    screenSide: band(ambience, 100, 16000),
    sideBody: band(ambience, 90, 14000),
    sideDetail: band(ambience, 700, 18000),
    rearBody: band(ambience, 110, 12000),
    rearAir: band(ambience, 900, 17000),
    sideLeft: band(panL, 160, 15000), sideRight: band(panR, 160, 15000),
    rearLeft: band(panL, 250, 13000), rearRight: band(panR, 250, 13000),
    heightLeft: band(panL, 300, 16000), heightRight: band(panR, 300, 16000),
    room: band(room, 150, 12000),
    heightBody: band(ambience, 120, 14000),
    heightAir: band(ambience, 900, 18000),
    topBody: band(ambience, 160, 13000), topAir: band(ambience, 1200, 18000),
    topLeft: band(panL, 350, 16000), topRight: band(panR, 350, 16000),
    upperRoom: band(room, 180, 13000),
    bassFrontL: frontBass(left), bassFrontR: frontBass(right),
    bassRearL: rearBass(left), bassRearR: rearBass(right),
  };

  const taps = new Map<string, GainNode>();
  outputs.forEach((output, channel) => {
    for (const [feed, amount] of mediaSends(channel)) {
      if (amount === 0) continue;
      const key = feed + ":" + amount;
      let tap = taps.get(key);
      if (!tap) {
        tap = G(c, amount, 1);
        feeds[feed].connect(tap);
        taps.set(key, tap);
      }
      tap.connect(output);
    }
  });
  return [left, right];
}
