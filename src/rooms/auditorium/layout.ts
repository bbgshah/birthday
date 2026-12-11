import { HALL_FAR, HALL_NEAR, ROOM_LAYOUT } from "../index";

// Pure numbers and collision for the auditorium. No three.js here, so every other file can import it.
export type Point = { x: number; y: number; z: number };
export type Bounds = { x1: number; x2: number; z1: number; z2: number };
export type SeatSpot = {
  k: string; n: string; x: number; y: number; z: number; yaw: number; pitch: number;
  out: { x: number; z: number; yaw: number };
};
export type ControlRoom = Bounds & { id: string; side: -1 | 1; doorX: number };

export const WALL = .2;
const eastX = -4.3;
const southZ = ROOM_LAYOUT.get("R1")!.z2;

// Spans the bedroom, the hall and the opposite bedroom (z), and runs west from the hall (x).
export const AUDITORIUM_LENGTH = 32;
export const AUDITORIUM_HEIGHT = 10;
export const AUDITORIUM = {
  x1: eastX - AUDITORIUM_LENGTH, x2: eastX, z1: -4, z2: southZ,
  x: eastX - AUDITORIUM_LENGTH / 2, z: (southZ - 4) / 2, height: AUDITORIUM_HEIGHT,
};
export const AUDITORIUM_DOOR = { x: eastX + WALL / 2, z: (HALL_NEAR + HALL_FAR) / 2, width: 2.2, height: 2.6 };

// Big curved ultrawide panel on the west wall. It shows the native curved UI (curvedos.ts). The flat TV OS
// (`os*`) is a chord-sized plane just in front of the curve, used only by the "TV Apps" mode.
export const SCREEN_RADIUS = 20;
const APEX = AUDITORIUM.x1 + .3;
const PANEL_WIDTH = 17.5;
const OS_WIDTH = 2 * SCREEN_RADIUS * Math.sin(PANEL_WIDTH / 2 / SCREEN_RADIUS);
export const SCREEN = {
  panelWidth: PANEL_WIDTH, panelHeight: 8, bottom: 1, apex: APEX, z: AUDITORIUM.z, radius: SCREEN_RADIUS,
  osWidth: OS_WIDTH, osHeight: 8, osBottom: 1,
  x: APEX + SCREEN_RADIUS * (1 - Math.cos(PANEL_WIDTH / 2 / SCREEN_RADIUS)) + .04,
};
export const STAGE = { x1: AUDITORIUM.x1, x2: AUDITORIUM.x1 + 2.6, z1: AUDITORIUM.z1, z2: AUDITORIUM.z2, height: .6 };

// Six seats in one row, about 1.1 screen-widths back from the screen.
export const SEAT_GAP = 1.1;
export const SEATS = Array.from({ length: 6 }, (_, i) => ({
  x: SCREEN.x + 19, z: AUDITORIUM.z + (i - 2.5) * SEAT_GAP,
}));

// Two control rooms flank the entrance foyer (x runs west from the entrance wall).
export const CONTROL_HEIGHT = 3.4;
export const CONTROL_DOOR = { width: 1.3, height: 2.3 };
const FOYER_HALF = 3;
export const CONTROL_ROOMS: ControlRoom[] = [
  { id: "AUD-N", side: -1, x1: eastX - 6, x2: eastX, z1: AUDITORIUM.z1, z2: AUDITORIUM_DOOR.z - FOYER_HALF - WALL, doorX: eastX - 3 },
  { id: "AUD-S", side: 1, x1: eastX - 6, x2: eastX, z1: AUDITORIUM_DOOR.z + FOYER_HALF + WALL, z2: AUDITORIUM.z2, doorX: eastX - 3 },
];

export const AUDITORIUM_LIGHTS: Point[] = [
  { x: AUDITORIUM.x + 5, y: AUDITORIUM_HEIGHT - 1.2, z: AUDITORIUM.z },
  { x: AUDITORIUM.x - 6, y: AUDITORIUM_HEIGHT - 1.2, z: AUDITORIUM.z },
];

export function seatSpot(seat: { x: number; z: number }, i: number): SeatSpot {
  return {
    k: "bench", n: `auditorium seat ${i + 1}`,
    x: seat.x - .05, y: 1.12, z: seat.z, yaw: Math.PI / 2, pitch: .2,
    out: { x: seat.x + 1, z: seat.z, yaw: Math.PI / 2 },
  };
}

// Solid obstacles inside the room: seats, the stage and the control-room walls (with a doorway each).
const BLOCKS: Bounds[] = [
  ...SEATS.map(s => ({ x1: s.x - .36, x2: s.x + .36, z1: s.z - .38, z2: s.z + .38 })),
  { x1: STAGE.x1, x2: STAGE.x2, z1: STAGE.z1, z2: STAGE.z2 },
];
for (const r of CONTROL_ROOMS) {
  const wz1 = r.side < 0 ? r.z2 : r.z1 - WALL, wz2 = r.side < 0 ? r.z2 + WALL : r.z1;
  BLOCKS.push({ x1: r.x1 - WALL, x2: r.x1, z1: r.side < 0 ? r.z1 : wz1, z2: r.side < 0 ? wz2 : r.z2 });
  BLOCKS.push({ x1: r.x1 - WALL, x2: r.doorX - CONTROL_DOOR.width / 2, z1: wz1, z2: wz2 });
  BLOCKS.push({ x1: r.doorX + CONTROL_DOOR.width / 2, x2: r.x2, z1: wz1, z2: wz2 });
}

export function isBlocked(x: number, z: number, margin: number) {
  for (const b of BLOCKS) {
    if (x > b.x1 - margin && x < b.x2 + margin && z > b.z1 - margin && z < b.z2 + margin) return true;
  }
  return false;
}
