import { DECK_Y, SEATS, TIER_Y, seatSpot, type Point, type SeatSpot } from "./layout";
import type { Kit } from "./kit";

type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;

// Six leather seats on the deck facing the screen (west). Seats are sit-able via the house `sit` hook, from the deck only.
export function buildSeats({ box, mats: m }: Kit, o: { interact: Interact; sit?: (s: SeatSpot) => void; inRoom: (p: Point) => boolean }) {
  SEATS.forEach((seat, i) => {
    const part = (w: number, h: number, d: number, dx: number, y: number, dz: number, mat: Parameters<typeof box>[6]) =>
      box(w, h, d, seat.x + dx, DECK_Y + y, seat.z + dz, mat);
    part(.5, .04, .5, 0, .02, 0, m.silver);
    part(.14, .34, .14, .04, .21, 0, m.dark);
    part(.56, .14, .58, -.02, .46, 0, m.leather);
    part(.12, .78, .58, .3, .9, 0, m.leather);
    part(.13, .2, .38, .31, 1.38, 0, m.leather);
    for (const edge of [-1, 1]) {
      part(.5, .08, .08, .02, .68, edge * .34, m.silver);
      part(.06, .2, .06, .08, .58, edge * .34, m.silver);
    }
    const sit = o.sit;
    if (sit) {
      const spot = seatSpot(seat, i);
      o.interact([.7, .95, .8], { x: seat.x, y: DECK_Y + .6, z: seat.z }, "Chair", 3.2, p => o.inRoom(p) && p.y > DECK_Y + 1 && p.y < TIER_Y, () => sit(spot));
    }
  });
}
