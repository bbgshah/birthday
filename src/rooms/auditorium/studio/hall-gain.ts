import { isSub } from "./channels.ts";
import { DB } from "./util.ts";

// Hall calibration only. The rack master and all channel trims remain at unity.
export const HALL_OFFSET_DB = 12;
export const HALL_GAIN = .25 * DB(HALL_OFFSET_DB);
export const MAIN_DISTANCE = { ref: 4, rolloff: .85 };
export const SUB_DISTANCE = { ref: 8, rolloff: .7 };
export const distanceProfile = (channel: number) => isSub(channel) ? SUB_DISTANCE : MAIN_DISTANCE;

export function hallDistanceGain(channel: number, distance: number) {
  const { ref, rolloff } = distanceProfile(channel);
  return ref / (ref + rolloff * Math.max(0, distance - ref));
}
export const MIN_HALL_VOLUME = -60;
export const DEFAULT_HALL_VOLUME = 0;
export const hallVolumeGain = (db: number) => !Number.isFinite(db) || db <= MIN_HALL_VOLUME ? 0 : DB(db);
