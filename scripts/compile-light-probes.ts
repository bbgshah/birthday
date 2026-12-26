import {CHEF,chefOpaqueWalls} from "../src/rooms/mansion/chef-layout.ts";
import {bakedTransportOwner} from "../src/rooms/mansion/power";
import {diffuseTransport,finishReflectance,sameOwnerSeed,transportLinks,transportReceivers,type TransportGrid} from "../src/rooms/mansion/probe-transport.ts";
import {ART,artWalls} from "../src/rooms/mansion/art-layout.ts";
import {WORKSHOP} from "../src/rooms/mansion/workshop-layout.ts";
import {terraceBakeOccluders} from "../src/rooms/mansion/terrace-layout.ts";
import {musicBakeOccluders} from "../src/rooms/mansion/music-layout.ts";
import { bakeGallery } from "./bake-gallery";
import { Color, ColorManagement, MathUtils, Scene, Vector3, Box3, Ray, type Group } from "three";
import { bollardAngularFalloff } from "../src/rooms/mansion/garden-path-lights.ts";
import { fixtureFalloff,linearEmitterSamples,spotAngularFalloff } from "../src/rooms/mansion/fixture-energy";
import { createHouse } from "../src/house";
import { AUDITORIUM, CONTROL_HEIGHT, CONTROL_ROOMS, MEZZANINE, MEZZANINE_THICKNESS, TIER_Y } from "../src/rooms/auditorium/layout";
import { BASEMENT_Y, cinemaLocal, cinemaWorld } from "../src/rooms/mansion/basement";
import { CORE, ROTUNDA, STAIR, SUITES, UPPER, estateFloor, within } from "../src/rooms/mansion/layout";
import { ANNEX_LIGHTS,annexAtPoint,annexLightFade,annexSupplyBounds,ESTATE_PROBE_SPACING,type AnnexLightRoom } from "../src/rooms/mansion/annex-lighting.ts";
import {campusWithin} from "../src/rooms/mansion/campus-layout.ts";
import { WELLNESS } from "../src/rooms/mansion/wellness-layout.ts";
import { ATELIER } from "../src/rooms/mansion/atelier-layout.ts";
import type { Block } from "../src/rooms/mansion/kit";
import { LIGHT_LAYERS, type Fixture, type LightLayer } from "../src/rooms/mansion/light-fixtures";

const STEP = ESTATE_PROBE_SPACING, RANGE = 24;
// Keep the original .8 m lattice origin and include the appended south
// campus and its final interpolation guard cells.
const ORIGIN = new Vector3(-22.0, -15.2, -61.6);
// Append east guard cells for Chef grounds; the original .8 m lattice origin is unchanged.
const NX = 123, NY = 38, NZ = 180;
const COLORS = { fixed: 0xffe6c9, bedroom: 0xffe2c8, studioCeiling: 0xffe6c4, studioStrip: 0xffd9a8, foyerCove: 0xffe1bd, screen: 0xffffff, hallPendant: 0xffbe83 };
const smooth = MathUtils.smoothstep;

const mezzanineSlab = new Box3().setFromPoints([
  cinemaWorld({ x: MEZZANINE.x1, y: TIER_Y, z: MEZZANINE.z1 }),
  cinemaWorld({ x: MEZZANINE.x2, y: TIER_Y - MEZZANINE_THICKNESS, z: MEZZANINE.z2 }),
].map(p => new Vector3(p.x, p.y, p.z)));

