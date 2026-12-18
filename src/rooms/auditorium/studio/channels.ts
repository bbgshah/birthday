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
// Dolby Atmos-style names. Side surrounds run front to rear. Rear surrounds run left to right.
// Heights run front to rear: three front, two middle, three rear. Tops are listed right column
// first, then centre, then left, each front to rear: front, middle-front, middle-rear, rear.
const REAR_IDS = ["SBL3", "SBL2", "SBL1", "SBC", "SBR1", "SBR2", "SBR3"];
const HEIGHT_IDS = (side: "L" | "R") => ["HF", "HF", "HF", "HM", "HM", "HR", "HR", "HR"]
  .map((row, i, all) => row + side + (all.filter((r, j) => r === row && j <= i).length));
const TOP_IDS = ["R", "C", "L"].flatMap(col => ["TF", "TMF", "TMR", "TR"].map(row => row + col));

export const SPEAKERS = [
  ...group(["L", "LC", "C", "RC", "R"], "X", "Screen"),
  ...group([...series("SL", 10), ...series("SR", 10), ...REAR_IDS], "X", "Surround"),
  ...group(["LFE_FL", "LFE_FR", "LFE_RL", "LFE_RR"], "Y", "LFE"),
  ...group([...HEIGHT_IDS("L"), ...HEIGHT_IDS("R")], "Z", "Height"),
  ...group(TOP_IDS, "W", "Top"),
];
export const CHANNELS = SPEAKERS.map(speaker => speaker.id);

export const channelGroup = (i: number) =>
  i < LEFT_SIDE ? "X · Screen" : i < REAR ? "X · Side surrounds" : i < LFE ? "X · Rear surrounds" :
    i < HEIGHT ? "Y · LFE" : i < TOP ? "Z · Heights" : "W · Tops";
