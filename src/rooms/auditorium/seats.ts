import { DECK_Y, SEATS, seatSpot, type Point, type SeatSpot } from "./layout";
import type { Kit } from "./kit";
import { Batch, boxG, cylG, rboxG } from "./prop";

type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;

// Six reclining leather seats on the deck facing the screen (west).
// Seats are sit-able via the house `sit` hook, from the deck or above.
export function buildSeats({ parent, mats: m }: Kit, o: { interact: Interact; sit?: (s: SeatSpot) => void; inRoom: (p: Point) => boolean }) {
  const b = new Batch();
  SEATS.forEach((seat, i) => {
    const f = b.frame(seat.x, DECK_Y + .054, seat.z, -Math.PI / 2); // lifted a hair so the base never z-fights the deck
    f.add(rboxG(.62, .05, .8, .02), m.dark, [0, .025, 0]);
    f.add(rboxG(.18, .3, .3, .03), m.dark, [0, .2, -.05]);
    f.add(rboxG(.58, .16, .6, .06), m.leather, [0, .46, .05], [-.06, 0, 0]);
    f.add(rboxG(.48, .11, .3, .045), m.leather, [0, .28, .43], [.16, 0, 0]);
    const bk = f.frame(0, .55, -.3, 0, -.2);
    bk.add(rboxG(.58, .8, .16, .07), m.leather, [0, .4, 0]);
    bk.add(rboxG(.46, .26, .075, .035), m.leather, [0, .36, .095]);
    bk.add(rboxG(.48, .25, .15, .06), m.leather, [0, .88, 0]);
    bk.add(rboxG(.5, .68, .045, .02), m.wood, [0, .4, -.081]);
    for (const y of [.11, .69]) bk.add(boxG(.44, .012, .008), m.brass, [0, y, -.106]);
    for (const y of [.25, .4, .55]) bk.add(boxG(.5, .008, .012), m.dark, [0, y, .08]);
    bk.add(boxG(.06, .03, .006), m.silver, [0, .72, .082]);
    for (const s of [-1, 1]) {
      // Raised side bolsters, welt seams and a recessed brass armrest switch.
      bk.add(rboxG(.083,.55,.12,.038),m.leather,[s*.245,.39,.089]);
      bk.rod([s*.211,.15,.134],[s*.211,.63,.134],.004,m.base);
      f.rod([s*.29,.675,-.23],[s*.29,.675,.23],.004,m.base);
      f.add(cylG(.023,.023,.008,16),m.brass,[s*.34,.714,-.13]);
      f.add(cylG(.016,.016,.009,16),m.dark,[s*.34,.717,-.13]);
      f.add(rboxG(.096, .52, .58, .035), m.wood, [s * .34, .33, 0]);
      f.add(boxG(.105, .022, .6), m.brass, [s * .34, .6, 0]);
      f.add(rboxG(.1, .1, .62, .04), m.leather, [s * .34, .66, 0]);
      f.add(rboxG(.055, .12, .52, .025), m.leather, [s * .275, .51, .04], [-.04, 0, 0]);
    }
    f.add(cylG(.05, .05, .012, 16), m.silver, [.34, .717, .1]);
    f.add(cylG(.042, .042, .014, 16), m.dark, [.34, .72, .1]);
    const sit = o.sit;
    if (sit) {
      const spot = seatSpot(seat, i);
      o.interact([.7, .95, .8], { x: seat.x, y: DECK_Y + .6, z: seat.z }, "Chair", 3.2, p => o.inRoom(p) && p.y > DECK_Y + 1, () => sit(spot));
    }
  });
  b.flush(parent, "seats");
}
