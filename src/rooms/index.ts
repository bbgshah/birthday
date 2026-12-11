import type { Group } from "three";

import { buildL2 } from "./l2";
import { buildL3 } from "./l3";
import { buildR1 } from "./r1";
import { buildR2 } from "./r2";
import { buildR3 } from "./r3";

export const ROOM_IDS = ["L1", "L2", "L3", "R1", "R2", "R3"] as const;
export type RoomId = typeof ROOM_IDS[number];

export const HALL_NEAR = 4.2;
export const HALL_FAR = 6.8;
const ROOM_SIZE = 8;
export const ROOM_HEIGHT = 3.2;
export const BAY_STARTS = [-4, 8.45, 16.65] as const;

type RoomDefinition = {
  bay: 0 | 1 | 2;
  side: -1 | 1;
  doorX?: number;
  // Add fixtures and props relative to the center of this room's floor.
  build?: (contents: Group) => void;
};

const definitions: Record<RoomId, RoomDefinition> = {
  L1: { bay: 0, side: -1, doorX: -3.02 },
  L2: { bay: 1, side: -1, build: buildL2 },
  L3: { bay: 2, side: -1, build: buildL3 },
  R1: { bay: 0, side: 1, build: buildR1 },
  R2: { bay: 1, side: 1, build: buildR2 },
  R3: { bay: 2, side: 1, build: buildR3 },
};

// Save slots follow the order used by existing versions of the game.
function layout(id: RoomId, doorSlot: number) {
  const { bay, side, doorX, build } = definitions[id];
  const x1 = BAY_STARTS[bay];
  const z1 = side === -1 ? -4 : HALL_FAR + .2;
  const x = x1 + ROOM_SIZE / 2;
  const z = z1 + ROOM_SIZE / 2;
  return {
    id, side, build, doorSlot,
    lightSlot: id === "L1" ? null : doorSlot - 1,
    x1, x2: x1 + ROOM_SIZE, z1, z2: z1 + ROOM_SIZE,
    x, z, doorX: doorX ?? x, doorZ: side === -1 ? HALL_NEAR - .1 : HALL_FAR + .1,
  };
}

export const ROOM_LAYOUT = new Map(ROOM_IDS.map((id, i) => [id, layout(id, i)]));