function fixedTransport(occluders:Box3[]){
  const grid:TransportGrid={size:[NX,NY,NZ],origin:ORIGIN.toArray() as [number,number,number],step:STEP};
  const n=NX*NY*NZ,owners=new Uint16Array(n),active=new Uint8Array(n),seed=new Float32Array(n);
  const names=new Map<string,number>(),albedo:number[]=[0];
  const owner=(name:string)=>{
    let id=names.get(name);if(id===undefined){id=names.size+1;names.set(name,id);albedo[id]=finishReflectance(name).luminance;}return id;
  };
  for(let z=0;z<NZ;z++)for(let y=0;y<NY;y++){
    const pz=ORIGIN.z+(z+.5)*STEP,py=ORIGIN.y+(y+.5)*STEP;
    if(py<-.4||py>8.9)continue;
    for(let x=0;x<NX;x++){
      const px=ORIGIN.x+(x+.5)*STEP,i=x+NX*(y+NY*z);
      // Include neighbors outside active transport so the guard ring matches
      // the shader's actual independently switchable region precedence.
      owners[i]=owner(bakedTransportOwner(px,py,pz));
      if(within(CORE,px,pz)||annexAtPoint(px,py,pz)||campusWithin(px,pz))active[i]=1;
    }
  }
  const links=transportLinks(grid,occluders.map(b=>({min:b.min.toArray() as [number,number,number],max:b.max.toArray() as [number,number,number]})));
  // Preserve the authored upper floor slab barrier, but don't seal the
  // real stair/rotunda opening wherever the native floor has no slab.
  for(let y=1;y<NY-1;y++){
    const py=ORIGIN.y+(y+.5)*STEP;if((py-4.1)*(py+STEP-4.1)>0)continue;
    for(let z=1;z<NZ-1;z++)for(let x=1;x<NX-1;x++){
      const px=ORIGIN.x+(x+.5)*STEP,pz=ORIGIN.z+(z+.5)*STEP;
      if(within(CORE,px,pz)&&estateFloor(px,pz,UPPER)===UPPER)links[x+NX*(y+NY*z)]|=2;
    }
  }
  return {grid,owners,seed,albedo,owner,links,receivers:transportReceivers(grid,owners,active,links)};
}

