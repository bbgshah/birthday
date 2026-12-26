import {CHEF,CHEF_ENTRY,CHEF_ROOM} from "./rooms/mansion/chef-layout.ts";
import {QUIET,QUIET_ENTRY,QUIET_ROOM} from "./rooms/mansion/quiet-garden-layout.ts";
import {resolveSavedPosition} from "./rooms/resume-position.ts";
import {ART,ART_ENTRY,ART_ROOM} from "./rooms/mansion/art-layout.ts";
import {WORKSHOP,WORKSHOP_ENTRY,WORKSHOP_ROOM} from "./rooms/mansion/workshop-layout.ts";
import {RECEPTION,RECEPTION_ENTRY,RECEPTION_ROOM} from "./rooms/mansion/reception-layout.ts";
import {SPA,SPA_ROOM,SPA_ENTRY} from "./rooms/mansion/spa-layout.ts";
import {CAMPUS_GROUNDS,CAMPUS_GATE,CAMPUS_ROOM} from "./rooms/mansion/campus-layout.ts";
import {FITNESS,FITNESS_ENTRY,FITNESS_ROOM} from "./rooms/mansion/fitness-layout.ts";
import {TERRACE,TERRACE_ENTRY,TERRACE_ROOM} from "./rooms/mansion/terrace-layout.ts";
import {ARCADE,ARCADE_ENTRY,ARCADE_ROOM} from "./rooms/mansion/arcade-layout.ts";
import {SCREENING,SCREENING_ENTRY,SCREENING_ROOM} from "./rooms/mansion/screening-layout.ts";
import {MUSIC,MUSIC_ENTRY,MUSIC_ROOM} from "./rooms/mansion/music-layout.ts";
import {GREENHOUSE,GREENHOUSE_ROOM,GREENHOUSE_ENTRY} from "./rooms/mansion/greenhouse-layout.ts";
import {sweepGround,findStandingExit} from "./rooms/navigation-model.ts";
import {CHESS,CHESS_ENTRY,CHESS_ROOM} from "./rooms/mansion/chess-layout.ts";
import {KOI,KOI_ENTRY,KOI_ROOM} from "./rooms/mansion/koi-layout.ts";
import * as THREE from "three";
import { SERVICE_ROOM, CONSERVATORY_ROOM, WELLNESS_ROOM, OBSERVATORY_ROOM, ATELIER_ROOM, COURT_ROOM, LIBRARY_ROOM, type RoomId } from "./rooms";
import {
  AUDITORIUM, TIER_Y,
  buildAuditorium, floorAt, isBlocked,
} from "./rooms/auditorium";
import { access, serviceFloor, serviceWalk } from "./rooms/auditorium/service-route";
import { GALLERY, GALLERY_Z } from "./rooms/auditorium/layout";
import { createArchive } from "./rooms/mansion/archive";
import { archiveSurface, inLegacyRoom, ORIGINAL_BALCONY, ORIGINAL_ROOM } from "./rooms/mansion/legacy-room/layout";
import { buildElevator, liftLanding } from "./rooms/mansion/elevator";
import { legacyView, shareHousePower } from "./rooms/mansion/power";
import { EstateSun, EstateSkyLight, setLeafDaylight, interiorSunTransmission } from "./rooms/mansion/lighting";
import { createEstateSunShadows } from "./rooms/mansion/sun-shadows";
import { buildMansion } from "./rooms/mansion";
import { BASEMENT_Y, LIFT, LIFT_PORTAL, cinemaLocal, cinemaWorld, placeCinema } from "./rooms/mansion/basement";
import { EYE, estateFloor, estateZone, SUITES, UPPER, within, type EstateZone, type Point } from "./rooms/mansion/layout";
import type { Interact, Seating } from "./rooms/mansion/kit";
import { CONSERVATORY, CONSERVATORY_ENTRY } from "./rooms/mansion/conservatory-layout.ts";
import { OBSERVATORY,OBSERVATORY_ENTRY } from "./rooms/mansion/observatory-layout.ts";
import { WELLNESS,WELLNESS_ENTRY } from "./rooms/mansion/wellness-layout.ts";
import { ATELIER,ATELIER_ENTRY } from "./rooms/mansion/atelier-layout.ts";
import { COURT,COURT_ENTRY } from "./rooms/mansion/court-layout.ts";
import { LIBRARY,LIBRARY_ENTRY } from "./rooms/mansion/library-layout.ts";

