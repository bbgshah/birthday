import { AUDITORIUM as A, BACKDROP, CENTER, DECK_Y, SCREEN, polar } from "./layout.ts";
import { CHANNELS, HEIGHT, LEFT_SIDE, LFE, REAR, RIGHT_SIDE, TOP } from "./studio/channels.ts";

export const EAR_Y = DECK_Y + 1.12;
export const COVE = { depth: .24, bottom: 10.68, y: 11.23, top: A.height };
const WALL_FACE = .049;
export const HALL = CHANNELS.map((id, index) => {
  if (index === 0 || index === LEFT_SIDE - 1) {
    const angle = index === 0 ? .796 : -.796;
    return { id, ...polar(BACKDROP.radius - .015, angle), y: EAR_Y, yaw: Math.PI / 2 + angle, surface: "screen" as const };
  }
  if (index < LEFT_SIDE) {
    const z = (2 - index) * 3.9;
    const x = SCREEN.apex + SCREEN.radius - Math.sqrt(SCREEN.radius ** 2 - z ** 2);
    return { id, x: x - .09, y: EAR_Y, z: A.z + z, yaw: Math.atan2(Math.sqrt(SCREEN.radius ** 2 - z ** 2), -z), surface: "screen" as const };
  }
  if (index < REAR) {
    const left = index < RIGHT_SIDE, side = left ? 1 : -1;
    const i = index - (left ? LEFT_SIDE : RIGHT_SIDE);
    return { id, x: A.x1 + 5 + i * 2.39, y: EAR_Y, z: A.z + side * (9.5 - WALL_FACE), yaw: left ? Math.PI : 0, surface: "wall" as const };
  }
  if (index < LFE) {
    return { id, x: A.x2, y: EAR_Y, z: A.z + (28 - index) * 2.48, yaw: -Math.PI / 2, surface: "wall" as const };
  }
  if (index < HEIGHT) {
    const front = index < LFE + 2, side = index % 2 === 0 ? 1 : -1;
    return { id, x: front ? A.x1 + 5.7 : A.x2 - 3.7, y: front ? 1.02 : 5.22,
      z: A.z + side * 9.29, yaw: side > 0 ? Math.PI : 0, surface: "baffle" as const };
  }
  if (index < TOP) {
    const left = index < HEIGHT + 8, side = left ? 1 : -1;
    return { id, x: CENTER.x + ((index - HEIGHT) % 8 - 3.5) * 1.23, y: COVE.y,
      z: A.z + side * (9.5 - COVE.depth), yaw: left ? Math.PI : 0, surface: "cove" as const };
  }
  const i = index - TOP;
  return { id, x: CENTER.x - .4 + (i % 4 - 1.5) * 1.66, y: A.height,
    z: A.z + (Math.floor(i / 4) - 1) * 2.12, yaw: 0, surface: "ceiling" as const };
});