function bakeLayer(fixtures: Fixture[], layer: LightLayer, occluders: Box3[]) {
  const samples = new Float32Array(NX * NY * NZ * 4);
  const transport=layer==="fixed"?fixedTransport(occluders):undefined;
  const independent=(Object.keys(ANNEX_LIGHTS) as AnnexLightRoom[]).map(annexSupplyBounds);
  const enclosed=(p:Vector3)=>independent.some(b=>p.x>=b.x1&&p.x<=b.x2&&p.z>=b.z1&&p.z<=b.z2&&p.y>=b.y1&&p.y<=b.y2);
  const pos = new Vector3(),center=new Vector3(),emitterAxis=new Vector3(),target = new Vector3(), axis = new Vector3();
  const sample = new Vector3(), delta = new Vector3(), hit = new Vector3(), ray = new Ray();
  for (const {fixture,offset,weight} of fixtures.flatMap(fixture=>linearEmitterSamples(fixture.userData.bakeLineEmitter?.length??0).map(s=>({fixture,...s})))) {
    fixture.getWorldPosition(center);pos.copy(center);
    const spot = "isSpotLight" in fixture ? fixture : null;
    if (spot) axis.copy(center).sub(spot.target.getWorldPosition(target)).normalize();
    const emitter=fixture.userData.bakeLineEmitter;
    if(emitter&&offset!==0){
      emitterAxis.fromArray(emitter.axis);
      if(fixture.parent)emitterAxis.transformDirection(fixture.parent.matrixWorld);
      else emitterAxis.normalize();
      pos.addScaledVector(emitterAxis,offset);
    }
    const outer = spot ? Math.cos(spot.angle) : 0;
    const inner = spot ? Math.cos(spot.angle * (1 - spot.penumbra)) : 1;
    const upper = layer === "bedroom" ? SUITES.find(room => within(room, pos.x, pos.z)) : undefined;
    const localSource = cinemaLocal(pos);
    const basement = pos.y < -.8 && within(AUDITORIUM, localSource.x, localSource.z, -1.5);
    const studio = layer === "studioCeiling" || layer === "studioStrip";
    const estate = !basement && within(CORE, pos.x, pos.z, -.24);
    const annex=annexAtPoint(pos.x,pos.y,pos.z);
    const sourceOwner=transport&&pos.y>=-.4&&pos.y<=8.9
      ? transport.owner(fixture.userData.campus?"campus":bakedTransportOwner(pos.x,pos.y,pos.z)):0;
    const power = fixture.intensity*weight;
    const radius = fixture.distance;
    const low = (center: number, origin: number) => Math.max(1, Math.floor((center - radius - origin) / STEP));
    const high = (center: number, origin: number, count: number) => Math.min(count - 1, Math.ceil((center + radius - origin) / STEP));
    const nearby = basement ? [mezzanineSlab] : estate||annex ? occluders.filter(box => box.distanceToPoint(pos) < radius) : [];
    for (let z = low(pos.z, ORIGIN.z); z < high(pos.z, ORIGIN.z, NZ); z++) {
      for (let y = low(pos.y, ORIGIN.y); y < high(pos.y, ORIGIN.y, NY); y++) {
        for (let x = low(pos.x, ORIGIN.x); x < high(pos.x, ORIGIN.x, NX); x++) {
          sample.set(ORIGIN.x + (x + .5) * STEP, ORIGIN.y + (y + .5) * STEP, ORIGIN.z + (z + .5) * STEP);
          if (upper && (sample.y < UPPER - .4 || !within(upper, sample.x, sample.z, -.42))) continue;
          if (basement) {
            if (sample.y > BASEMENT_Y + AUDITORIUM.height + .35) continue;
            const local = cinemaLocal(sample);
            if (studio !== (local.y >= TIER_Y && local.y < TIER_Y + CONTROL_HEIGHT && within(CONTROL_ROOMS[0], local.x, local.z, -.12))) continue;
          } else if (sample.y < -.4 || sample.y > 8.9) {
            continue;
          }
          // Keep pavilion spill physically and electrically bounded; the
          // shared breaker region includes the final trilinear voxel.
          const spill=annex?annexLightFade(annex,sample.x,sample.y,sample.z):1;
          if(spill<=0)continue;
          // Campus path lights belong to their own broad circuit. Never
          // inject their energy into a separately powered pavilion's
          // padded interpolation region (even if its door is open).
          if(fixture.userData.campus&&enclosed(sample))continue;
          delta.subVectors(pos, sample);
          const distance = delta.length();
          if (distance >= radius || distance < .01) continue;
          delta.multiplyScalar(1 / distance);
          let mask = 1;
          if (estate && (pos.y - 4.1) * (sample.y - 4.1) < 0) {
            const t = (4.1 - sample.y) / (pos.y - sample.y);
            if (estateFloor(sample.x + t * (pos.x - sample.x), sample.z + t * (pos.z - sample.z), UPPER) === UPPER) {
              mask = .07;
            }
          }
          const cone = spot ? spotAngularFalloff(delta.dot(axis),outer,inner) : 1;
          if (cone <= 0) continue;
          if (nearby.length && mask > .1) {
            ray.origin.copy(pos);
            ray.direction.copy(delta).negate();
            for (const box of nearby) {
              if (ray.intersectBox(box, hit) && hit.distanceToSquared(pos) < (distance - .20) ** 2) {
                mask *= .17;
                break;
              }
            }
          }
          const falloff = fixtureFalloff(distance,radius);
          // Limit the light on the ceiling immediately above the tape.
          const cove = layer === "foyerCove" ? .70 - .49 * Math.max(0, -delta.y) : 1;
          const shield=fixture.userData.gardenPathLight?bollardAngularFalloff(delta.y):1;
          const focused = power * falloff * cone * cove * spill * shield;
          const direct = focused * mask;
          // Diffuse bounce fills the softer part of the shadow as the direct ray is blocked.
          const bounce = focused * (mask < .5 ? .20 : .12);
          const i = 4 * (x + NX * (y + NY * z));
          samples[i] += delta.x * direct;
          samples[i + 1] += delta.y * direct;
          samples[i + 2] += delta.z * direct;
          samples[i + 3] += direct + bounce;
          // Only unobstructed, same-electrical-owner direct energy may
          // seed the new transport. Preserve authored direct illumination
          // and its existing local bounce approximation unchanged.
          if(transport&&sourceOwner&&mask>=.5)
            transport.seed[i/4]+=sameOwnerSeed(transport.owners,i/4,sourceOwner,direct);
        }
      }
    }
  }
  // Two bounded offline transport passes; add only isotropic energy.
  // Directional lobes, texture format, quantization and mobile shader remain
  // byte-for-byte compatible. Actual per-voxel RGB bleed would require an
  // additional encoded chroma term; this scalar field cannot represent it.
  if(transport){
    const {first,second}=diffuseTransport(transport.grid,transport.owners,transport.receivers,transport.links,transport.seed,transport.albedo);
    for(let i=0;i<first.length;i++)samples[4*i+3]+=first[i]+second[i];
  }
  const min = [NX, NY, NZ], max = [0, 0, 0];
  for (let z = 1; z < NZ - 1; z++) for (let y = 1; y < NY - 1; y++) for (let x = 1; x < NX - 1; x++) {
    const energy = 4 * (x + NX * (y + NY * z)) + 3;
    if (layer === "fixed") {
      // Bake soft bounce beneath the gallery into the same field as the fixtures.
      const px = ORIGIN.x + (x + .5) * STEP, py = ORIGIN.y + (y + .5) * STEP, pz = ORIGIN.z + (z + .5) * STEP;
      const entrance = (1 - smooth(Math.abs(px - STAIR.x), 4.5, 6.5)) *
        smooth(pz, ROTUNDA.back, ROTUNDA.back + 2) * (1 - smooth(pz, 17.8, 19.8)) *
        smooth(py, -.55, -.2) * (1 - smooth(py, UPPER - .25, UPPER + .2));
      samples[energy] = Math.max(samples[energy], 1.35 * entrance);
    }
    if (samples[energy] < .005) continue;
    min[0] = Math.min(min[0], x - 1); max[0] = Math.max(max[0], x + 1);
    min[1] = Math.min(min[1], y - 1); max[1] = Math.max(max[1], y + 1);
    min[2] = Math.min(min[2], z - 1); max[2] = Math.max(max[2], z + 1);
  }
  if (min[0] === NX) throw new Error(`Empty light layer: ${layer}`);
  const size = max.map((n, i) => n - min[i] + 1);
  const data = new Uint8Array(size.reduce((a, b) => a * b, 4));
  let out = 0;
  for (let z = min[2]; z <= max[2]; z++) for (let y = min[1]; y <= max[1]; y++) for (let x = min[0]; x <= max[0]; x++) {
    const i = 4 * (x + NX * (y + NY * z));
    const energy = samples[i + 3];
    // A dark border keeps trilinear lookups outside the volume from leaking light.
    const edge = x === min[0] || x === max[0] || y === min[1] || y === max[1] || z === min[2] || z === max[2];
    const alpha = !edge && energy >= .005 ? Math.round(255 * Math.sqrt(Math.min(1, energy / RANGE))) : 0;
    for (let c = 0; c < 3; c++) data[out++] = alpha ? Math.min(255, 8 * Math.round(16 * (1 + samples[i + c] / energy))) : 128;
    data[out++] = alpha;
  }
  const colors = new Color(COLORS[layer]).toArray();
  return { layout: { layer, origin: ORIGIN.toArray().map((n, i) => n + min[i] * STEP), size, step: STEP, colors, bytes: data.length }, data };
}