const MARGIN = .28;
let activeFloor = 0;
let liftFloor = 0;
let wingAccess = false;
let visitingService=false;
type HouseZone = typeof SERVICE_ROOM | EstateZone | "L1" | "elevator" | "archive" | "auditorium" | null;

export function cinemaSurface(x: number, z: number, floor: number) {
  if (floor > BASEMENT_Y + TIER_Y + .3) return false;
  const q = cinemaLocal({ x, y: floor, z });
  return within(AUDITORIUM, q.x, q.z, -.10);
}

const groundArchive = (x: number, z: number, floor: number) => wingAccess && Math.abs(floor) < .45 && archiveSurface(x, z);

export function houseZone(x: number, z: number): HouseZone {
  if(visitingService)return SERVICE_ROOM;
  if (within(LIFT, x, z)) return "elevator";
  if (groundArchive(x, z, activeFloor)) return inLegacyRoom(x, z) ? "L1" : "archive";
  if (cinemaSurface(x, z, activeFloor)) return "auditorium";
  return estateZone(x, z, activeFloor);
}

export function floorHeight(x: number, z: number, previous = activeFloor) {
  if(visitingService){
    const q=cinemaLocal({x,z,y:previous});
    return activeFloor=BASEMENT_Y+(serviceFloor(q.x,q.z,.26,q.y)??q.y);
  }
  if (within(LIFT, x, z)) return (activeFloor = liftFloor);
  if (groundArchive(x, z, previous)) return (activeFloor = 0);
  if (cinemaSurface(x, z, previous)) {
    const q = cinemaLocal({ x, y: previous, z });
    return (activeFloor = BASEMENT_Y + floorAt(q.x, q.z, q.y));
  }
  return (activeFloor = estateFloor(x, z, previous));
}

// Three traverses invisible children for world transforms even when culled.
// Refresh the full subtree once on return, including any moving parts.
class FloorGroup extends THREE.Group {
  private skipped = false;
  override updateMatrixWorld(force?: boolean) {
    if (!this.visible) { this.skipped = true; return; }
    super.updateMatrixWorld(force || this.skipped);
    this.skipped = false;
  }
}

type Controls = { root: THREE.Scene; interact: Interact; interactInside?: Interact; sit?: (spot: Seating) => void; cullAnnexes?:boolean };

