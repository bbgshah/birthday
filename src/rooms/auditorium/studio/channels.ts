// Rack, worklet and speaker numbering share this order.
export const CHANNELS = [
  "L", "Lc", "C", "Rc", "R",
  "LSS1", "LSS2", "LSS3", "LSS4", "LSS5",
  "RSS1", "RSS2", "RSS3", "RSS4", "RSS5",
  "LRS1", "LRS2", "RC", "RRS2", "RRS1",
  "SUB_FL", "SUB_FR", "SUB_RL", "SUB_RR",
  "TL1", "TL2", "TL3", "TL4", "TL5", "TL6",
  "TR1", "TR2", "TR3", "TR4", "TR5", "TR6",
] as const;
export type Speaker = typeof CHANNELS[number];
export const SPLIT = 18;
export const LEFT = 0, LEFT_WIDE = 1, CENTRE = 2, RIGHT_WIDE = 3, RIGHT = 4;
export const LEFT_SIDE = 5, RIGHT_SIDE = 10;
export const LEFT_REAR_OUTER = 15, LEFT_REAR_INNER = 16, REAR_CENTRE = 17, RIGHT_REAR_INNER = 18, RIGHT_REAR_OUTER = 19;
export const FRONT_SUB_L = 20, FRONT_SUB_R = 21, REAR_SUB_L = 22, REAR_SUB_R = 23;
export const LEFT_TOP = 24, RIGHT_TOP = 30;
export const isSub = (i: number) => i >= FRONT_SUB_L && i <= REAR_SUB_R;

// Digital stereo fold coefficients before calibration. Ambient feeds have softer weights than the front stage.
export const FOLD_L = CHANNELS.map((id, i) =>
  i === LEFT || i === LEFT_WIDE || i === CENTRE || i === FRONT_SUB_L ? 1 :
    i === REAR_SUB_L ? .5 : i === REAR_CENTRE || id.startsWith("LS") || id.startsWith("LR") || id.startsWith("TL") ? .25 : 0);
export const FOLD_R = CHANNELS.map((id, i) =>
  i === RIGHT || i === RIGHT_WIDE || i === CENTRE || i === FRONT_SUB_R ? 1 :
    i === REAR_SUB_R ? .5 : i === REAR_CENTRE || id.startsWith("RS") || id.startsWith("RR") || id.startsWith("TR") ? .25 : 0);

export const LEGACY: Speaker[] = [
  "L", "R", "C", "SUB_FL", "LSS3", "RSS3", "LRS1", "RRS1",
  "TL1", "TR1", "TL6", "TR6", "SUB_FR", "Lc", "Rc", "TL3", "TR3", "SUB_RL", "SUB_RR",
];
export const HDMI: Speaker[] = LEGACY.slice(0, 8);
