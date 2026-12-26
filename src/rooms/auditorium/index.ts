import { screenDrape } from "./drape";
import { shouldPreloadGallery,GalleryLoadGate } from "./gallery-preload.ts";
import * as THREE from "three";

import { housePower } from "../mansion/power";
import { populateAuditorium } from "./contents";
import { buildWing } from "./wing";
import { buildCovers } from "./cover";
import { floorDetails } from "./finishes";
import { buildDecor } from "./decor";
import { buildArchitecturalLight } from "./architectural-light";
import { installPiano } from "./play-piano";
import { buildUnder } from "./under";
import { createKit } from "./kit";
import { buildLevels } from "./levels";
import { buildScreen } from "./screen";
import { Batch, pm,releaseStaticGeometryCaches } from "./prop";
import { buildSeats } from "./seats";
import {
  AUDITORIUM, AUDITORIUM_DOOR, GALLERY, GALLERY_Z, PIANO, TIER_Y, WALL, type Point, type SeatSpot,
} from "./layout";

export { AUDITORIUM, TIER_Y, floorAt, isBlocked } from "./layout";

// Cinema auditorium at the west end of the hall, entered from the lift. house.ts only wires up
// visibility, lighting, collision and the door animation.
type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;
type Controls = {
  interact: Interact;
  serviceInteract: Interact;
  sit?: (spot: SeatSpot) => void;
  inRoom: (player: Point) => boolean;
};