export function createHouse({ root, interact, interactInside = interact, sit,cullAnnexes=false }: Controls) {
  shareHousePower();
  const estate = new FloorGroup(), cinema = new FloorGroup();
  estate.name = "Glass mansion";
  cinema.name = "Underground auditorium";
  placeCinema(cinema);
  const liftShaft = new THREE.Group();
  liftShaft.name = "Rear salon lift";
  root.add(estate, cinema, liftShaft);
  const mansion = buildMansion(estate, interact, sit,cullAnnexes);
  let liveSunShadows=false;
  const lift = buildElevator(liftShaft, mansion.materials, interact);
  const archive = createArchive(root, interact, lift, mansion.materials, interactInside, sit);
  liftFloor = lift.height;
  const aud = buildAuditorium(cinema, {
    interact: (size, p, label, range, allowed, action) => {
      return interact([size[2], size[1], size[0]], cinemaWorld(p), label, range,
        player => (visitingService ? label === "Speaker gallery door" : cinemaSurface(player.x, player.z, player.y - EYE)) && allowed(cinemaLocal(player)), action);
    },
    serviceInteract: (size,p,label,range,allowed,action) =>
      interact([size[2],size[1],size[0]],cinemaWorld(p),label,range,
        player=>visitingService && allowed(cinemaLocal(player)),action),
    sit: sit && (spot => {
      const p = cinemaWorld(spot), out = cinemaWorld({ ...spot.out, y: 0 });
      sit({ ...spot, ...p, yaw: spot.yaw + Math.PI / 2,
        out: { x: out.x, z: out.z, yaw: spot.out.yaw + Math.PI / 2 } });
    }),
    inRoom: p => p.y > 0 && p.y < AUDITORIUM.height && within(AUDITORIUM, p.x, p.z, -.12),
  }, mansion.materials.stone, mansion.materials.visionGlass);
  aud.populate();
  const localCamera = new THREE.PerspectiveCamera();
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
  const daylight = new EstateSun(0xffdec2, 0);
  const skylight = new EstateSkyLight(0xc9ddff,0);
  const skyWhite = new THREE.Color(0xffffff);
  // Center the sun's projection over the estate while keeping its direction
  // aligned with the sky shader. The target is part of the scene.
  daylight.target.position.set(18,0,2);
  const sunShadows = createEstateSunShadows(daylight,estate);
  root.add(daylight,skylight,daylight.target);
  function view(camera: THREE.Camera, zone: HouseZone, day?: { sun: THREE.Color; sky?: THREE.Color; strength: number; angle: number }) {
    const atB = zone === "elevator" && lift.height === BASEMENT_Y;
    aud.cinema.remote.atLanding = atB;
    const inCinema = zone === "auditorium" || visitingService || atB, inArchive = zone === "archive", inOriginal = zone === "L1";
    const rearView = zone === "elevator" && lift.rearFraction > 0;
    legacyView.value = Number(inOriginal || inArchive || rearView);
    cinema.visible = inCinema || (zone === "elevator" && lift.visibleFloor === BASEMENT_Y);
    estate.visible = !inCinema && !legacyView.value && (zone !== "elevator" ||
      lift.visibleFloor === 0 || lift.visibleFloor === UPPER);
    archive.view(camera, inArchive, inOriginal, zone === "elevator");
    if (estate.visible && !inArchive) mansion.updateGarden(camera, day?.strength ?? 1,liveSunShadows);
    if (inCinema) {
      const local = cinemaLocal(camera.position);
      localCamera.projectionMatrix.copy(camera.projectionMatrix);
      localCamera.position.set(local.x, local.y, local.z);
      localCamera.quaternion.copy(camera.quaternion).premultiply(rotation);
      localCamera.updateMatrixWorld(true);
      aud.update(localCamera, atB ? "auditorium" : zone ?? SERVICE_ROOM,atB?lift.frontFraction:undefined);
    } else {
      aud.update(camera, zone ?? "");
    }
    if (!inCinema) aud.cinema.pause();
    const sunStrength = day?.strength ?? 1;
    const daylightFactor = THREE.MathUtils.smoothstep(sunStrength,.055,.9);
    // In daylight the sun is the strong directional key and the sky is
    // the softer fill. Retain the much dimmer original night contribution.
    daylight.intensity = sunStrength * (.48 + .92 * daylightFactor);
    skylight.intensity = daylightFactor * 2.4;
    if (day) {
      skylight.color.copy(day.sky ?? day.sun).lerp(skyWhite,.38);
      daylight.color.copy(day.sun);
      const focus=sunShadows.focus(estate.visible,zone,camera.position,day.angle);
      // Translate both light and aim together: the solar direction,
      // indoor transmission and foliage shading must remain unchanged.
      daylight.target.position.set(focus.x,0,focus.z);
      daylight.position.set(focus.x+35*Math.cos(day.angle),8+34*Math.sin(day.angle),focus.z+26);
      setLeafDaylight(daylight.position,daylight.target.position,day.strength);
      sunShadows.update(estate.visible,day.angle);
    }
  }

  function walkable(x: number, z: number, previous: Point) {
    const feet = previous.y - EYE;
    const q = cinemaLocal({ x, y: feet, z });
    const oldCinema = cinemaSurface(previous.x, previous.z, feet);
    if(visitingService || oldCinema && q.y<.45 && q.z<AUDITORIUM.z1+MARGIN && Math.abs(q.x-access)<.84){
      return serviceWalk(q.x,q.z,q.y,MARGIN,aud.serviceOpen()>.96);
    }
    const fromCabin = within(LIFT, previous.x, previous.z);
    const toCabin = within(LIFT, x, z);
    const fromArchive = groundArchive(previous.x, previous.z, feet);
    const land = liftLanding(feet);
    const frontOpen = () => land !== undefined && lift.clearPortal(land, x, MARGIN);
    const rearOpen = () => land === 0 && lift.rearClear &&
      Math.abs(x - LIFT.center) < LIFT.opening / 2 - MARGIN;
    if (fromCabin || toCabin) {
      if (x < LIFT.x1 + MARGIN || x > LIFT.x2 - MARGIN) return false;
      if (fromCabin && toCabin) return (z >= LIFT.z1 + MARGIN || rearOpen()) &&
        (z <= LIFT_PORTAL - MARGIN || frontOpen());
      const otherZ = fromCabin ? z : previous.z;
      if (otherZ < LIFT.z1) return (fromCabin || fromArchive) && rearOpen();
      return otherZ > LIFT_PORTAL && frontOpen();
    }
    if (fromArchive) {
      if (z >= LIFT.z1 - MARGIN && rearOpen()) return z < LIFT.z1 + .08;
      return archive.walkable(x, z, MARGIN);
    }
    if (!oldCinema && land !== undefined && within(LIFT, x, z, -MARGIN) &&
      !(z > LIFT_PORTAL && frontOpen())) return false;
    if (oldCinema) {
      if (q.y < .6 && Math.abs(q.z-GALLERY_Z)<MARGIN && Math.abs(q.x-GALLERY.doorX)<.85 &&
          aud.galleryOpen()<.95) return false;
      if (z <= LIFT_PORTAL + .43 && frontOpen()) return true;
      return within(AUDITORIUM, q.x, q.z, MARGIN) && !isBlocked(q.x, q.z, MARGIN);
    }
    return mansion.walkable(x, z, previous, MARGIN);
  }

  return {
    groups: [cinema, estate, liftShaft, archive.landing], estate, cinema, liftShaft, view,
    setTreeDetail:mansion.setTreeDetail,
    annexVisibility:mansion.annexVisibility,
    updateAnnexVisibility:(camera:THREE.Camera)=>mansion.updateAnnexVisibility(camera,liveSunShadows),
    setSunShadows(enabled:boolean,refresh=false) {
      liveSunShadows=enabled;
      if(enabled)mansion.restoreAnnexes();
      sunShadows.setEnabled(enabled,refresh);
      interiorSunTransmission.value=enabled ? .74 : 0;
    },
    bakeOccluders: mansion.bakeOccluders,
    get inWing() { return wingAccess; },
    restoreWing(x: number, z: number, floor: number, saved: boolean) {
      wingAccess = saved && Math.abs(floor) < .45 && archiveSurface(x, z);
    },
    async restoreSavedPosition(saved:unknown,signal?:AbortSignal){
      const target=await resolveSavedPosition(saved,{
        estate(p){
          const actual=estateFloor(p.x,p.z,p.floor);
          if(Math.abs(actual-p.floor)>.52||!mansion.walkable(p.x,p.z,{x:p.x,z:p.z,y:actual+EYE},MARGIN))return null;
          return actual;
        },
        cinema(p){
          const local=cinemaLocal({x:p.x,z:p.z,y:p.floor});
          const floor=BASEMENT_Y+floorAt(local.x,local.z,local.y);
          // floorAt establishes the same collision tier used by isBlocked.
          if(Math.abs(floor-p.floor)>.52||!walkable(p.x,p.z,{x:p.x,z:p.z,y:floor+EYE}))return null;
          return floor;
        },
        lift(p){
          const floor=lift.height;
          return walkable(p.x,p.z,{x:p.x,z:p.z,y:floor+EYE})?floor:null;
        },
        async legacy(p,interior){
          if(interior&&!await archive.prepareRestore(signal))return false;
          return !signal?.aborted&&archive.restoreWalkable(p.x,p.z,MARGIN);
        },
      });
      if(!target||signal?.aborted)return null;
      // This is the first state mutation for the recovered room. No invalid
      // saved coordinate has been assigned to the camera or world floor.
      wingAccess=target.wing;visitingService=false;liftFloor=lift.height;
      activeFloor=floorHeight(target.x,target.z,target.floor);
      archive.setOccupied(target.zone==="legacy");
      return {...target,floor:activeFloor};
    },
    setOccupied: archive.setOccupied,
    get rearVisible() { return lift.rearFraction > 0; },
    get liftDestination() { return lift.destinationFloor; },
    get legacyReady() { return archive.ready; },
    bedroomLighting: archive.bedroomLighting,
    inspectRoom(id: RoomId | typeof SERVICE_ROOM | typeof CONSERVATORY_ROOM | typeof WELLNESS_ROOM | typeof OBSERVATORY_ROOM | typeof ATELIER_ROOM | typeof COURT_ROOM | typeof LIBRARY_ROOM | typeof KOI_ROOM | typeof SPA_ROOM | typeof CAMPUS_ROOM | typeof GREENHOUSE_ROOM | typeof CHESS_ROOM | typeof MUSIC_ROOM | typeof SCREENING_ROOM | typeof ARCADE_ROOM | typeof FITNESS_ROOM | typeof RECEPTION_ROOM | typeof ART_ROOM | typeof WORKSHOP_ROOM | typeof TERRACE_ROOM | typeof QUIET_ROOM | typeof CHEF_ROOM) {
      if(id===CHEF_ROOM)return {id,...CHEF,floor:0,entrance:{x:CHEF_ENTRY.x,y:0,z:CHEF_ENTRY.z}};
      if(id===QUIET_ROOM)return {id,...QUIET,floor:0,entrance:{x:QUIET_ENTRY.x,y:0,z:QUIET_ENTRY.z}};
      if(id===ART_ROOM)return {id,...ART,floor:0,entrance:{x:ART_ENTRY.x,y:0,z:ART_ENTRY.z}};
      if(id===WORKSHOP_ROOM)return {id,...WORKSHOP,floor:0,entrance:{x:WORKSHOP_ENTRY.x,y:0,z:WORKSHOP_ENTRY.z}};
      if(id===RECEPTION_ROOM)return {id,...RECEPTION,floor:0,entrance:{x:RECEPTION_ENTRY.x,y:0,z:RECEPTION_ENTRY.z}};
      if(id===FITNESS_ROOM)return {id,...FITNESS,floor:0,entrance:{x:FITNESS_ENTRY.x,y:0,z:FITNESS_ENTRY.z}};
      if(id===TERRACE_ROOM)return {id,...TERRACE,floor:0,entrance:{x:TERRACE_ENTRY.x,y:0,z:TERRACE_ENTRY.z}};
      if(id===ARCADE_ROOM)return {id,...ARCADE,floor:0,entrance:{x:ARCADE_ENTRY.x,y:0,z:ARCADE_ENTRY.z}};
      if(id===SCREENING_ROOM)return {id,...SCREENING,floor:0,entrance:{x:SCREENING_ENTRY.x,y:0,z:SCREENING_ENTRY.z}};
      if(id===MUSIC_ROOM)return {id,...MUSIC,floor:0,entrance:{x:MUSIC_ENTRY.x,y:0,z:MUSIC_ENTRY.z}};
      if(id===CHESS_ROOM)return {id,...CHESS,floor:0,entrance:{x:CHESS_ENTRY.x,y:0,z:CHESS_ENTRY.z}};
      if(id===GREENHOUSE_ROOM)return {id,...GREENHOUSE,floor:0,entrance:{x:GREENHOUSE_ENTRY.x,y:0,z:GREENHOUSE_ENTRY.z}};
      if(id===CAMPUS_ROOM)return {id,...CAMPUS_GROUNDS,floor:0,entrance:{x:CAMPUS_GATE.x,y:0,z:CAMPUS_GATE.z}};
      if(id===SPA_ROOM)return {id,...SPA,floor:0,entrance:{x:SPA_ENTRY.x,y:0,z:SPA_ENTRY.z}};
      if(id===KOI_ROOM)return {id,...KOI,floor:0,entrance:{x:KOI_ENTRY.x,y:0,z:KOI_ENTRY.z}};
      if(id===LIBRARY_ROOM)return {id,...LIBRARY,floor:0,entrance:{x:LIBRARY_ENTRY.x,y:0,z:LIBRARY_ENTRY.z}};
      if(id===COURT_ROOM)return {id,...COURT,floor:0,entrance:{x:COURT_ENTRY.x,y:0,z:COURT_ENTRY.z}};
      if(id===ATELIER_ROOM)return {id,...ATELIER,floor:0,entrance:{x:ATELIER_ENTRY.x,y:0,z:ATELIER_ENTRY.z}};
      if(id===OBSERVATORY_ROOM)return {id,...OBSERVATORY,floor:0,entrance:{x:OBSERVATORY_ENTRY.x,y:0,z:OBSERVATORY_ENTRY.z}};
      if(id===WELLNESS_ROOM)return {id,...WELLNESS,floor:0,entrance:{x:WELLNESS_ENTRY.x,y:0,z:WELLNESS_ENTRY.z}};
      if(id===CONSERVATORY_ROOM)return {id,...CONSERVATORY,floor:0,entrance:{x:CONSERVATORY_ENTRY.x,y:0,z:CONSERVATORY_ENTRY.z}};
      if(id===SERVICE_ROOM)return {id,entrance:cinemaWorld({x:access,y:0,z:AUDITORIUM.z1})};
      if (id === "L1") return { id, ...ORIGINAL_ROOM, floor: 0, balcony: ORIGINAL_BALCONY };
      const room = SUITES.find(s => s.id === id);
      return room && { ...room, floor: UPPER };
    },
    safeStandingSpot(preferred:{x:number;z:number},entry:Point,floor:number) {
      const previous={x:entry.x,z:entry.z,y:floor+EYE};
      return findStandingExit(preferred,entry,candidate=>walkable(candidate.x,candidate.z,previous));
    },
    // Read-only photo camera route: remain at the player's actual floor and
    // inside the same visible room. Do not use move()/floorHeight(), which
    // update global collision and lift state.
    photoWalkable(zone:HouseZone,floor:number,from:{x:number;z:number},to:{x:number;z:number}) {
      if(![floor,from.x,from.z,to.x,to.z].every(Number.isFinite)||houseZone(to.x,to.z)!==zone)return false;
      if(zone===SERVICE_ROOM){
        const q=cinemaLocal({...to,y:floor});
        const surface=serviceFloor(q.x,q.z,.12,q.y);
        if(surface===undefined||Math.abs(surface-q.y)>.22)return false;
      }else if(zone==="auditorium"){
        const q=cinemaLocal({...to,y:floor});
        if(Math.abs(floorAt(q.x,q.z,q.y)-q.y)>.25)return false;
      }else if(zone!=="L1"&&Math.abs(estateFloor(to.x,to.z,floor)-floor)>.25)return false;
      return walkable(to.x,to.z,{...from,y:floor+EYE});
    },
    get physicalFloor(){return activeFloor;},
    move(p: Point, oldX: number, oldZ: number) {
      const feet=activeFloor;
      const next=sweepGround({x:oldX,z:oldZ},p,(x,z,from)=>walkable(x,z,{...from,y:feet+EYE}));
      p.x=next.x;p.z=next.z;
      if(visitingService||cinemaSurface(oldX,oldZ,feet)){
        const q=cinemaLocal({...p,y:feet+EYE});
        if(Math.abs(q.x-access)<.84&&q.y<2.5&&Math.abs(q.z-AUDITORIUM.z1)<1)visitingService=q.z<AUDITORIUM.z1;
        if(visitingService)return;
      }
      if (within(LIFT, p.x, p.z)) wingAccess = false;
      else if (within(LIFT, oldX, oldZ) && p.z < LIFT.z1 && archiveSurface(p.x, p.z)) wingAccess = true;
    },
    step(p: Point, dt: number) {
      lift.step(dt);
      liftFloor = lift.height;
      if (!visitingService && within(LIFT, p.x, p.z)) {activeFloor=liftFloor;p.y=liftFloor+EYE;}
      archive.step(p, dt, wingAccess);
      aud.door.update(cinemaLocal(p), dt,houseZone(p.x,p.z)??"");
      mansion.step(p, dt);
    },
  };
}
