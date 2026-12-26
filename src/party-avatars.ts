import { validPhoneFrame,SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT } from "./phone-frame.ts";
import {latestPhoneMirror,loadMirrorImage} from "./phone-mirror.ts";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Pose = { id: string; n: string; x: number; y: number; z: number; ry: number; phone?:boolean; phoneEpoch?:number; seated?:boolean; seat?:string; activity?:string };
type Avatar = {
  model: THREE.Group;
  paint: ReturnType<typeof partFactory>;
  limbs: THREE.Group[];
  goal: THREE.Vector3;
  yaw: number;
  stride: number;
  seated?:boolean; activity?:string; cup?:THREE.Group;
  holding?:boolean; phoneEpoch?:number;
  lift:number;
  phone?:{ body:THREE.Group; display:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>; mirror:ReturnType<typeof latestPhoneMirror<HTMLImageElement>> };
};

const shirts = [0xe84a6a, 0x3d8bfd, 0x2fbf71, 0xf5a524, 0x9b5de5, 0x14b8c4];

// Per-avatar palette shares PBR material allocations across joints and
// clothing without tying one player's material lifetime to another's.
function partFactory() {
  const palette=new Map<string,THREE.MeshStandardMaterial>();
  return (parent:THREE.Object3D,geometry:THREE.BufferGeometry,color:number,x:number,y:number,z=0,roughness=.78)=>{
    const key=color+":"+roughness;
    let material=palette.get(key);
    if(!material){
      material=new THREE.MeshStandardMaterial({color,roughness,metalness:0,emissive:new THREE.Color(color),emissiveIntensity:.035});
      palette.set(key,material);
    }
    const mesh=new THREE.Mesh(geometry,material);
    mesh.position.set(x,y,z);mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
}

// Merge only rigid parts local to a single joint. The knees, elbows and
// shoulder pivots retain their existing child ordering and matrices.
function mergeRigidParts(group:THREE.Group) {
  const batches=new Map<THREE.Material,THREE.Mesh[]>();
  for(const object of group.children){
    if(!(object instanceof THREE.Mesh)||Array.isArray(object.material))continue;
    const list=batches.get(object.material)??[];list.push(object);batches.set(object.material,list);
  }
  for(const [material,meshes] of batches){
    if(meshes.length<2)continue;
    const parts=meshes.map(mesh=>{mesh.updateMatrix();return mesh.geometry.clone().applyMatrix4(mesh.matrix);});
    const geometry=mergeGeometries(parts,false);
    for(const part of parts)part.dispose();
    if(!geometry)continue;
    for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose();}
    const merged=new THREE.Mesh(geometry,material);merged.receiveShadow=true;group.add(merged);
  }
}

function nameTag(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "600 60px system-ui";
  const width = Math.min(500, ctx.measureText(name).width + 56);
  ctx.fillStyle = "rgba(0,0,0,.65)";
  ctx.fillRect((512 - width) / 2, 16, width, 96);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, 256, 66, 470);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas) }));
  tag.scale.set(.9, .225, 1);
  tag.position.y = 2.02;
  return tag;
}