function compileVolumes(roots: Group[], blocks: Block[], selected: readonly LightLayer[]) {
  // Surfaces thinner than the probe spacing include glass and trim.
  const occluders = blocks.filter(b => !b.open && b.x2 - b.x1 > .4 && b.z2 - b.z1 > .4 &&
    b.top - b.bottom > .38 && b.bottom < 8.7)
    .map(b => new Box3(new Vector3(b.x1, b.bottom, b.z1), new Vector3(b.x2, b.top, b.z2)));
  // The wellness timber-backed wall and side ceiling slabs are opaque;
  // add their thin volumes explicitly (glazed walls remain transmissive).
  const b=WELLNESS;
  occluders.push(new Box3(new Vector3(b.x1,0,b.z1-.11),new Vector3(b.x2,b.height,b.z1+.11)));
  for(const side of [-1,1]){
    const center=b.x+side*3.94;
    occluders.push(new Box3(new Vector3(center-2.1,b.height-.055,b.z1-.08),
      new Vector3(center+2.1,b.height+.105,b.z2+.08)));
  }
  const a=ATELIER;
  occluders.push(new Box3(new Vector3(a.x2-.12,0,a.z1),new Vector3(a.x2+.12,a.height,a.z2)));
  for(const side of [-1,1]){
    const x=a.x+side*3.87;
    occluders.push(new Box3(new Vector3(x-2.13,a.height-.05,a.z1-.1),new Vector3(x+2.13,a.height+.12,a.z2+.1)));
  }
  for(const b of musicBakeOccluders())occluders.push(new Box3(new Vector3(...b.min),new Vector3(...b.max)));
  for(const b of terraceBakeOccluders())occluders.push(new Box3(new Vector3(...b.min),new Vector3(...b.max)));
  for(const b of chefOpaqueWalls())occluders.push(new Box3(new Vector3(b.x-b.w/2,b.bottom,b.z-b.d/2),new Vector3(b.x+b.w/2,b.top,b.z+b.d/2)));
  occluders.push(new Box3(new Vector3(CHEF.x1,CHEF.height-.21,CHEF.z1),new Vector3(CHEF.x2,CHEF.height+.09,CHEF.z2)));
  for(const b of artWalls())occluders.push(new Box3(new Vector3(b.x-b.w/2,b.bottom,b.z-b.d/2),new Vector3(b.x+b.w/2,b.top,b.z+b.d/2)));
  occluders.push(new Box3(new Vector3(ART.x1,ART.height-.16,ART.z1),new Vector3(ART.x2,ART.height+.06,ART.z2)));
  occluders.push(new Box3(new Vector3(WORKSHOP.x1,WORKSHOP.height-.19,WORKSHOP.z1),new Vector3(WORKSHOP.x2,WORKSHOP.height+.06,WORKSHOP.z2)));
  occluders.push(new Box3(new Vector3(WORKSHOP.x1,0,WORKSHOP.z2-.25),new Vector3(WORKSHOP.x2,WORKSHOP.height,WORKSHOP.z2)));
  const layers = new Map<LightLayer, Fixture[]>();
  for (const root of roots) root.traverse(object => {
    const fixture = object as Fixture;
    const layer = fixture.userData.bakeLayer;
    if (!layer) return;
    const list = layers.get(layer) ?? [];
    list.push(fixture);
    layers.set(layer, list);
  });
  return selected.map(layer => bakeLayer(layers.get(layer) ?? [], layer, occluders));
}