import { access } from "./service-route";
import { buildSlider as serviceSlider } from "./door";
export function buildAuditorium(parent: THREE.Group, { interact, serviceInteract, sit, inRoom }: Controls, stone: THREE.MeshStandardMaterial, glass: THREE.Material) {
  const kit = createKit(parent, stone);
  const { box, slab, mats: m } = kit;
  const a = AUDITORIUM, door = AUDITORIUM_DOOR, H = a.height;

  slab(a, 0, m.carpet);
  slab(a, H, m.ceiling, false);

  // Shell: west, north and south walls, plus the east wall with the entrance a solid upper tier.
  const zStart = a.z1 - WALL, zEnd = a.z2 + WALL;
  const xFrom = a.x1 - WALL, xTo = door.x + WALL / 2;
  const westClosure=box(WALL, H, zEnd - zStart, a.x1 - WALL / 2, H / 2, (zStart + zEnd) / 2, m.wall);
  // The curved baffle replaces this flat closure on the gallery side.
  westClosure.userData.st=0;
  const serviceZ=a.z1-WALL/2;
  for(const [l,r] of [[xFrom,access-.84],[access+.84,xTo]])
    box(r-l,H,WALL,(l+r)/2,H/2,serviceZ,m.wall);
  box(1.68,H-2.4,WALL,access,(H+2.4)/2,serviceZ,m.wall);
  let gallery:((visible:boolean)=>void)|undefined;
  const service=serviceSlider(kit,{x:access,z:serviceZ,height:2.4,width:1.68,axis:"x",leaves:2,
    name:"Speaker gallery",ready:()=>!!gallery,keepOpen:p=>Math.abs(p.x-access)<.84&&Math.abs(p.z-serviceZ)<.7});
  const galleryGate=new GalleryLoadGate();
  function warmGallery(p:Point,zone:string){
    if(gallery||!shouldPreloadGallery(zone,p,access)||!galleryGate.begin(performance.now()))return;
    void import("./speaker-gallery").then(module=>{
      // Build off-scene first. A rejected construction must not leave a
      // partially attached gallery or duplicate interaction targets.
      const staged=new THREE.Group(),registrations:Parameters<Interact>[]=[];
      const ready=module.buildGallery(staged,(...args)=>{registrations.push(args);});
      ready(false);
      for(const args of registrations)serviceInteract(...args);
      for(const child of [...staged.children])parent.add(child);
      gallery=ready;
      releaseStaticGeometryCaches();
      galleryGate.finish(true,performance.now());
    }).catch(error=>{
      console.warn("Gallery load failed",error);
      galleryGate.finish(false,performance.now());
    });
  }
  const sign=document.createElement("canvas");
  sign.width=512;sign.height=64;
  const ink=sign.getContext("2d")!;
  ink.fillStyle="#211d19";ink.fillRect(0,0,512,64);ink.fillStyle="#f6d698";ink.font="bold 33px sans-serif";
  ink.fillText("B  /  SPEAKER GALLERY",38,44);
  const plaque=new THREE.Mesh(new THREE.PlaneGeometry(1.62,.2025),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(sign)}));
  plaque.position.set(access,2.59,a.z1+.07);parent.add(plaque);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z2 + WALL / 2, m.wall);
  const wall = (z1: number, z2: number, y1: number, y2: number) => box(WALL, y2 - y1, z2 - z1, door.x, (y1 + y2) / 2, (z1 + z2) / 2, m.wall);
  const lo = door.z - door.width / 2, hi = door.z + door.width / 2;
  wall(zStart, lo, 0, H);
  wall(hi, zEnd, 0, H);
  wall(lo, hi, door.height, H);

  buildUnder(kit);
  const play = installPiano(parent);
  interact([3.45, 1.4, 1.55], { x: PIANO.x + .35, y: .73, z: PIANO.z },
    "Play grand piano", 3.5, p => inRoom(p) && p.y < 2.5, play);

  buildDecor(kit);
  buildArchitecturalLight(kit);
  floorDetails(kit);
  const cinema = buildScreen(kit);
  const drape=screenDrape(kit);
  drape();
  buildSeats(kit, { interact, sit, inRoom });
  buildLevels(kit);
  const galleryDoor=buildCovers(kit, glass);
  const tapDoor = (label: string, door: { toggle(): void }, x: number, z: number) =>
    interact([1.8, 2.4, .6], { x, y: 1.2, z }, label, 2.8, p => p.y < 2.9, () => door.toggle());
  tapDoor("Piano gallery door", galleryDoor, GALLERY.doorX, GALLERY_Z);
  tapDoor("Speaker gallery door", service, access, serviceZ);
  const lampOn=new THREE.Color(0xffce95),lampOff=new THREE.Color(0x38352e),glowOn=new THREE.Color(0xffbf80),glowOff=new THREE.Color(0x393025);
  const stepOn=new THREE.Color(0xb97a35),stepOff=new THREE.Color(0x2b2118),step=pm().step;
  const paintHallLights=()=>{
    const level=housePower.brightness("auditorium");
    m.lamp.color.copy(lampOff).lerp(lampOn,level);
    m.glow.color.copy(glowOff).lerp(glowOn,level);
    // In a film scene the existing amber aisle markers stay legible,
    // but a real breaker-off still darkens them immediately.
    step.color.copy(stepOff).lerp(stepOn,housePower.on("auditorium")?Math.max(.20,level):0);
  };
  paintHallLights();housePower.listenLighting(paintHallLights);
  housePower.listen(() => {
    if (!housePower.on("cinemaAV")) { cinema.clearTransmission(); cinema.feed(null); }
  });

  // The global optimiser skips the cinema root. Merge opaque architectural pieces
  // locally, leaving the player, sliding leaves, glass and studio independently addressable.
  const architecture = new Batch();
  for (const mesh of [...parent.children]) {
    if (!(mesh instanceof THREE.Mesh) || !mesh.userData.st || mesh.material.transparent || Array.isArray(mesh.material)) continue;
    mesh.updateMatrix();
    architecture.place(mesh.geometry, mesh.material, mesh.matrix);
    parent.remove(mesh);
  }
  architecture.flush(parent, "Cinema architecture", 8);

  const contents = new THREE.Group();
  contents.name = "AUD contents";
  contents.position.set(a.x, 0, a.z);
  parent.add(contents);

  const controlLevel = new THREE.Group();
  controlLevel.name = "Auditorium upper control level";
  controlLevel.position.y = TIER_Y;
  parent.add(controlLevel);
  const wing = buildWing(controlLevel, {
    interact: (size, p, label, range, allowed, action) =>
      interact(size, { ...p, y: p.y + TIER_Y }, label, range,
        player => player.y > TIER_Y + .5 && allowed({ ...player, y: player.y - TIER_Y }), action),
  }, stone);
  const studioCamera = new THREE.PerspectiveCamera();
  return {
    cinema, serviceOpen:()=>gallery ? service.open() : 0, galleryOpen: galleryDoor.open,
    populate() { populateAuditorium(contents); wing.populate(cinema); },
    update(camera: THREE.Camera, zone: string,liftOpening?:number) {
      const p=camera.position;
      const visiting=!!gallery && zone==="speaker-gallery";
      warmGallery(p,zone);
      // The enclosed gallery has no line of sight to seats or studio equipment.
      westClosure.visible = contents.visible = controlLevel.visible = !visiting;
      gallery?.(visiting || (zone==="auditorium" && service.open()>0 && p.y<3 && p.z<a.z1+8 && Math.abs(p.x-access)<6));
      if(zone!=="auditorium"&&!visiting){wing.update(studioCamera,zone,camera);return;}
      drape();
      studioCamera.projectionMatrix.copy(camera.projectionMatrix);
      studioCamera.position.copy(camera.position);
      studioCamera.position.y -= TIER_Y;
      studioCamera.quaternion.copy(camera.quaternion);
      studioCamera.updateMatrixWorld(true);
      wing.update(studioCamera, zone, camera,gallery ? service.open():0,liftOpening);
    },
    door: {
      update(player: Point, dt: number,zone:string) { warmGallery(player,zone);service.update(player,dt); galleryDoor.update(player,dt); wing.door.update({ ...player, y: player.y - TIER_Y }, dt); },
    },
  };
}
