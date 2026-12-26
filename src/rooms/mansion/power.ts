import { Fn, If, positionWorld, uniform, renderGroup, vec3, float } from "three/tsl";
import { CONTROL_ROOMS, AUDITORIUM, CONTROL_HEIGHT, TIER_Y } from "../auditorium/layout";
import { BASEMENT_Y, cinemaWorld, LIFT } from "./basement";
import { CORE, SUITES, UPPER, type Bounds } from "./layout";
import { annexSupplyBounds } from "./annex-lighting.ts";
import { ORIGINAL_BALCONY, ORIGINAL_LANDING, ORIGINAL_ROOM } from "./legacy-room/layout";

const circuits = {
  screening:"West private screening lights",
  foyer: "Foyer, stairs and rear salon", foyerCove: "Foyer ceiling cove", westGames: "Billiards", kitchen: "Kitchen and dining",
  westLounge: "West lounge", bath: "Bathroom", eastGames: "Table tennis", eastLounge: "East lounge",
  gallery: "Upper gallery and front balcony", L2: "L2 · Garden suite", L3: "L3 · Silk suite",
  L4: "L4 · West guest suite", L5: "L5 · East guest suite", grounds: "Garden and veranda",
  L1: "L1 · Legacy bedroom and birthday balcony", auditorium: "Auditorium room and aisle lights", cinemaAV: "Cinema screen and hall audio",
  studio: "Right control room · Studio supply",
  studioCeiling: "Studio · Room lighting", studioStrip: "Studio · Console and rack wash", powerRoom: "Plant pumps and left room lighting",
  lift: "Lift, shaft and landing controls",
  conservatory: "West conservatory lights", wellness: "East wellness pavilion and hydro jets", observatory:"North observatory lights and telescope", atelier:"South art atelier lights and turntable", court:"West half-court floodlights", library:"North library and draughts room", koi:"West koi garden lights and circulation",greenhouse:"North botanical greenhouse", chess:"Southeast chess lounge lights",
  music:"Music pavilion studio supply",
} as const;
export type Circuit = keyof typeof circuits;
export type Breaker = Circuit | "master";
export const breakerTitles = { master: "Main supply", ...circuits };
const breakers = Object.keys(breakerTitles) as Breaker[];
// These controls are shared by the actual baked light shaders, not per-mesh
// material state. A render-scoped uniform refreshes every light pipeline.
const levels = Object.fromEntries(breakers.map(key => [key, uniform(1).setGroup(renderGroup)])) as Record<Breaker, ReturnType<typeof uniform<"float">>>;
const branchTrips = uniform(0).setGroup(renderGroup);
export const legacyCeiling = uniform(1).setGroup(renderGroup);
export const legacyView = uniform(0).setGroup(renderGroup);
const callbacks = new Set<() => void>();
const state = Object.fromEntries(breakers.map(key => [key, true])) as Record<Breaker, boolean>;

// Studio lighting is fed through the studio breaker. All other loads have
// their own branches on the main bus.
export function breakerFeed(breaker: Breaker): Breaker | null {
  if (breaker === "master") return null;
  return breaker === "studioCeiling" || breaker === "studioStrip" ? "studio" : "master";
}

function isPowered(breaker: Breaker): boolean {
  const upstream = breakerFeed(breaker);
  return state[breaker] && (upstream === null || isPowered(upstream));
}

function refreshSupply() {
  for (const key of breakers) levels[key].value = Number(isPowered(key));
  branchTrips.value = Number(state.master && (!state.grounds || regions.some(r => r.circuit !== "L1" && !state[r.circuit])));
  for (const update of callbacks) update();
}
export function shareHousePower() {
  const host = window as unknown as { SyncShared?: Record<string, unknown> };
  (host.SyncShared ??= {}).housePower = {
    get: () => ({ ...state }),
    set: (next: unknown) => {
      if (!next || typeof next !== "object") return;
      const incoming = next as Partial<Record<Breaker, boolean>>;
      let changed = false;
      for (const key of breakers) {
        const value = incoming[key];
        if (typeof value !== "boolean" || state[key] === value) continue;
        state[key] = value;
        changed = true;
      }
      if (changed) refreshSupply();
    },
  };
}

