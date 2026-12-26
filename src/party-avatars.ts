import { validPhoneFrame,SNAPSHOT_WIDTH,SNAPSHOT_HEIGHT } from "./phone-frame.ts";
import {latestPhoneMirror,loadMirrorImage} from "./phone-mirror.ts";
import * as THREE from "three";
import {avatarStepDt,avatarAngle,avatarCorrection,avatarTeleport,avatarDetail,createAvatarMotion} from "./avatar-motion.ts";
import {isMobileScreen} from "./video-render.ts";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type Pose = { id: string; n: string; x: number; y: number; z: number; ry: number; phone?:boolean; phoneEpoch?:number; seated?:boolean; seat?:string; activity?:string };
type Avatar = {
  model: THREE.Group;
  paint: ReturnType<typeof partFactory>;
  limbs: THREE.Group[];
  goal: THREE.Vector3;
  yaw: number;
  motion:ReturnType<typeof createAvatarMotion>;
  body:THREE.Group;head:THREE.Group;eyes:THREE.Group;wrist:THREE.Vector3;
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

function nameTag(name: string,size:number) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size/4;
  const ctx = canvas.getContext("2d")!;
  const k=size/512;ctx.font = "600 "+60*k+"px system-ui";
  const width = Math.min(size-12*k, ctx.measureText(name).width + 56*k);
  ctx.fillStyle = "rgba(0,0,0,.65)";
  ctx.fillRect((size - width) / 2, 16*k, width, 96*k);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(name, size/2, 66*k, 470*k);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas) }));
  tag.scale.set(.9, .225, 1);
  tag.position.y = 2.02;
  return tag;
}

export function createAvatar(pose: Pose,compact=typeof navigator!=="undefined"&&isMobileScreen(navigator)) {
  const detail=avatarDetail(compact);
  const model = new THREE.Group();
  model.name = "Party player";
  const paint=partFactory(),rigid=new THREE.Group();rigid.name="Avatar body";model.add(rigid);
  const shirt=shirts[[...pose.id].reduce((n,ch)=>n+ch.charCodeAt(0),0)%shirts.length],skin=0xe0ac7e,pants=0x283044;
  // A tapered garment profile gives the shirt a flat hem and shoulder
  // silhouette rather than intersecting two round capsules at the waist.
  const outline=[[0,-.27],[.185,-.27],[.187,-.245],[.195,-.09],[.211,.06],[.214,.17],[.183,.25],[.084,.33],[0,.33]]
    .map(([r,y])=>new THREE.Vector2(r,y));
  const torso=paint(rigid,new THREE.LatheGeometry(outline,detail.torso),shirt,0,1.13);
  torso.scale.z=.70;
  const pelvis=[[0,-.105],[.13,-.085],[.181,-.045],[.195,.025],[.188,.065],[0,.065]].map(([r,y])=>new THREE.Vector2(r,y));
  paint(rigid,new THREE.LatheGeometry(pelvis,detail.torso),pants,0,.795).scale.z=.72;
  paint(rigid,new THREE.CylinderGeometry(.061,.075,.12,12),skin,0,1.44,0,.64);
  const collar=paint(rigid,new THREE.TorusGeometry(.083,.012,6,16),0x2c3139,0,1.43);
  collar.rotation.x=Math.PI/2;
  paint(rigid,new THREE.BoxGeometry(.14,.013,.006),0xe2e4e7,.06,1.26,-.133);
  // Head rotates independently of torso; eye pair is one compact
  // dynamic group (white material + pupil material) with no face texture.
  const head=new THREE.Group();head.name="Avatar head pivot";head.position.y=1.46;rigid.add(head);
  const eyes=new THREE.Group();eyes.name="Avatar eye pair";eyes.position.set(0,.196,-.15);head.add(eyes);
  const face=paint(head,new THREE.SphereGeometry(.17,detail.head,detail.headRings),skin,0,.17,0,.64);
  face.scale.set(.92,1.05,.94);
  paint(head,new THREE.SphereGeometry(.178,detail.hair,detail.hairRings,0,Math.PI*2,0,Math.PI*.43),0x30231e,0,.19).scale.set(.94,1,.98);
  const fringe=paint(head,new THREE.SphereGeometry(.075,detail.small,detail.smallRings),0x30231e,-.065,.274,-.111);
  fringe.scale.set(1,.40,.55);fringe.rotation.z=-.20;
  for(const side of [-1,1]){
    paint(head,new THREE.SphereGeometry(.038,detail.small,detail.smallRings),skin,side*.153,.17,.01,.64).scale.set(.40,.83,.65);
    paint(head,new THREE.CapsuleGeometry(.020,.035,detail.limbRings,detail.limb),0x30231e,side*.146,.216,.015).scale.z=.65;
    paint(eyes,new THREE.SphereGeometry(.017,8,6),0xf5ede2,side*.058,0,.006,.56).scale.set(1,.62,.46);
    paint(eyes,new THREE.SphereGeometry(.010,8,6),0x25211d,side*.058,.001,-.005,.52);
    paint(head,new THREE.BoxGeometry(.039,.008,.009),0x463124,side*.057,.226,-.146);
  }
  paint(head,new THREE.SphereGeometry(.027,detail.small,detail.smallRings),skin,0,.159,-.149,.64).scale.set(.55,1,1.25);
  paint(head,new THREE.BoxGeometry(.047,.009,.007),0x9e6557,0,.106,-.143,.8);
  mergeRigidParts(eyes);mergeRigidParts(head);
  mergeRigidParts(rigid);
  const limbs=[[-.27,1.36,shirt],[.27,1.36,shirt],[-.11,.82,pants],[.11,.82,pants]].map(([x,y,color])=>{
    const pivot=new THREE.Group();pivot.position.set(x,y,0);
    if(y<1){
      paint(pivot,new THREE.CapsuleGeometry(.075,.31,detail.limbRings,detail.limb),color,0,-.2).scale.z=.91;
      const knee=new THREE.Group();knee.position.y=-.39;
      paint(knee,new THREE.CapsuleGeometry(.067,.31,detail.limbRings,detail.limb),color,0,-.19).scale.z=.88;
      pivot.add(knee); // keep knee at children[1] for seated pose animation
      const shoe=paint(knee,new THREE.CapsuleGeometry(.066,.095,detail.limbRings,detail.limb),0x20242a,0,-.367,-.056,.48);
      shoe.rotation.x=Math.PI/2;shoe.scale.set(1,.98,.65);
      paint(knee,new THREE.BoxGeometry(.134,.015,.198),0x777977,0,-.410,-.055);
    }else{
      paint(pivot,new THREE.CapsuleGeometry(.072,.19,detail.limbRings,detail.limb),color,0,-.13).scale.z=.93;
      const elbow=new THREE.Group();elbow.position.y=-.25;
      paint(elbow,new THREE.CapsuleGeometry(.061,.23,detail.limbRings,detail.limb),skin,0,-.14,0,.64);
      paint(elbow,new THREE.SphereGeometry(.066,detail.small,detail.smallRings),skin,0,-.29,-.012,.64).scale.set(.82,1.04,.69);
      mergeRigidParts(elbow);
      pivot.add(elbow); // left elbow remains the drinking-animation pivot
    }
    model.add(pivot);return pivot;
  });
  model.add(nameTag(pose.n,detail.tag));
  const avatar:Avatar={model,paint,limbs,body:rigid,head,eyes,wrist:new THREE.Vector3(),motion:createAvatarMotion(pose.id),goal:new THREE.Vector3(pose.x,pose.y-1.6,pose.z),yaw:pose.ry,seated:pose.seated===true,stride:0,lift:0};
  model.position.copy(avatar.goal);
  model.rotation.y=avatarAngle(avatar.yaw);
  moveAvatar(avatar,pose);
  return avatar;
}

