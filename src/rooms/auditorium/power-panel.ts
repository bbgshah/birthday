import { fillet, tubeGeo } from "./gallery-kit";
import { Vector3, MeshBasicMaterial, InstancedMesh, Object3D,Color, type Group } from "three";
import { breakerFeed, breakerTitles, housePower, type Breaker } from "../mansion/power";
import type { Interact } from "../mansion/kit";
import { board } from "./plant-route";
import { Batch, rboxG } from "./prop";
import { faceAtlas,facePlane,InstrumentHardware } from "./instrument-hardware";
import { rocker,pilotLens } from "./breaker-hardware";
import {isMobileScreen} from "../../video-render";
import {breakerBankLayout} from "./breaker-bank-layout.ts";
import { breakerCap } from "./instrument-model.ts";

export function buildPowerPanel(root: Group, interact: Interact, kit: { silver: import("three").Material }) {
  const {x,z} = board, y = 1.48;
  const enclosure = new Batch();
  const face = new MeshBasicMaterial({ color: 0x202935 });
  enclosure.add(rboxG(1.20, .88, .15, .05), kit.silver, [x, y, z + .028]);
  enclosure.add(rboxG(1.08, .764, .045, .035), face, [x, y, z - .066]);
  const lamp = new MeshBasicMaterial({ color: 0x8cf0b9 });
  enclosure.add(rboxG(.22, .08, .025, .02), lamp, [x, y - .18, z - .092]);
  enclosure.flush(root, "House power · electrical panel");

  // Use the shared electrical topology for both the switch bank and its visible wiring.
  const primaryFeeders = [
    ["auditorium", "HALL LIGHTS"], ["cinemaAV", "SCREEN + AUDIO"], ["powerRoom", "PANEL ROOM"],
    ["studio", "STUDIO SUPPLY"], ["studioCeiling", "STUDIO ROOM"], ["studioStrip", "RACK WASH"],
    ["foyerCove", "FOYER COVE"], ["conservatory", "CONSERVATORY"], ["wellness","WELLNESS"], ["observatory","OBSERVATORY"], ["atelier","ART ATELIER"], ["court","WEST COURT"], ["library","NORTH LIBRARY"],["koi","WEST KOI GARDEN"],
  ] as const;
  // The existing main-house branch bank already has its own switches.
  // New independent room extensions automatically connect here without
  // forgetting a breaker when the room registry grows.
  const separate=new Set<Breaker>(["master","foyer","westGames","kitchen","westLounge","bath","eastGames","eastLounge","gallery","L2","L3","L4","L5","grounds","L1","lift"]);
  const known=new Set<Breaker>(primaryFeeders.map(([id])=>id));
  const feeders:[Breaker,string][]=[...primaryFeeders.map(([id,label])=>[id,label] as [Breaker,string]),
    ...(Object.keys(breakerTitles) as Breaker[]).filter(id=>!separate.has(id)&&!known.has(id))
      .map(id=>[id,breakerTitles[id].split(" · ").at(-1)!.toUpperCase()] as [Breaker,string])];
  const layout=breakerBankLayout(feeders.length,isMobileScreen(navigator));
  const bankX = x - 1.6;
  const bank = new Batch();
  const cable = new Map<Breaker, MeshBasicMaterial>();
  const terminal = new MeshBasicMaterial({ color: 0x857351 });
  bank.add(rboxG(1.61,1.66,.125,.025),kit.silver,[bankX,y - .37,z + .028]);
  bank.add(rboxG(1.50,1.57,.04,.02),face,[bankX,y - .37,z-.048]);
  // One immutable label atlas replaces 15 separate canvas allocations and
  // individual material batches. Both views retain the same wire topology.
  const labels=document.createElement("canvas");
  labels.width=layout.atlasColumns*layout.cellWidth;labels.height=layout.atlasRows*layout.cellHeight;
  const ink=labels.getContext("2d")!;
  const labelMaterial=faceAtlas(labels);
  const count=feeders.length+1;
  const levers=new InstancedMesh(rocker().scale(.136/.235,.061/.085,.063/.116),new MeshBasicMaterial({vertexColors:true}),count);
  const pilots=new InstancedMesh(pilotLens().scale(.55,.55,.55),new MeshBasicMaterial({vertexColors:true}),count);
  root.add(levers,pilots);
  const hardware=new InstrumentHardware();
  const controls:{breaker:Breaker;x:number;y:number}[]=[];
  const pose=new Object3D(),tint=new Color();
  const wireZ = z - .088;
  const master = { x: bankX, y: y + .63, z: wireZ };
  const points = new Map<Breaker, { x:number; y:number; z:number }>([["master",master]]);
  for (const [i,[breaker]] of feeders.entries()) {
    const offset=layout.offset(i);
    points.set(breaker,{ x:bankX+offset.x,y:y+offset.y,z:wireZ });
  }
  function lug(x: number,y: number) {
    bank.add(rboxG(.046,.041,.035,.006),terminal,[x,y,wireZ]);
  }
  function wire(breaker: Breaker, path: [number,number][]) {
    let material = cable.get(breaker);
    if (!material) {
      material = new MeshBasicMaterial();
      cable.set(breaker, material);
    }
    const route = fillet(path.map(([x,y])=>new Vector3(x,y,wireZ)),.052,6);
    bank.add(tubeGeo(route,.0135,10),material,[0,0,0]);
  }
  function addRocker(breaker: Breaker,title: string) {
    const {x:bx,y:by}=points.get(breaker)!;
    const i=controls.length,{x:cx,y:cy}=layout.atlasCell(i);
    const sx=breaker==="master"?1:layout.scaleX,sy=breaker==="master"?1:layout.scaleY;
    controls.push({breaker,x:bx,y:by});
    ink.save();ink.translate(cx,cy);ink.scale(layout.cellWidth/256,layout.cellHeight/128);
    ink.fillStyle="#202832";ink.fillRect(0,0,256,128);
    ink.fillStyle="#c1a76e";ink.fillRect(9,9,238,3);
    ink.textAlign="center";ink.font="bold 23px system-ui";ink.fillStyle="#f0e2cb";
    ink.fillText(title,128,34,240);
    ink.font="bold 18px monospace";ink.fillStyle="#c5c9ca";
    ink.fillText("I",53,92);ink.fillText("O",203,92);ink.restore();
    bank.add(facePlane(i,.44*sx,.21*sy,layout.atlasColumns,layout.atlasRows,layout.cellWidth,layout.cellHeight),labelMaterial,[bx,by,z-.075],[0,Math.PI,0]);
    bank.add(rboxG(.192*sx,.094*sy,.022,.009),face,[bx,by-.032*sy,wireZ]);
    bank.add(rboxG(.164*sx,.073*sy,.016,.008),terminal,[bx,by-.032*sy,wireZ-.013]);
    hardware.collar(.018*Math.min(sx,sy),bx+.146*sx,by+.003*sy,z-.096,Math.PI);
    interact([.42*sx,.23*sy,.17], {x:bx,y:by,z:wireZ}, breakerTitles[breaker], 2.8,
      p => p.y < 3 && p.z < z, () => housePower.toggle(breaker));
  }
  function syncBank(){
    for(const [i,{breaker,x:bx,y:by}] of controls.entries()){
      const status=housePower.status(breaker),color=breakerCap(status);
      const sx=breaker==="master"?1:layout.scaleX,sy=breaker==="master"?1:layout.scaleY;
      pose.position.set(bx,by-.032*sy,wireZ-.012);pose.scale.set(sx,sy,1);
      pose.rotation.set(status==="Off"?.36:-.36,0,0);pose.updateMatrix();
      levers.setMatrixAt(i,pose.matrix);levers.setColorAt(i,tint.setHex(color));
      pose.position.set(bx+.146*sx,by+.003*sy,z-.111);
      pose.scale.setScalar(Math.min(sx,sy));pose.rotation.set(0,Math.PI,0);pose.updateMatrix();
      pilots.setMatrixAt(i,pose.matrix);pilots.setColorAt(i,tint.setHex(color));
      cable.get(breaker)?.color.setHex(status==="On"?0xede0a9:0x4e4b40);
    }
    for(const mesh of [levers,pilots]){
      mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
  }

  const mainBus = y+.355, studioBus = y+.034;
  bank.add(rboxG(.56,.24,.115,.026),kit.silver,[master.x,master.y,z-.014]);
  wire("master",[[master.x,master.y-.11],[master.x,mainBus]]);
  wire("master",[[bankX-.62,mainBus],[bankX+.68,mainBus]]);
  for (const [index,[breaker]] of feeders.entries()) {
    const {x:bx,y:by} = points.get(breaker)!;
    const upstream = breakerFeed(breaker);
    const bus = upstream === "studio" ? studioBus : mainBus;
    // Route the studio and foyer feeds down the edge of the switch bank.
    const margin=(Math.floor(index/layout.columns)-(layout.rows-1)/2)*.011;
    const edgeX=bx+(breaker==="studio"?.12:breaker==="foyerCove"?.10:margin)*layout.scaleX;
    const top=by+.116*layout.scaleY;
    const run: [number,number][] = [[edgeX,bus],[edgeX,top]];
    if (edgeX!==bx)run.push([bx,top]);
    wire(breaker,run);lug(bx,top);
  }
  const studio = points.get("studio")!;
  const studioReturn = studio.x-.17*layout.scaleX;
  wire("studio",[[studio.x,studio.y-.116*layout.scaleY],[studioReturn,studio.y-.116*layout.scaleY],[studioReturn,studioBus],[bankX-.50,studioBus]]);
  lug(studio.x,studio.y-.116*layout.scaleY);
  addRocker("master","MAIN SUPPLY");
  for (const [breaker,title] of feeders) addRocker(breaker,title);
  // The cabinet nameplate has its own allocated cell even as feeders grow.
  const plate=layout.atlasCell(layout.nameplate);
  ink.save();ink.translate(plate.x,plate.y);ink.scale(layout.cellWidth/256,layout.cellHeight/128);
  ink.fillStyle="#182027";ink.fillRect(0,0,256,128);
  ink.fillStyle="#ede1c5";ink.textAlign="center";ink.font="bold 25px sans-serif";ink.fillText("HOUSE DISTRIBUTION",128,40,236);
  ink.fillStyle="#a9c5cc";ink.font="bold 19px monospace";ink.fillText("3P+N / CIRCUIT STATUS",128,72,236);ink.restore();
  bank.add(facePlane(layout.nameplate,.94,.23,layout.atlasColumns,layout.atlasRows,layout.cellWidth,layout.cellHeight),labelMaterial,[x,y+.20,z-.095],[0,Math.PI,0]);
  labelMaterial.map!.needsUpdate=true;
  bank.flush(root,"Cinema distribution bus and breakers");
  hardware.flush(root);
  housePower.listen(syncBank);syncBank();

  const mainLamp=()=>lamp.color.setHex(housePower.on("master")?0x8cf0b9:0xf6b578);
  housePower.listen(mainLamp);
  mainLamp();
}
