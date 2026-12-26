import {setSuiteWindowExposure} from "./window-daylight-node";
import { createMotion,curtainDuration } from "../motion";
import {sharedMotion} from "../../party-state";
import { markEstateSunCasterMoved } from "./sun-shadows";
import * as THREE from "three";
import { Batch, boxG, type V3 } from "../auditorium/prop";
import type { Finish, Interact } from "./kit";
import { EYE, UPPER, within, type Point } from "./layout";

export type CurtainControl = { open: boolean; draw:ReturnType<typeof createMotion> };

export function curtainControl(key: string, open = true,duration=1.35,closing=duration): CurtainControl {
  const control = { open,draw:createMotion(Number(open),duration,closing) };
  sharedMotion("curtain:"+key,()=>control.open,value=>{control.open=value;},control.draw.phase,value=>{control.draw.sync(value);});
  return control;
}

type Track = {
  center: V3;
  width: number;
  height: number;
  alongX: boolean;
  label: string;
  available: (player: Point) => boolean;
  control: CurtainControl;
  onCoverage?: (clearFraction:number)=>void;
};

export function buildCurtain(root: THREE.Group, materials: Finish, interact: Interact, track: Track) {
  const { center: [x, floor, z], width, height, alongX, label, available, control } = track;
  const silver = materials.hardware;
  const fabric = materials.linen.clone();
  fabric.color.setHex(0xc1c9d5);
  fabric.roughness=.32;
  fabric.metalness=.31;
  fabric.sheen=.65;
  fabric.sheenColor.setHex(0xe4ecff);
  fabric.envMap=materials.polishedSteel.envMap;
  fabric.side = THREE.DoubleSide;
  const frame = new THREE.Group();
  frame.name = label;
  frame.position.set(x, floor, z);
  frame.rotation.y = alongX ? 0 : Math.PI / 2;
  root.add(frame);

  const rail = new Batch();
  rail.add(boxG(width + .12, .058, .10), silver, [0, height + .045, 0]);
  for (const side of [-1, 1]) {
    rail.add(boxG(.065, .08, .11), silver, [side * (width / 2 + .035), height + .045, 0]);
  }
  rail.flush(frame, "Curtain track");

  const bottom = .08;
  const span = width / 2 + .012;
  const folds = Math.max(7, Math.round(span * 2.45));
  const panels = [-1, 1].map(side => {
    const panel = new THREE.Group();
    panel.position.x = side * width / 2;
    frame.add(panel);
    const cloth=new THREE.PlaneGeometry(span,height-bottom,folds*14,8);
    const positions=cloth.getAttribute("position");
    const colors=new THREE.BufferAttribute(new Float32Array(positions.count*3),3);
    for(let i=0;i<positions.count;i++){
      const u=positions.getX(i)/span+.5, v=positions.getY(i)/(height-bottom)+.5;
      const wave=Math.sin(u*folds*Math.PI*2+.54*Math.sin(v*Math.PI)+.19*Math.sin(u*12+v*3));
      positions.setXYZ(i,-side*u*span,bottom+v*(height-bottom)+.012*wave*(1-v),wave*(.054+.022*(1-v)));
      const shade=.87+.13*wave;
      colors.setXYZ(i,shade,shade,shade);
    }
    cloth.setAttribute("color",colors);
    cloth.computeVertexNormals();
    fabric.vertexColors=true;
    const mesh=new THREE.Mesh(cloth,fabric);
    mesh.userData.estateSunCaster=true;
    panel.add(mesh);
    return panel;
  });
  const size: V3 = alongX ? [width, height - .22, .20] : [.20, height - .22, width];
  interact(size, { x, y: floor + height / 2, z }, label, Math.hypot(width * .5, 2.7), available, () => {
    control.open = !control.open;
  });

  const gathered = Math.min(.42, Math.max(.20, span * .13)) / span;
  const draw = control.draw;
  let scale = control.open ? gathered : 1;
  for (const panel of panels) panel.scale.x = scale;
  track.onCoverage?.(1-scale);
  return (dt: number) => {
    const next = THREE.MathUtils.lerp(1, gathered, draw(control.open ? 1 : 0, dt));
    if (scale === next) return;
    scale = next;
    track.onCoverage?.(1-scale);
    markEstateSunCasterMoved();
    for (const panel of panels) panel.scale.x = scale;
  };
}

export function suiteCurtains(root: THREE.Group, materials: Finish, interact: Interact, room: { id: string; x1: number; x2: number; z1: number; z2: number }) {
  const west = (room.x1 + room.x2) / 2 < 18;
  const rear = room.z1 < 0;
  const available = (p: Point) => Math.abs(p.y - UPPER - EYE) < .5 && within(room, p.x, p.z);
  const height = 4.08;
  const trackDuration=(width:number)=>{const span=width/2+.012;return curtainDuration(span-Math.min(.42,Math.max(.20,span*.13)));};
  const build = (track: Omit<Track, "height" | "available">) => buildCurtain(root, materials, interact, { ...track, height, available });
  const side = build({
    center: [west ? room.x1 + .20 : room.x2 - .20, UPPER, (room.z1 + room.z2) / 2],
    width: room.z2 - room.z1 - .74, alongX: false, label: "Side curtains", onCoverage:f=>setSuiteWindowExposure(room.id,"side",f),control: curtainControl(`${room.id}:side`,true,trackDuration(room.z2-room.z1-.74)),
  });
  const back = build({
    center: [(room.x1 + room.x2) / 2, UPPER, rear ? room.z1 + .20 : room.z2 - .20],
    width: room.x2 - room.x1 - .74, alongX: true, label: "Back curtains", onCoverage:f=>setSuiteWindowExposure(room.id,"back",f),control: curtainControl(`${room.id}:back`,true,trackDuration(room.x2-room.x1-.74)),
  });
  return (dt: number) => { side(dt); back(dt); };
}