export function moveAvatar(avatar: Avatar, pose: Pose) {
  const nx=pose.x,ny=pose.y-1.6,nz=pose.z;
  const correction=Math.hypot(nx-avatar.goal.x,ny-avatar.goal.y,nz-avatar.goal.z);
  if(avatarCorrection(correction)||avatar.seated!==(pose.seated===true))avatar.motion.reset();
  avatar.goal.set(nx,ny,nz);
  avatar.yaw = pose.ry;
  avatar.seated = pose.seated===true;
  avatar.activity = ["drink","reach","console","hub"].includes(pose.activity??"")?pose.activity:undefined;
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
  if (avatarTeleport(avatar.model.position.distanceTo(avatar.goal))) {
    avatar.model.position.copy(avatar.goal);avatar.model.rotation.y=avatar.yaw;avatar.motion.reset();
    avatar.body.position.set(0,0,0);avatar.body.rotation.set(0,0,0);avatar.head.rotation.set(0,0,0);
    avatar.stride=0;
  }
}

// Keep attachment anchors in avatar-local coordinates. A rotating
// shoulder/elbow carries the handset or cup; the mirror remains independent.
function wrist(avatar:Avatar,side:number){
  const shoulder=avatar.limbs[side],elbow=shoulder.children[1];
  return avatar.wrist.set(0,-.29,-.012).applyEuler(elbow.rotation).add(elbow.position)
    .applyEuler(shoulder.rotation).add(shoulder.position);
}
export function stepAvatar(avatar: Avatar, dt: number) {
  dt=avatarStepDt(dt);if(!dt)return;
  const { model, limbs, goal, yaw } = avatar;
  const x=model.position.x,z=model.position.z,blend=1-Math.exp(-16*dt),joint=1-Math.exp(-12*dt);
  model.position.lerp(goal,blend);
  const turn=avatarAngle(yaw-model.rotation.y);
  model.rotation.y+=turn*blend;
  // Prevent long-lived unbounded rotation from accumulating precision loss.
  model.rotation.y=avatarAngle(model.rotation.y);
  const moved=Math.hypot(model.position.x-x,model.position.z-z);
  const motion=avatar.motion.update(moved,dt,avatar.seated===true);avatar.stride=motion.phase;
  const swing=motion.swing,walk=motion.walk;
  avatar.lift=THREE.MathUtils.clamp(avatar.lift+(avatar.holding?1:-1)*dt/.72,0,1);
  const lift=THREE.MathUtils.smootherstep(avatar.lift,0,1);
  const drinking=avatar.activity==="drink",reaching=avatar.activity==="reach",consoleActive=avatar.activity==="console"||avatar.activity==="hub";
  // Restrained body sway and independently hinged head. Blink operates
  // on two shared rigid eye meshes, not a per-frame canvas upload.
  const bob=avatar.seated?motion.breath:motion.bob+motion.breath;
  avatar.body.position.y+=(bob-avatar.body.position.y)*joint;
  avatar.body.rotation.z+=((avatar.seated?0:motion.roll)-avatar.body.rotation.z)*joint;
  // Counter-translate the model-origin roll around the chest, keeping
  // shoulder seams aligned instead of swinging the entire torso from feet.
  avatar.body.position.x=Math.sin(avatar.body.rotation.z)*1.10;
  const gazePitch=lift>.01?-.23*lift:consoleActive?-.16:drinking?.04:reaching?-.07:Math.sin(motion.phase*2)*.015*walk;
  avatar.head.rotation.x+=(gazePitch-avatar.head.rotation.x)*joint;
  avatar.head.rotation.y+=(THREE.MathUtils.clamp(turn*.36,-.24,.24)-avatar.head.rotation.y)*joint;
  avatar.eyes.scale.y=motion.blink;
  for(let i=0;i<limbs.length;i++){
    const limb=limbs[i],jointChild=limb.children[1];
    let angle=avatar.seated?(i<2?.43:1.52):(i===0||i===3?1:-1)*swing;
    if(i>=2){
      // Alternating knee fold during swing, no knee flex while creeping
      // or stale. Preserve exact seated thigh and knee targets.
      const knee=avatar.seated?-1.52:-Math.max(0,Math.sin(motion.phase+(i===2?Math.PI:0)))*.48*walk;
      jointChild.rotation.x+=(knee-jointChild.rotation.x)*joint;
      limb.rotation.z+=(0-limb.rotation.z)*joint;
    }else{
      let elbow=.06*walk,roll=0,elbowRoll=0;
      if(consoleActive){angle=1.02;elbow=.55;roll=i===0?-.08:.08;}
      if(i===0&&reaching){angle=1.10;elbow=.50;roll=.06;}
      if(i===0&&drinking){angle=1.25;elbow=1.95;elbowRoll=.61;}
      if(i===1&&lift>0){angle=THREE.MathUtils.lerp(angle,1.46,lift);elbow=THREE.MathUtils.lerp(elbow,.40,lift);roll=THREE.MathUtils.lerp(roll,-.12,lift);}
      jointChild.rotation.x+=(elbow-jointChild.rotation.x)*joint;
      jointChild.rotation.z+=(elbowRoll-jointChild.rotation.z)*joint;
      limb.rotation.z+=(roll-limb.rotation.z)*joint;
      const side=i===0?-.27:.27,r=avatar.body.rotation.z;
      limb.position.x=side*Math.cos(r)-1.36*Math.sin(r)+avatar.body.position.x;
      limb.position.y=1.36*Math.cos(r)+side*Math.sin(r)+avatar.body.position.y;
    }
    limb.rotation.x+=(angle-limb.rotation.x)*joint;
  }
  if(avatar.phone){
    const {body}=avatar.phone;body.visible=lift>0;
    body.position.copy(wrist(avatar,1));body.position.x-=.035*lift;body.position.y+=.045*lift;body.position.z-=.036;
    body.rotation.set(-1.22+.94*lift,-.34*lift,.22*(1-lift));
  }
  if(avatar.cup){
    avatar.cup.visible=drinking;
    avatar.cup.position.copy(wrist(avatar,0));avatar.cup.position.x+=.027;avatar.cup.position.y+=.04;avatar.cup.position.z-=.025;
    avatar.cup.rotation.x=.55;
  }
}
// Called on the native stale-pose edge. Retain last known seated posture
// but settle gesture animation and remove any old private mirror.
export function settleAvatar(avatar:Avatar){
  avatar.activity=undefined;avatar.goal.copy(avatar.model.position);avatar.motion.reset();
  hideAvatarPhone(avatar);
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
