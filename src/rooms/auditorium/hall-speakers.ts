import { AUDITORIUM as A, DECK_Y, SCREEN, SEATS, TIER_X } from "./layout";
import { CHANNELS, type Speaker } from "./studio/channels";

type Position = { x: number; y: number; z: number };
const positions = {} as Record<Speaker, Position>;
const frontZ = [8.25, 4.3, 0, -4.3, -8.25];
for (let i = 0; i < frontZ.length; i++) {
  const z = frontZ[i];
  const x = SCREEN.apex + SCREEN.radius - Math.sqrt(SCREEN.radius ** 2 - z ** 2);
  positions[CHANNELS[i]] = { x: x + 1.45, y: i === 0 || i === 4 ? 4.6 : 3.02, z: A.z + z };
}
for (const [first, side] of [[5, 1], [10, -1]]) {
  for (let i = 0; i < 5; i++) positions[CHANNELS[first + i]] = { x: A.x1 + 6.1 + i * (TIER_X - A.x1 - 7.0) / 4, y: 5.05, z: A.z + side * 8.73 };
}
for (let i = 0; i < 5; i++) positions[CHANNELS[15 + i]] = { x: TIER_X + .22, y: 5.4, z: A.z + (2 - i) * 3.05 };
for (const [i, x, y, z] of [[20, SCREEN.apex + 3.9, .42, 8.2], [21, SCREEN.apex + 3.9, .42, -8.2], [22, TIER_X + 1.3, DECK_Y + .42, 7.15], [23, TIER_X + 1.3, DECK_Y + .42, -7.15]]) {
  positions[CHANNELS[i]] = { x, y, z: A.z + z };
}
for (const [first, side] of [[24, 1], [30, -1]]) {
  for (let i = 0; i < 6; i++) positions[CHANNELS[first + i]] = { x: A.x1 + 4.8 + i * (TIER_X - A.x1 - 5.6) / 5, y: 11.38, z: A.z + side * 5.5 };
}

export const HALL = CHANNELS.map(id => ({ id, ...positions[id] }));
export const LISTENING_X = SEATS[0].x;
