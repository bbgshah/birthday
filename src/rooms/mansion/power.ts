import {CHEF_GROUNDS} from "./chef-layout.ts";
import {CAMPUS_GROUNDS} from "./campus-layout.ts";
import {LightingSceneModel,isLightingScene,lightingSceneGuestPatch,validLightingPhase,validLightingRequest,sameLightingWire,type LightingSceneId,type LightingDimmer} from "./lighting-scene-model.ts";
import { Fn, If, positionWorld, uniform, renderGroup, vec3, float } from "three/tsl";
import { CONTROL_ROOMS, AUDITORIUM, CONTROL_HEIGHT, TIER_Y } from "../auditorium/layout";
import { BASEMENT_Y, cinemaWorld, LIFT } from "./basement";
import { CORE, SUITES, UPPER, type Bounds } from "./layout";
import { annexSupplyBounds } from "./annex-lighting.ts";
import { ORIGINAL_BALCONY, ORIGINAL_LANDING, ORIGINAL_ROOM } from "./legacy-room/layout";

const circuits = {
  chef:"Chef’s demonstration kitchen supply",
  quiet:"Quiet meditation garden lights and water",
  art:"South campus art gallery lighting and installations",
  workshop:"South maker workshop lighting and exhibits",
  reception:"Guest reception & party planning",
  screening:"West private screening lights",
  foyer: "Foyer, stairs and rear salon", foyerCove: "Foyer ceiling cove", westGames: "Billiards", kitchen: "Kitchen and dining",
  westLounge: "West lounge", bath: "Bathroom", eastGames: "Table tennis", eastLounge: "East lounge",
  gallery: "Upper gallery and front balcony", L2: "L2 · Garden suite", L3: "L3 · Silk suite",
  L4: "L4 · West guest suite", L5: "L5 · East guest suite", grounds: "Garden and veranda",
  L1: "L1 · Legacy bedroom and birthday balcony", auditorium: "Auditorium room and aisle lights", cinemaAV: "Cinema screen and hall audio",
  studio: "Right control room · Studio supply",
  studioCeiling: "Studio · Room lighting", studioStrip: "Studio · Console and rack wash", powerRoom: "Plant pumps and left room lighting",
  lift: "Lift, shaft and landing controls",
  conservatory: "West conservatory lights", wellness: "East wellness pavilion and hydro jets", observatory:"North observatory lights and telescope", atelier:"South art atelier lights and turntable", court:"West half-court floodlights", library:"North library and draughts room", koi:"West koi garden lights and circulation",spa:"South thermal spa lights and heating",campus:"South campus paths and covered promenade",greenhouse:"North botanical greenhouse", chess:"Southeast chess lounge lights",
  fitness:"South fitness studio supply",
  terrace:"Open-air cinema terrace supply",
  arcade:"South arcade cabinet and lighting supply",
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
const lightingCallbacks = new Set<() => void>();
const lightingStatusCallbacks = new Set<() => void>();
const lighting = new LightingSceneModel();
const pendantLevel=uniform(1).setGroup(renderGroup);
const motionPreference=typeof matchMedia==="function"?matchMedia("(prefers-reduced-motion: reduce)"):undefined;
const reducedMotion=()=>!!motionPreference?.matches||typeof document!=="undefined"&&document.documentElement.classList.contains("gentle-motion");
let lastReduced=reducedMotion(),physicalBranchTrip=false,sceneSerial=0;
const lightingBreaker=(key:Breaker):key is "auditorium"|"studioCeiling"|"studioStrip"=>key==="auditorium"||key==="studioCeiling"||key==="studioStrip";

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

function refreshLighting(force=false) {
  const reduce=reducedMotion();lastReduced=reduce;
  const hall=Number(isPowered("auditorium"))*lighting.factor("auditorium",reduce);
  const ceiling=Number(isPowered("studioCeiling"))*lighting.factor("studioCeiling",reduce);
  const strip=Number(isPowered("studioStrip"))*lighting.factor("studioStrip",reduce);
  const pendant=Number(isPowered("auditorium"))*lighting.factor("hallPendant",reduce);
  const changed=hall!==levels.auditorium.value||ceiling!==levels.studioCeiling.value||strip!==levels.studioStrip.value||pendant!==pendantLevel.value;
  levels.auditorium.value=hall;levels.studioCeiling.value=ceiling;levels.studioStrip.value=strip;pendantLevel.value=pendant;
  branchTrips.value=Number(state.master&&physicalBranchTrip);
  if(changed||force)for(const update of lightingCallbacks)update();
}
function notifyControls(){for (const update of callbacks) update();}
function notifyLightingStatus(){for(const update of lightingStatusCallbacks)update();}
function refreshSupply() {
  for (const key of breakers) levels[key].value = Number(isPowered(key));
  physicalBranchTrip=!state.grounds||regions.some(r=>r.circuit!=="L1"&&!state[r.circuit]);
  refreshLighting(true);notifyControls();
}
function updateLighting(now=performance.now()){
  const fading=lighting.fading,changed=lighting.advance(now),reduce=reducedMotion();
  if(changed||reduce!==lastReduced)refreshLighting();
  // Only scene status listeners see transition completion. Physical
  // power/device listeners are never invoked by visual scene changes.
  if(fading&&!lighting.fading)notifyLightingStatus();
}
function selectLightingScene(id:LightingSceneId){
  if(!isLightingScene(id)||lighting.active===id)return;
  const token=typeof crypto!=="undefined"&&typeof crypto.randomUUID==="function"?crypto.randomUUID():`scene-${Date.now()}-${++sceneSerial}-${Math.random().toString(36).slice(2,10)}`;
  if(lighting.begin([token,id],performance.now())){refreshLighting(true);notifyLightingStatus();}
}
export function shareHousePower() {
  const host = window as unknown as { SyncShared?: Record<string, unknown> };
  (host.SyncShared ??= {}).housePower = {
    get: () => {updateLighting();return {...state,lightingRequest:lighting.requestWire(),lightingPhase:lighting.phaseWire()};},
    guestPatch:lightingSceneGuestPatch,
    set: (next: unknown) => {
      if (!next || typeof next !== "object") return;
      const now=performance.now();updateLighting(now);
      const incoming=next as Partial<Record<Breaker,boolean>>&{lightingRequest?:unknown;lightingPhase?:unknown};
      const currentRequest=lighting.requestWire(),currentPhase=lighting.phaseWire();
      const request=validLightingRequest(incoming.lightingRequest)?incoming.lightingRequest:currentRequest;
      const phase=validLightingPhase(incoming.lightingPhase)?incoming.lightingPhase:undefined;
      const newRequest=!sameLightingWire(request,currentRequest);
      // A guest edit merged with our current snapshot contains our old
      // phase. Mere elapsed-time drift does not make it authoritative.
      const authoritative=phase&&phase[0]===request[0]&&(newRequest||
        phase.slice(0,10).some((v,i)=>v!==currentPhase[i])||phase[11]!==currentPhase[11]||phase[10]>currentPhase[10]+85||
        phase[10]===phase[11]&&currentPhase[10]<phase[10]);
      let changed=false,sceneChanged=false;
      if(authoritative)sceneChanged=lighting.sync(request,phase,now);
      else if(newRequest&&isLightingScene(request[1]))sceneChanged=lighting.begin(request,now);
      // A preset changes only visual dimmers. Physical branch states are
      // applied independently and a manual edit overrides its own fade.
      for (const key of breakers) {
        const value = incoming[key];
        if (typeof value !== "boolean" || state[key] === value) continue;
        state[key] = value;changed=true;
        if(lightingBreaker(key)&&!authoritative)sceneChanged=lighting.manual(key,now)||sceneChanged;
      }
      if(changed)refreshSupply();
      else if(sceneChanged){refreshLighting(true);notifyLightingStatus();}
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
  brightness(circuit:Breaker){return levels[circuit].value;},
  pendantLevel(){return pendantLevel;},
  pendantBrightness(){return pendantLevel.value;},
  lightingScene(){return lighting.active;},
  lightingFading(){return lighting.fading&&!reducedMotion();},
  lightingTarget(key:LightingDimmer){return lighting.target(key);},
  selectLightingScene,updateLighting,
  set(breaker: Breaker, on: boolean) {
    if (state[breaker] === on) return;
    state[breaker] = on;
    if(lightingBreaker(breaker))lighting.manual(breaker,performance.now());
    refreshSupply();
  },
  listen(update: () => void) {
    callbacks.add(update);
    return () => { callbacks.delete(update); };
  },
  listenLighting(update:()=>void){lightingCallbacks.add(update);return ()=>{lightingCallbacks.delete(update);};},
  listenLightingStatus(update:()=>void){lightingStatusCallbacks.add(update);return ()=>{lightingStatusCallbacks.delete(update);};},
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
  ...(["conservatory","wellness","observatory","atelier","court","library","koi","spa","greenhouse","chess","music","screening","arcade","fitness","reception","art","workshop","terrace","quiet","chef"] as const).map(circuit=>{
    const bounds=annexSupplyBounds(circuit);
    return region(circuit,bounds,bounds.y1,bounds.y2);
  }),
  region("campus",CAMPUS_GROUNDS,-.5,7.0),
  region("campus",CHEF_GROUNDS,-.5,7.0),
];

// Offline probe transport reads the exact same ordered bounds as
// bakedSupply. L1 is a separate analytic field and excluded in both paths.
export function bakedTransportOwner(x:number,y:number,z:number):Circuit {
  return regions.find(r=>r.circuit!=="L1"&&x>=r.x1&&x<=r.x2&&y>=r.y1&&y<=r.y2&&z>=r.z1&&z<=r.z2)?.circuit??"grounds";
}
const hallSupplyRegion=regions.find(r=>r.circuit==="auditorium")!;
const independentHallRegions=regions.filter(r=>r.circuit==="lift"||r.circuit==="studio"||r.circuit==="powerRoom");
const calculateBakedSupply = Fn(() => {
  const supply = float(levels.master).toVar();
  const insideRegion=(r:Region)=>positionWorld.greaterThanEqual(vec3(r.x1,r.y1,r.z1)).all()
    .and(positionWorld.lessThanEqual(vec3(r.x2,r.y2,r.z2)).all());
  If(branchTrips.greaterThan(0), () => {
    supply.assign(levels.grounds);
    for (const r of [...regions].filter(r => r.circuit !== "L1").reverse()) {
      If(insideRegion(r), () => { supply.assign(levels[r.circuit]); });
    }
  }).Else(()=>{
    // A scene dimmer alone should not enable the full regional breaker
    // loop across the entire estate. With all physical branches energized,
    // only the hall's specific bounds and its three independent exceptions
    // (lift, studio, electrical room) need evaluation.
    If(levels.auditorium.lessThan(1),()=>{
      If(insideRegion(hallSupplyRegion),()=>{
        const independent=insideRegion(independentHallRegions[0]).or(insideRegion(independentHallRegions[1])).or(insideRegion(independentHallRegions[2]));
        // TSL branch callbacks are statements: returning AssignNode
        // accidentally emits a shader return (warned/commented in r187).
        If(independent.not(),()=>{supply.assign(levels.auditorium);});
      });
    });
  });
  return supply.mul(float(1).sub(legacyView));
});

export const bakedSupply = calculateBakedSupply().toVar("housePowerSupply");
