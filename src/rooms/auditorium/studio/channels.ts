// Speaker identity, patch order and the three 14-channel transport banks.
export const LAYOUT = "22.4.16";
export const BANK_WIDTH = 14;
export const BANKS = 3;
const LEFT = 0, RIGHT = 4;
export const CENTRE = 2;
export const LEFT_SIDE = 5, RIGHT_SIDE = 10, REAR = 15;
export const LFE = 22, HEIGHT = 26, TOP = 34;
export const CHANNEL_COUNT = BANK_WIDTH * BANKS;
export const isSub = (i: number) => i >= LFE && i < HEIGHT;
export const HDMI_CHANNELS = [LEFT, RIGHT, CENTRE, LFE, LEFT_SIDE + 2, RIGHT_SIDE + 2, REAR + 1, REAR + 5];

type Zone = "Screen" | "Surround" | "LFE" | "Height" | "Top";
const group = (ids: string[], layer: "X" | "Y" | "Z", zone: Zone) =>
  ids.map(id => ({ id, layer, zone }));
const series = (prefix: string, count: number) => Array.from({ length: count }, (_, i) => prefix + (i + 1));
// Dolby Atmos-style names. Side surrounds run front to rear. Rear surrounds run left to right.
// Heights sit in the wall cove, front to rear: two front, two rear. Tops are ceiling pairs, left
// column then right column, each front to rear: front, middle-front, middle-rear, rear.
const REAR_IDS = ["SBL3", "SBL2", "SBL1", "SBC", "SBR1", "SBR2", "SBR3"];
const HEIGHT_IDS = (side: "L" | "R") => ["HF", "HF", "HR", "HR"]
  .map((row, i, all) => row + side + (all.filter((r, j) => r === row && j <= i).length));

const TOP_IDS = ["L", "R"].flatMap(side => ["TF", "TMF", "TMR", "TR"].map(row => row + side));

export const SPEAKERS = [
  ...group(["L", "LC", "C", "RC", "R"], "X", "Screen"),
  ...group([...series("SL", 5), ...series("SR", 5), ...REAR_IDS], "X", "Surround"),
  ...group(["LFE_L", "LFE_R", "LFE_SL", "LFE_SR"], "Y", "LFE"),
  ...group([...HEIGHT_IDS("L"), ...HEIGHT_IDS("R")], "Z", "Height"),
  ...group(TOP_IDS, "Z", "Top"),
];
export const CHANNELS = SPEAKERS.map(speaker => speaker.id);

export const channelGroup = (i: number) =>
  i < LEFT_SIDE ? "X · Screen" : i < REAR ? "X · Side surrounds" : i < LFE ? "X · Rear surrounds" :
    i < HEIGHT ? "Y · LFE" : i < TOP ? "Z · Heights" : "Z · Tops";
