// Speaker identity, patch order and the four 16-channel transport banks.
export const LAYOUT = "32.4.16.12";
export const BANK_WIDTH = 16;
export const BANKS = 4;
export const LEFT = 0, CENTRE = 2, RIGHT = 4;
export const LEFT_SIDE = 5, RIGHT_SIDE = 15, REAR = 25;
export const LFE = 32, HEIGHT = 36, TOP = 52;
export const CHANNEL_COUNT = BANK_WIDTH * BANKS;
export const isSub = (i: number) => i >= LFE && i < HEIGHT;
export const HDMI_CHANNELS = [LEFT, RIGHT, CENTRE, LFE, 8, 18, 26, 30];

type Zone = "Screen" | "Surround" | "LFE" | "Height" | "Top";
const group = (ids: string[], layer: "X" | "Y" | "Z" | "W", zone: Zone) =>
  ids.map(id => ({ id, layer, zone }));
const series = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => prefix + (i + 1));

export const SPEAKERS = [
  ...group(["L", "LC", "C", "RC", "R"], "X", "Screen"),
  ...group([...series("LSS", 10), ...series("RSS", 10), ...series("REAR", 7)], "X", "Surround"),
  ...group(["SUB_FL", "SUB_FR", "SUB_RL", "SUB_RR"], "Y", "LFE"),
  ...group([...series("HL", 8), ...series("HR", 8)], "Z", "Height"),
  ...group(series("TOP", 12), "W", "Top"),
];
export const CHANNELS = SPEAKERS.map(speaker => speaker.id);

export const channelGroup = (i: number) =>
  i < LEFT_SIDE ? "X · Screen" : i < REAR ? "X · Side surrounds" : i < LFE ? "X · Rear surrounds" :
    i < HEIGHT ? "Y · LFE" : i < TOP ? "Z · Heights" : "W · Tops";