export function createAvatar(pose: Pose) {
  const model = new THREE.Group();
  model.name = "Party player";
  const paint=partFactory(),rigid=new THREE.Group();rigid.name="Avatar body";model.add(rigid);
  const shirt=shirts[[...pose.id].reduce((n,ch)=>n+ch.charCodeAt(0),0)%shirts.length],skin=0xe0ac7e,pants=0x283044;
  // A tapered garment profile gives the shirt a flat hem and shoulder
  // silhouette rather than intersecting two round capsules at the waist.
  const outline=[[0,-.27],[.185,-.27],[.187,-.245],[.195,-.09],[.211,.06],[.214,.17],[.183,.25],[.084,.33],[0,.33]]
    .map(([r,y])=>new THREE.Vector2(r,y));
  const torso=paint(rigid,new THREE.LatheGeometry(outline,20),shirt,0,1.13);
  torso.scale.z=.70;
  const pelvis=[[0,-.105],[.13,-.085],[.181,-.045],[.195,.025],[.188,.065],[0,.065]].map(([r,y])=>new THREE.Vector2(r,y));
  paint(rigid,new THREE.LatheGeometry(pelvis,16),pants,0,.795).scale.z=.72;
  paint(rigid,new THREE.CylinderGeometry(.061,.075,.12,12),skin,0,1.44,0,.64);
  const collar=paint(rigid,new THREE.TorusGeometry(.083,.012,6,16),0x2c3139,0,1.43);
  collar.rotation.x=Math.PI/2;
  paint(rigid,new THREE.BoxGeometry(.14,.013,.006),0xe2e4e7,.06,1.26,-.133);
  const head=paint(rigid,new THREE.SphereGeometry(.17,20,14),skin,0,1.63,0,.64);
  head.scale.set(.92,1.05,.94);
  paint(rigid,new THREE.SphereGeometry(.178,18,10,0,Math.PI*2,0,Math.PI*.43),0x30231e,0,1.65).scale.set(.94,1,.98);
  const fringe=paint(rigid,new THREE.SphereGeometry(.075,12,8),0x30231e,-.065,1.734,-.111);
  fringe.scale.set(1,.40,.55);fringe.rotation.z=-.20;
  for(const side of [-1,1]){
    paint(rigid,new THREE.SphereGeometry(.038,10,7),skin,side*.153,1.63,.01,.64).scale.set(.40,.83,.65);
    paint(rigid,new THREE.CapsuleGeometry(.020,.035,3,7),0x30231e,side*.146,1.676,.015).scale.z=.65;
    paint(rigid,new THREE.SphereGeometry(.017,8,6),0xf5ede2,side*.058,1.656,-.144,.56).scale.set(1,.62,.46);
    paint(rigid,new THREE.SphereGeometry(.010,8,6),0x25211d,side*.058,1.657,-.155,.52);
    paint(rigid,new THREE.BoxGeometry(.039,.008,.009),0x463124,side*.057,1.686,-.146);
  }
  paint(rigid,new THREE.SphereGeometry(.027,10,8),skin,0,1.619,-.149,.64).scale.set(.55,1,1.25);
  paint(rigid,new THREE.BoxGeometry(.047,.009,.007),0x9e6557,0,1.566,-.143,.8);
  mergeRigidParts(rigid);
  const limbs=[[-.27,1.36,shirt],[.27,1.36,shirt],[-.11,.82,pants],[.11,.82,pants]].map(([x,y,color])=>{
    const pivot=new THREE.Group();pivot.position.set(x,y,0);
    if(y<1){
      paint(pivot,new THREE.CapsuleGeometry(.075,.31,4,10),color,0,-.2).scale.z=.91;
      const knee=new THREE.Group();knee.position.y=-.39;
      paint(knee,new THREE.CapsuleGeometry(.067,.31,4,10),color,0,-.19).scale.z=.88;
      pivot.add(knee); // keep knee at children[1] for seated pose animation
      const shoe=paint(knee,new THREE.CapsuleGeometry(.066,.095,4,10),0x20242a,0,-.367,-.056,.48);
      shoe.rotation.x=Math.PI/2;shoe.scale.set(1,.98,.65);
      paint(knee,new THREE.BoxGeometry(.134,.015,.198),0x777977,0,-.410,-.055);
    }else{
      paint(pivot,new THREE.CapsuleGeometry(.072,.19,4,10),color,0,-.13).scale.z=.93;
      const elbow=new THREE.Group();elbow.position.y=-.25;
      paint(elbow,new THREE.CapsuleGeometry(.061,.23,4,10),skin,0,-.14,0,.64);
      paint(elbow,new THREE.SphereGeometry(.066,10,8),skin,0,-.29,-.012,.64).scale.set(.82,1.04,.69);
      mergeRigidParts(elbow);
      pivot.add(elbow); // left elbow remains the drinking-animation pivot
    }
    model.add(pivot);return pivot;
  });
  model.add(nameTag(pose.n));
  const avatar:Avatar={model,paint,limbs,goal:new THREE.Vector3(),yaw:pose.ry,stride:0,lift:0};
  moveAvatar(avatar, pose);
  model.position.copy(avatar.goal);
  model.rotation.y = avatar.yaw;
  return avatar;
}

export function moveAvatar(avatar: Avatar, pose: Pose) {
  avatar.goal.set(pose.x, pose.y - 1.6, pose.z);
  avatar.yaw = pose.ry;
  avatar.seated = pose.seated===true;
  avatar.activity = pose.activity;
  if (pose.activity==="drink" && !avatar.cup) {
    avatar.cup=new THREE.Group();
    avatar.paint(avatar.cup,new THREE.CylinderGeometry(.054,.043,.11,12),0xfaf3dd,0,0,0,.38);
    avatar.paint(avatar.cup,new THREE.TorusGeometry(.034,.008,6,12),0xfaf3dd,-.056,0,0,.38);
    mergeRigidParts(avatar.cup);
    avatar.model.add(avatar.cup);
  }
  avatar.holding=pose.phone===true;
  avatar.phoneEpoch=pose.phoneEpoch;
  if (avatar.holding && !avatar.phone) {
    const original=(window as any).PHN?.root as THREE.Group|undefined;
    if (original) {
      // Clone transforms only. The handset geometry and materials belong to
      // the local rig. Only the independent display/canvas are ours.
      const body=original.clone();
      body.visible=true;
      body.scale.setScalar(1.2);
      const display=new THREE.Mesh(new THREE.PlaneGeometry(.0712,.1532),
        new THREE.MeshBasicMaterial({color:0x080808,toneMapped:false}));
      display.position.z=.00429;
      body.add(display);
      avatar.model.add(body);
      let canvas:HTMLCanvasElement|undefined;
      const mirror=latestPhoneMirror(loadMirrorImage,image=>{
        if(image.width!==SNAPSHOT_WIDTH||image.height!==SNAPSHOT_HEIGHT)return;
        const mat=display.material;
        if(!canvas){
          canvas=document.createElement("canvas");
          canvas.width=SNAPSHOT_WIDTH;canvas.height=SNAPSHOT_HEIGHT;
          mat.map=new THREE.CanvasTexture(canvas);
          mat.map.colorSpace=THREE.SRGBColorSpace;
          mat.map.generateMipmaps=false;mat.map.minFilter=THREE.LinearFilter;
          mat.needsUpdate=true;
        }
        const ctx=canvas.getContext("2d");
        if(!ctx||!mat.map)return;
        ctx.drawImage(image,0,0);
        mat.color.setHex(0xffffff);mat.map.needsUpdate=true;
      },image=>image.removeAttribute("src"),()=>{
        display.material.color.setHex(0x080808);
        canvas?.getContext("2d")?.clearRect(0,0,SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT);
        if(display.material.map)display.material.map.needsUpdate=true;
      });
      avatar.phone={body,display,mirror};
    }
  }
  avatar.phone?.mirror.setSession(avatar.holding,avatar.phoneEpoch);
  if (avatar.model.position.distanceToSquared(avatar.goal) > 36) avatar.model.position.copy(avatar.goal);
}

