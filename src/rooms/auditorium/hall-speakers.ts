import { AUDITORIUM as A, BACKDROP, DECK_Y, LISTENER, SCREEN, polar } from "./layout.ts";
import { CHANNELS, HEIGHT, LEFT_SIDE, LFE, REAR, RIGHT_SIDE, TOP } from "./studio/channels.ts";

export const SPEAKER_SCALE = 1.06;
export const EAR_Y = DECK_Y + 1.12;
export const COVE = { depth: .24, bottom: 10.68, y: 11.23, top: A.height };
const WALL_FACE = .049;
// Dolby-style placement around the reference listening position (centre of the seat row).
// Offsets are metres along the room axis from the listener (negative = toward the screen).
const RLP_X = LISTENER.x;
const SIDE_DX = (i: number) => -7 + i * 4;                        // 5 per wall, ~53 to ~134 degrees azimuth
const HEIGHT_DX = [-6.6, -2.2, 2.2, 6.6];                         // cove, 30 to 45 degrees; front x2, rear x2
const TOP_DX = [-5.2, -1.8, 1.8, 5.2];                            // ceiling pairs: TF, TMF, TMR, TR
const TOP_DZ = 3.4;                                                // left and right column offset
export const HALL = CHANNELS.map((id, index) => {
  if (index === 0 || index === LEFT_SIDE - 1) {
    const angle = index === 0 ? .66 : -.66;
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
    return { id, x: RLP_X + SIDE_DX(i), y: EAR_Y, z: A.z + side * (9.5 - WALL_FACE), yaw: left ? Math.PI : 0, surface: "wall" as const };
  }
  if (index < LFE) {
    return { id, x: A.x2, y: EAR_Y, z: A.z + (REAR + 3 - index) * 2.48, yaw: -Math.PI / 2, surface: "wall" as const };
  }
  if (index < HEIGHT) {
    const front = index < LFE + 2, side = index % 2 === 0 ? 1 : -1;
    return { id, x: front ? RLP_X - 4.8 : RLP_X + 7.8, y: front ? 1.02 : 5.22,
      z: A.z + side * 9.29, yaw: side > 0 ? Math.PI : 0, surface: "baffle" as const };
  }
  if (index < TOP) {
    const left = index < HEIGHT + 4, side = left ? 1 : -1;
    return { id, x: RLP_X + HEIGHT_DX[(index - HEIGHT) % 4], y: COVE.y,
      z: A.z + side * (9.5 - COVE.depth), yaw: left ? Math.PI : 0, surface: "cove" as const };
  }
  const i = index - TOP;
  return { id, x: RLP_X + TOP_DX[i % 4], y: A.height,
    z: A.z + (i < 4 ? 1 : -1) * TOP_DZ, yaw: 0, surface: "ceiling" as const };
});
