export const ROOM_IDS = ["L1", "L2", "L3", "L4", "L5"] as const;
export type RoomId = typeof ROOM_IDS[number];

export const HALL_NEAR = 4.2;
export const HALL_FAR = 6.8;
export const ROOM_HEIGHT = 3.2;