// Animate between network updates and settle the limbs when the player stops.
export function stepAvatar(avatar: Avatar, dt: number) {
  const { model, limbs, goal, yaw } = avatar;
  const x = model.position.x, z = model.position.z;
  const blend = 1 - Math.exp(-18 * dt);
  model.position.lerp(goal, blend);
  const turn = yaw - model.rotation.y;
  model.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend;
  const moved = Math.hypot(model.position.x - x, model.position.z - z);
  avatar.stride += moved * 7;
  const swing = Math.sin(avatar.stride) * Math.min(.64, moved / Math.max(dt, .001) * .34);
  avatar.lift=THREE.MathUtils.clamp(avatar.lift+(avatar.holding?1:-1)*dt/.72,0,1);
  const lift=THREE.MathUtils.smootherstep(avatar.lift,0,1);
  if (avatar.phone) {
    const {body}=avatar.phone;
    body.visible=lift>0;
    body.rotation.set(-1.22+.94*lift,-.34*lift,.22*(1-lift));
    body.position.set(.27-.055*lift,1.36-.55*Math.cos(1.75*lift)+.07*lift,-.55*Math.sin(1.75*lift)-.045);
  }
  if (avatar.cup) {
    avatar.cup.visible=avatar.activity==="drink";
    avatar.cup.position.set(-.08,1.53,-.23);
    avatar.cup.rotation.x=.55;
  }
  limbs.forEach((limb, i) => {
    let angle = avatar.seated ? (i<2 ? .43 : 1.52) : (i === 0 || i === 3 ? 1 : -1) * swing;
    if (i>=2) limb.children[1].rotation.x += ((avatar.seated ? -1.52 : 0)-limb.children[1].rotation.x)*blend;
    if(i===0){
      const drinking=avatar.activity==="drink";
      if(drinking)angle=1.25;
      const elbow=limb.children[1];
      elbow.rotation.x+=((drinking?1.95:0)-elbow.rotation.x)*blend;
      elbow.rotation.z+=((drinking ? .61 : 0)-elbow.rotation.z)*blend;
    }
    if (i===0 && avatar.activity==="reach") angle=1.35;
    if (i<2 && (avatar.activity==="console" || avatar.activity==="hub")) angle=1.12;
    limb.rotation.x += (angle - limb.rotation.x) * blend;
    if (i===1) limb.rotation.x=THREE.MathUtils.lerp(limb.rotation.x,1.75*lift,lift);
  });
}

export function viewPhone(avatar:Avatar,frame:string,epoch?:number) {
  if (!avatar.phone || !avatar.holding || epoch!==avatar.phoneEpoch || !validPhoneFrame(frame)) return;
  avatar.phone.mirror.push(frame);
}

export function hideAvatarPhone(avatar:Avatar){
  avatar.holding=false;
  avatar.phone?.mirror.setSession(false,avatar.phoneEpoch);
}

export function disposeAvatar(avatar: Avatar) {
  if (avatar.phone) {
    const {body,display,mirror}=avatar.phone;
    mirror.setSession(false);
    body.removeFromParent();
    display.geometry.dispose();
    display.material.map?.dispose();
    display.material.dispose();
    avatar.phone=undefined;
  }
  avatar.model.removeFromParent();
  const materials=new Set<THREE.Material>(),geometries=new Set<THREE.BufferGeometry>();
  avatar.model.traverse(node => {
    if(node instanceof THREE.Mesh){
      geometries.add(node.geometry);
      for(const material of Array.isArray(node.material)?node.material:[node.material])materials.add(material);
    }else if(node instanceof THREE.Sprite){node.material.map?.dispose();materials.add(node.material);}
  });
  for(const geometry of geometries)geometry.dispose();
  for(const material of materials)material.dispose();
}