function compileProbes(roots: Group[], blocks: Block[]) {
  const volumes=compileVolumes(roots,blocks,LIGHT_LAYERS);
  const header = new TextEncoder().encode(JSON.stringify(volumes.map(v => v.layout)));
  const gallery = bakeGallery();
  const output = new Uint8Array(gallery.length + volumes.reduce((size, v) => size + v.data.length, header.length + 4));
  new DataView(output.buffer).setUint32(0, header.length, true);
  output.set(header, 4);
  let offset = header.length + 4;
  for (const { data } of volumes) {
    output.set(data, offset);
    offset += data.length;
  }
  output.set(gallery, offset);
  return output;
}

export function bakeMansion() {
  ColorManagement.enabled = false;
  const house = createHouse({ root: new Scene(), interact() {} });
  return compileProbes(house.groups, house.bakeOccluders);
}

/** Selectively compile power layers without recalculating the gallery or
 * unrelated fixtures. The CLI merges these with the exact existing archive. */
export function bakeMansionLayers(selected: readonly LightLayer[]) {
  if(!selected.length||new Set(selected).size!==selected.length||selected.some(layer=>!LIGHT_LAYERS.includes(layer)))throw Error("Invalid light layer selection");
  ColorManagement.enabled=false;
  const house=createHouse({root:new Scene(),interact(){}});
  return compileVolumes(house.groups,house.bakeOccluders,selected);
}
