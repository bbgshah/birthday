import { LIFT } from "../basement";
import { within, type Bounds } from "../layout";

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
export const ORIGINAL_BALCONY = {
  x1: ORIGINAL_ROOM.x2, x2: ORIGINAL_ROOM.x2 + 4.2,
  z1: ORIGINAL_ORIGIN.z - 4.2, z2: ORIGINAL_ORIGIN.z + .5,
};
export const BALCONY_PASSAGE = { z: ORIGINAL_ORIGIN.z - 1.9, width: 2, height: 2.24 };
export const LEGACY_HEIGHT = 3.2;

export function inLegacyRoom(x: number, z: number, margin = 0) {
  return within(ORIGINAL_ROOM, x, z, margin) || within(ORIGINAL_BALCONY, x, z, margin);
}

export function legacyWalkable(x: number, z: number, margin: number, blocks: Bounds[]) {
  const throughBalcony = Math.abs(x - ORIGINAL_BALCONY.x1) < margin &&
    Math.abs(z - BALCONY_PASSAGE.z) < BALCONY_PASSAGE.width / 2 - margin;
  return (throughBalcony || inLegacyRoom(x, z, margin)) && !blocks.some(block => within(block, x, z, -margin));
}

export function archiveSurface(x: number, z: number) {
  return within(ORIGINAL_LANDING, x, z) || inLegacyRoom(x, z);
}

export const legacyDevices = {
  id: "L1",
  desk: [ORIGINAL_ORIGIN.x - 1, 0, ORIGINAL_ORIGIN.z + 3.45], deskYaw: Math.PI,
  tv: [ORIGINAL_ORIGIN.x - 3.91, 0, ORIGINAL_ORIGIN.z + .5], tvYaw: Math.PI / 2,
  hub: [ORIGINAL_ORIGIN.x + 2.06, .59, ORIGINAL_ORIGIN.z + 3.63], hubYaw: Math.PI,
  phone: [ORIGINAL_ORIGIN.x + 2.9, .62, ORIGINAL_ORIGIN.z + 2.45],
} as const;
