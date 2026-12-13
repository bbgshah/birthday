import { LIFT } from "./basement";
import { within } from "./layout";

// Preserve the original eight-metre room and the offset of its entrance.
export const ORIGINAL_DOOR = { x: LIFT.center, z: -10.28, width: 1.52 };
export const ORIGINAL_ORIGIN = { x: ORIGINAL_DOOR.x + 3.02, z: ORIGINAL_DOOR.z - 4 };
export const ORIGINAL_ROOM = {
  x1: ORIGINAL_ORIGIN.x - 4, x2: ORIGINAL_ORIGIN.x + 4,
  z1: ORIGINAL_ORIGIN.z - 4, z2: ORIGINAL_DOOR.z,
};
export const ORIGINAL_LANDING = {
  x1: ORIGINAL_DOOR.x - 1.37, x2: ORIGINAL_DOOR.x + 1.37,
  z1: ORIGINAL_DOOR.z, z2: LIFT.z1,
};
export function archiveSurface(x: number, z: number) {
  return within(ORIGINAL_LANDING, x, z) || within(ORIGINAL_ROOM, x, z);
}
