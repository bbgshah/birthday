import { AUDITORIUM as A, DECK_Y, SCREEN, SEATS } from "./layout";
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
  for (let i = 0; i < 5; i++) positions[CHANNELS[first + i]] = { x: -22.8 + i * 2.28, y: 5.05, z: A.z + side * 8.73 };
}
for (let i = 0; i < 5; i++) positions[CHANNELS[15 + i]] = { x: -12.8, y: 5.1, z: A.z + (2 - i) * 3.05 };
for (const [i, x, y, z] of [[20, -23.5, .66, 8.2], [21, -23.5, .66, -8.2], [22, -12.8, DECK_Y + .66, 8.2], [23, -12.8, DECK_Y + .66, -8.2]]) {
  positions[CHANNELS[i]] = { x, y, z: A.z + z };
}
for (const [first, side] of [[24, 1], [30, -1]]) {
  for (let i = 0; i < 6; i++) positions[CHANNELS[first + i]] = { x: -24 + i * 2.79, y: 11.38, z: A.z + side * 5.5 };
}

export const HALL = CHANNELS.map(id => ({ id, ...positions[id] }));
export const LISTENING_X = SEATS[0].x;
