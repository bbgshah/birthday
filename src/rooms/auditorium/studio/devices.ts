import { CLOCK, PCM_SOURCE, REDUNDANT_POWER, STAGEBOX } from "./devices/stagebox";
import type { DevDef } from "./types";
import { POW, MS, SG, PH, DAC } from "./devices/sources";
import { MX, GEQ, LIM, AVP, DCP } from "./devices/processing";
import { VU, RTA, FOSI } from "./devices/meters";
import { PA, SPK, HALL_VOLUME, NF } from "./devices/speakers";
import { TPG, VMX, VSC, DPX, MON } from "./devices/video";

// Device IDs and order are shared by the rack, monitor menus, and saved patches.
export const DEFS: DevDef[] = [
  FOSI, { ...VU, id: "cue", model: "Coleman MBP2  /  CUE" },
  POW, MS, SG, PH, DAC,
  MX, GEQ, LIM, VU, RTA, AVP, PA, SPK, HALL_VOLUME, DCP, NF("nfl", 0), NF("nfr", 1),
  PCM_SOURCE, STAGEBOX, CLOCK, REDUNDANT_POWER,
  TPG, VMX, VSC, DPX, MON,
];
