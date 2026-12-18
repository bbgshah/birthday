import { CHANNEL_COUNT, CENTRE, HEIGHT, LEFT, LFE, REAR, RIGHT, RIGHT_SIDE, TOP } from "./channels.ts";
import { F, G } from "./util.ts";

type Feed = "left" | "right" | "mid" | "side" | "bassLeft" | "bassRight" | "bassMid" | "highMid" | "highSide";
type Send = readonly [feed: Feed, gain: number];

// Stereo programme expansion. L/R retain their native inputs, and each
// other speaker has a bounded send rather than a time-shifted dry copy.
export function mediaSends(channel: number): readonly Send[] {
  if (!Number.isInteger(channel) || channel < 0 || channel >= CHANNEL_COUNT || channel === LEFT || channel === RIGHT) return [];
  if (channel < RIGHT) return channel === CENTRE ? [["mid", .55]] : [[channel < CENTRE ? "left" : "right", .28]];
  if (channel < REAR) return [["mid", .06], ["side", channel < RIGHT_SIDE ? .21 : -.21]];
  if (channel < LFE) return [["mid", .055], ["side", .035 * (28 - channel)]];
  if (channel < HEIGHT) return [[(["bassLeft", "bassRight", "bassMid", "bassMid"] as const)[channel - LFE], channel < LFE + 2 ? .21 : .12]];
  if (channel < TOP) return [["highMid", .043], ["highSide", channel < HEIGHT + 8 ? .105 : -.105]];
  return [["highMid", .035], ["highSide", .035 * (1.5 - (channel - TOP) % 4)]];
}

export function connectMediaSurround(c: AudioContext, stereo: readonly [AudioNode, AudioNode], outputs: readonly AudioNode[]) {
  const left = G(c, 0, 1), right = G(c, 0, 1);
  stereo[0].connect(left); stereo[1].connect(right);
  const add = (a: AudioNode, b: AudioNode, polarity: number) => {
    const sum = G(c, 1, 1);
    a.connect(G(c, .5, 1)).connect(sum);
    b.connect(G(c, polarity * .5, 1)).connect(sum);
    return sum;
  };
  const mid = add(left, right, 1), side = add(left, right, -1);
  const bass = (node: AudioNode) => node.connect(F(c, "lowpass", 90));
  const height = (node: AudioNode) => node.connect(F(c, "highpass", 180)).connect(F(c, "lowpass", 2700));
  const feeds: Record<Feed, AudioNode> = {
    left, right, mid, side,
    bassLeft: bass(left), bassRight: bass(right), bassMid: bass(mid),
    highMid: height(mid), highSide: height(side),
  };
  // Reuse shared send gains where a whole speaker group uses the same feed.
  const taps = new Map<string, GainNode>();
  outputs.forEach((output, channel) => {
    for (const [feed, amount] of mediaSends(channel)) {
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