export const housePower = {
  state,
  status(breaker: Breaker) {
    return isPowered(breaker) ? "On" : state[breaker] ? "No supply" : "Off";
  },
  toggle(breaker: Breaker) { this.set(breaker, !state[breaker]); },
  on(circuit: Breaker | null) { return circuit !== null && isPowered(circuit); },
  level(circuit: Breaker) { return levels[circuit]; },
  set(breaker: Breaker, on: boolean) {
    if (state[breaker] === on) return;
    state[breaker] = on;
    refreshSupply();
  },
  listen(update: () => void) {
    callbacks.add(update);
    return () => { callbacks.delete(update); };
  },
};

type Region = Bounds & { y1: number; y2: number; circuit: Circuit };
const region = (circuit: Circuit, b: Bounds, y1: number, y2: number): Region => ({ ...b, y1, y2, circuit });
const hallRegion = (circuit: Circuit, b: Bounds, ceiling: number) => {
  const a = cinemaWorld({ x: b.x1, y: 0, z: b.z1 });
  const z = cinemaWorld({ x: b.x2, y: ceiling, z: b.z2 });
  return region(circuit, { x1: a.x, x2: z.x, z1: z.z, z2: a.z }, a.y - .3, z.y);
};
const controlRegion = (circuit: Circuit, b: Bounds) => {
  const { x1, x2, z1, z2 } = hallRegion(circuit, b, AUDITORIUM.height);
  return region(circuit, { x1, x2, z1, z2 }, BASEMENT_Y + TIER_Y - .05, BASEMENT_Y + TIER_Y + CONTROL_HEIGHT);
};
const edge = (x1: number, x2: number, z1: number, z2: number): Bounds => ({ x1, x2, z1, z2 });
// Specific rooms precede the floors and the grounds so both the shader and device logic agree.
const regions = [
  region("lift", LIFT, BASEMENT_Y - .3, UPPER + 3.5),
  controlRegion("studio", CONTROL_ROOMS[0]),
  controlRegion("powerRoom", CONTROL_ROOMS[1]),
  hallRegion("auditorium", { x1: AUDITORIUM.x1 - 3, x2: AUDITORIUM.x2 + 1, z1: AUDITORIUM.z1 - .5, z2: AUDITORIUM.z2 + .5 }, AUDITORIUM.height+.15),
  region("L1", ORIGINAL_ROOM, -.2, 3.55), region("L1", ORIGINAL_BALCONY, -.2, 3.55),
  region("L1", ORIGINAL_LANDING, -.2, 3.1),
  ...SUITES.map(suite => region(suite.id, suite, UPPER + .015, 8.84)),
  region("gallery", edge(CORE.x1, CORE.x2, CORE.z1, 23.2), UPPER + .015, 8.84),
  ...(["kitchen", "westGames", "westLounge", "bath", "eastGames", "eastLounge"] as const).map((circuit, i) => {
    const west = i < 3, row = i % 3;
    return region(circuit, edge(west ? CORE.x1 : 25.2, west ? 10.8 : CORE.x2, [-10, -3, 11.7][row], [-3, 11.7, 20][row]), -.23, UPPER + .015);
  }),
  region("foyer", CORE, -.23, UPPER + .015),
  ...(["conservatory","wellness","observatory","atelier","court","library","koi","greenhouse","chess","music","screening"] as const).map(circuit=>{
    const bounds=annexSupplyBounds(circuit);
    return region(circuit,bounds,bounds.y1,bounds.y2);
  }),
];

const calculateBakedSupply = Fn(() => {
  const supply = float(levels.master).toVar();
  If(branchTrips.greaterThan(0), () => {
    supply.assign(levels.grounds);
    for (const r of [...regions].filter(r => r.circuit !== "L1").reverse()) {
      const inside = positionWorld.greaterThanEqual(vec3(r.x1, r.y1, r.z1)).all()
        .and(positionWorld.lessThanEqual(vec3(r.x2, r.y2, r.z2)).all());
      If(inside, () => { supply.assign(levels[r.circuit]); });
    }
  });
  return supply.mul(float(1).sub(legacyView));
});

export const bakedSupply = calculateBakedSupply().toVar("housePowerSupply");
