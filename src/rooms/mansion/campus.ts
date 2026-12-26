import {CHEF_GROUNDS,CHEF_GATE,CHEF_PATH} from "./chef-layout.ts";
import {AnnexGroup} from "./annex-visibility.ts";
import * as THREE from "three";
import {Batch,boxG,cylG,rboxG,type V3} from "../auditorium/prop";
import {paint,powderCoatSurface} from "../auditorium/tex";
import {isMobileScreen} from "../../video-render";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import {bakeFixture,bakeLineEmitter} from "./light-fixtures";
import {housePower} from "./power";
import {circuitGlow,type Kit,type Interact} from "./kit";
import {createContactShadows} from "./contact-shadows";
import {lawnMacroTint} from "./ground-surface.ts";
import {
  CAMPUS_GROUNDS as B,CAMPUS_GATE,CAMPUS_PROMENADE as MAIN,CAMPUS_CROSS_PATHS,CAMPUS_SIDE_PATHS,
  CAMPUS_CANOPY_POSTS,CAMPUS_CANOPY_LIGHTS,campusDriveEdgeZ,campusLawnUV,campusPavingUV,
} from "./campus-layout.ts";
import {LIFT} from "./basement";
import {GROUNDS,EYE} from "./layout";

type CampusMaterials={grass:THREE.MeshStandardMaterial;paving:THREE.MeshStandardMaterial;gravel:THREE.MeshStandardMaterial};
const roofHalf=2.98,roofRise=.58,roofEave=3.25,ridge=roofEave+roofRise;
const roofRuns=[[46.40,58.55],[63.35,74.95]] as const;

// Foundation only: future pavilion plots stay empty, with their approach
// edge reserved. Existing estate grounds and texture extents are unchanged.
export function buildCampus(outer:Kit,outside:THREE.Group,interact:Interact,materials:CampusMaterials){
  const root=new AnnexGroup();root.name="South leisure campus";outside.add(root);
  const batch=new Batch(),block=outer.block,m=outer.materials,shadow=createContactShadows(batch);
  const box=(w:number,h:number,d:number,p:V3,material:THREE.Material,r=0)=>batch.add(r?rboxG(w,h,d,r):boxG(w,h,d),material,p);
  const mobile=isMobileScreen(navigator);
  const powder=powderCoatSurface(),frame=new THREE.MeshPhysicalMaterial({color:0x6a6255,map:powder.color,
    roughnessMap:powder.linear,bumpMap:mobile?null:powder.linear,bumpScale:.0009,
    metalness:.68,roughness:.52,clearcoat:.19,clearcoatRoughness:.40,envMap:m.hardware.envMap,
    envMapIntensity:.61,userData:{estateReflection:"finish"}});
  const trim=m.hardware,fastener=m.brassRecess,seal=m.rubber;
  const roofGlass=rainExposedGlass(m.visionGlass);

  // Original lawn ends exactly at z44 (two metre exterior margin).
  // The extension uses the *same* shared material and world-UV mapping.
  const left=B.x1-2,right=B.x2+2,back=GROUNDS.z2+2,front=B.z2+2;
  // Match original panel X samples at the seam, including lift-cutout
  // strip boundaries, so interpolated turf vertex tint also meets exactly.
  const samples:number[]=[];
  for(const [a,b] of [[left,LIFT.x1],[LIFT.x1,LIFT.x2],[LIFT.x2,right]]){
    const count=Math.ceil((b-a)/2.8);
    for(let i=samples.length?1:0;i<=count;i++)samples.push(a+(b-a)*i/count);
  }
  const columns=samples.length,rows=Math.ceil((front-back)/2.8);
  const pos:number[]=[],normals:number[]=[],uv:number[]=[],colors:number[]=[],indices:number[]=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<columns;i++){
    const x=samples[i],z=back+(front-back)*j/rows,t=lawnMacroTint(x,z);
    pos.push(x,-.045,z);normals.push(0,1,0);uv.push(...campusLawnUV(x,z,GROUNDS));colors.push(t,t,t);
    if(j<rows&&i<columns-1){const a=j*columns+i,b=a+columns;indices.push(a,b,a+1,a+1,b,b+1);}
  }
  const lawn=new THREE.BufferGeometry();
  lawn.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  lawn.setAttribute("normal",new THREE.Float32BufferAttribute(normals,3));
  lawn.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  lawn.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));lawn.setIndex(indices);
  const lawnMesh=new THREE.Mesh(lawn,materials.grass);lawnMesh.name="South campus continuous turf";root.add(lawnMesh);

  // Match the original 72-sided drive's outer edge exactly, not its
  // ideal circle. The new connector starts where the old paved face ends.
  function addPaving(g:THREE.BufferGeometry,mat:THREE.Material,offsetY=-.023){
    g.rotateX(-Math.PI/2);
    const uv=g.attributes.uv,p=g.attributes.position;
    for(let i=0;i<p.count;i++)uv.setXY(i,...campusPavingUV(p.getX(i),p.getZ(i)));
    batch.add(g,mat,[0,offsetY,0]);g.dispose();
  }
  function rect(x1:number,x2:number,z1:number,z2:number,mat=materials.paving,y=-.023){
    if(x2<=x1||z2<=z1)return;
    const q=new THREE.PlaneGeometry(x2-x1,z2-z1);
    q.translate((x1+x2)/2,-(z1+z2)/2,0);addPaving(q,mat,y);
  }
  const points:THREE.Vector2[]=[];
  // Include every actual polygon vertex along the narrow opening.
  const xs:number[]=[MAIN.x1,MAIN.x2];
  for(let i=36;i<=72;i++){
    const x=18+13.1*Math.cos(i*Math.PI*2/72);if(x>MAIN.x1&&x<MAIN.x2)xs.push(x);
  }
  xs.sort((a,b)=>a-b);
  for(const x of xs)points.push(new THREE.Vector2(x,-campusDriveEdgeZ(x)));
  points.push(new THREE.Vector2(MAIN.x2,-MAIN.z2),new THREE.Vector2(MAIN.x1,-MAIN.z2));
  addPaving(new THREE.ShapeGeometry(new THREE.Shape(points)),materials.paving);
  // Split cross-promenade rectangles at the central path to avoid
  // coplanar overlapping faces; all world UVs share the same origin.
  for(const cross of CAMPUS_CROSS_PATHS){
    rect(cross.x1,MAIN.x1,cross.z1,cross.z2);rect(MAIN.x2,cross.x2,cross.z1,cross.z2);
  }
  for(const side of CAMPUS_SIDE_PATHS)rect(side.x1,side.x2,side.z1,side.z2);
  // East spur, turf begins at existing campus lawn edge x59; exact old lawn UV phase.
  const eastLawn=new THREE.PlaneGeometry(CHEF_GROUNDS.x2+2-right,CHEF_GROUNDS.z2-CHEF_GROUNDS.z1+4,8,14);eastLawn.rotateX(-Math.PI/2);eastLawn.translate((right+CHEF_GROUNDS.x2+2)/2,-.045,(CHEF_GROUNDS.z1+CHEF_GROUNDS.z2)/2);
  const ep=eastLawn.attributes.position,eu=eastLawn.attributes.uv,ec:number[]=[];for(let i=0;i<ep.count;i++){const x=ep.getX(i),z=ep.getZ(i),t=lawnMacroTint(x,z);eu.setXY(i,...campusLawnUV(x,z,GROUNDS));ec.push(t,t,t);}eastLawn.setAttribute("color",new THREE.Float32BufferAttribute(ec,3));const em=new THREE.Mesh(eastLawn,materials.grass);em.name="Chef garden continuous turf";root.add(em);
  rect(CHEF_PATH.x1,CHEF_PATH.x2,CHEF_PATH.z1,CHEF_PATH.z2);
  // Fine exposed gravel shoulders and stone inlay at the covered route.
  // The cross plazas remain open and the original circular drive untouched.
  for(const side of [-1,1])for(const [start,end] of [[45.9,59],[62,75.1]]){
    const x=18+side*(MAIN.width/2+.026);
    rect(x-.028,x+.028,start,end,materials.gravel,-.038);
    box(.075,.009,end-start,[18+side*(MAIN.width/2-.045),-.015,(start+end)/2],m.stone,.004);
  }
  // Slender recessed grates beside the central spine; their top lies
  // below the footstep plane and they introduce no collision.
  for(const side of [-1,1])for(const z of [48,53,58.1,63.7,68.5,73.3]){
    const x=18+side*(MAIN.width/2-.14);
    box(.092,.008,.64,[x,-.012,z],m.iron,.003);
    for(let k=-7;k<=7;k++)box(.076,.004,.022,[x,-.005,z+k*.04],trim,.001);
  }

  // Structural gate piers match the old limestone/iron perimeter.
  // Existing fence side pieces are retained by buildGrounds.
  for(const side of [-1,1]){
    const x=CAMPUS_GATE.x+side*(CAMPUS_GATE.width/2+.30),z=CAMPUS_GATE.z;
    box(.56,.15,.57,[x,.075,z],m.limestone,.026);
    box(.44,2.0,.44,[x,1.07,z],m.limestone,.036);
    box(.59,.12,.60,[x,2.11,z],m.trim,.025);
    batch.add(cylG(.10,.15,.10,14),m.brass,[x,2.22,z]);
    batch.add(new THREE.SphereGeometry(.095,12,8),m.polishedSteel,[x,2.31,z]);
    block(x,z,.50,.52,0,2.40);shadow(x,-.021,z,.72,.72,0,"base");
  }
  // Gate name is a restrained physical sign above standing clearance.
  const signTexture=paint(512,100,(c,w,h)=>{
    c.fillStyle="#282c2d";c.fillRect(0,0,w,h);c.strokeStyle="#bca47a";c.lineWidth=3;c.strokeRect(6,6,w-12,h-12);
    c.fillStyle="#f4e9d4";c.textAlign="center";c.font="600 30px system-ui";c.fillText("SOUTH LEISURE CAMPUS",w/2,61,w-40);
  });
  const gateX=18,gateZ=42;
  box(5.46,.12,.16,[gateX,2.63,gateZ],frame,.016);
  for(const side of [-1,1])batch.rod([gateX+side*2.7,2.17,gateZ],[gateX+side*2.45,2.63,gateZ],.028,frame,8);
  for(const side of [-1,1])batch.rod([gateX+side*1.10,2.69,gateZ],[gateX+side*1.10,2.82,gateZ],.020,frame,8);
  box(2.86,.47,.095,[gateX,2.99,gateZ],frame,.032);
  batch.add(new THREE.PlaneGeometry(2.72,.405),new THREE.MeshBasicMaterial({map:signTexture}),[gateX,2.99,gateZ-.052],[0,Math.PI,0]);

  // A premium two-part glazed covered promenade. The central transverse
  // plaza stays open to sky, and poles stay outside the walking lane.
  for(const post of CAMPUS_CANOPY_POSTS){
    const {x,z}=post,s=x<18?-1:1;
    box(.42,.15,.42,[x,.075,z],m.limestone,.026);
    box(.28,.035,.28,[x,.162,z],trim,.009);
    box(.155,3.08,.155,[x,1.70,z],frame,.024);
    box(.24,.085,.24,[x,3.23,z],trim,.017);
    for(const dx of [-.091,.091])for(const dz of [-.091,.091])
      batch.add(cylG(.015,.015,.011,8),fastener,[x+dx,.187,z+dz]);
    // Knees leave at least 2.72 m headroom even near an outside pole.
    batch.rod([x,2.73,z],[x-s*.58,3.22,z],.033,frame,8);
    for(const dz of [-.42,.42])batch.rod([x,2.73,z],[x,3.23,z+dz],.026,frame,8);
    block(x,z,.42,.42,0,3.30);shadow(x,-.021,z,.62,.62,0,"base");
  }
  const slope=Math.hypot(roofHalf,roofRise),angle=Math.atan2(roofRise,roofHalf);
  for(const [start,end] of roofRuns){
    const length=end-start,mid=(start+end)/2,bays=Math.ceil(length/1.55),bay=length/bays;
    box(.135,.12,length+.14,[18,ridge+.015,mid],frame,.017);
    for(const side of [-1,1]){
      const x=18+side*roofHalf;
      box(.14,.14,length+.13,[x,roofEave,mid],frame,.018);
      box(.19,.10,length+.16,[x+side*.045,roofEave-.085,mid],trim,.021);
      // Roof compression bars are continuous along the run.
      for(const t of [.48,1.6,slope-.08]){
        box(.07,.075,length+.045,[18+side*Math.cos(angle)*t,ridge-Math.sin(angle)*t,mid],frame,.012);
      }
      for(let i=0;i<bays;i++){
        const z=start+(i+.5)*bay,centerX=18+side*roofHalf/2,centerY=(roofEave+ridge)/2;
        const pane=rainGlassPane(slope-.055,bay-.058,z+side*4.7);
        // Roof ridge parallel Z. Plane normal points up and out.
        pane.rotateX(-Math.PI/2);batch.add(pane,roofGlass,[centerX,centerY,z],[0,0,-side*angle]);pane.dispose();
      }
      for(let i=0;i<=bays;i++){
        const z=start+i*bay;
        batch.add(rboxG(slope+.09,.11,.085,.014),frame,[18+side*roofHalf/2,(roofEave+ridge)/2,z],[0,0,-side*angle]);
        for(const boltX of [18+side*.16,x-side*.12])batch.add(cylG(.022,.022,.009,8),fastener,[boltX,ridge-.03-Math.abs(boltX-18)*Math.tan(angle),z]);
      }
      const pipeX=18+side*roofHalf+side*.055;
      for(const z of [start+.64,end-.55]){
        batch.rod([pipeX,roofEave-.15,z],[pipeX,.34,z],.035,trim,8);
        for(const y of [.62,1.70,2.70])batch.add(new THREE.TorusGeometry(.047,.007,6,10),frame,[pipeX,y,z],[-Math.PI/2,0,0]);
      }
    }
  }

  // Downward, shielded finite-length apertures over the walking lane.
  // The cone limits lateral spill into the reserved future pavilion bays.
  const lens=circuitGlow(new THREE.MeshBasicMaterial({color:0xffdfb4}),"campus");
  for(const p of CAMPUS_CANOPY_LIGHTS){
    box(1.18,.078,.185,[p.x,3.02,p.z],frame,.012);
    box(1.04,.018,.102,[p.x,2.969,p.z],lens,.009);
    for(const side of [-1,1]){
      box(1.18,.064,.025,[p.x,2.985,p.z+side*.082],trim,.005);
      batch.rod([p.x+side*.43,3.06,p.z],[18+(p.x-18)+side*.43,ridge-.12,p.z],.009,trim,6);
    }
    const light=bakeLineEmitter(bakeFixture(new THREE.SpotLight(0xffe1b4,p.power,p.range,.72,.28,2),"fixed"),1.04,[1,0,0]);
    light.position.set(p.x,p.y,p.z);light.target.position.set(p.x,.10,p.z);light.userData.campus=true;root.add(light,light.target);
  }
  // Low-level inlaid guide lenses along the three cross paths. These are
  // non-emitting, dim markers controlled by the campus breaker, not extra
  // realtime point lights or probe spill into future room zones.
  const guide=circuitGlow(new THREE.MeshBasicMaterial({color:0x8e7351}),"campus");
  for(const path of CAMPUS_CROSS_PATHS)for(const x of [-16,-8,4,12,24,32,44,52])for(const z of [path.z1+.16,path.z2-.16]){
    batch.add(cylG(.037,.043,.007,10),trim,[x,-.011,z]);
    batch.add(cylG(.023,.023,.006,10),guide,[x,-.005,z]);
  }
  // A local native breaker at the gate, within existing pillar footprint.
  const panelX=18+2.70,panelZ=42.30,panelY=1.12;
  box(.21,.30,.08,[panelX,panelY,panelZ],frame,.022);
  box(.148,.205,.034,[panelX,panelY,panelZ+.050],seal,.012);
  box(.072,.074,.028,[panelX,panelY,panelZ+.075],lens,.008);
  interact([.25,.32,.19],{x:panelX,y:panelY,z:panelZ+.075},"South campus lights",2.7,
    p=>Math.abs(p.y-EYE)<.55&&p.z>=41.5,()=>housePower.toggle("campus"));

  // New outer fence, in the original stone-and-spear language. The
  // side extensions attach at z42 without duplicate plinth posts.
  const finial=new THREE.ConeGeometry(.048,.12,6);
  function fence(x:number,z:number,length:number,yaw:number,skipStart=false,gate=false){
    const f=batch.frame(x,0,z,yaw);
    const left=CHEF_GATE.z-CHEF_GATE.width/2-z,right=CHEF_GATE.z+CHEF_GATE.width/2-z;
    for(const [a,b] of gate?[[-length/2,left],[right,length/2]]:[[-length/2,length/2]]){f.add(rboxG(b-a,.44,.35,.07),m.limestone,[(a+b)/2,.22,0]);for(const y of [.60,1.44])f.rod([a,y,0],[b,y,0],.04,m.steel,8);}
    const count=Math.floor(length/.36);
    for(let i=skipStart?1:0;i<=count;i++){
      const x=(i/count-.5)*length;
      if(gate&&x>left-.03&&x<right+.03)continue;
      f.add(cylG(.016,.02,1.18,6),m.steel,[x,1.02,0]);f.add(finial,m.steel,[x,1.67,0]);
    }
    for(let x=-length/2+(skipStart?5.45:0);x<=length/2;x+=5.45){
      if(gate&&x>left-.26&&x<right+.26)continue;
      f.add(rboxG(.39,1.71,.39,.038),m.limestone,[x,.855,0]);
      f.add(rboxG(.49,.12,.49,.028),m.trim,[x,1.72,0]);
    }
  }
  fence(B.x,B.z2,B.x2-B.x1,0);
  for(const x of [B.x1,B.x2])fence(x,(B.z1+B.z2)/2,B.z2-B.z1,-Math.PI/2,true,x===B.x2);
  const g=CHEF_GROUNDS,v=CHEF_GATE;
  for(const z of [g.z1,g.z2])fence((g.x1+g.x2)/2,z,g.x2-g.x1,0,true);
  fence(g.x2,(g.z1+g.z2)/2,g.z2-g.z1,-Math.PI/2,true);
  for(const [a,b] of [[B.z1,v.z-v.width/2],[v.z+v.width/2,B.z2]])block(v.x,(a+b)/2,.35,b-a,0,1.8);
  for(const z of [g.z1,g.z2])block((g.x1+g.x2)/2,z,g.x2-g.x1,.35,0,1.8);block(g.x2,(g.z1+g.z2)/2,.35,g.z2-g.z1,0,1.8);
  for(const z of [v.z-v.width/2-.27,v.z+v.width/2+.27]){box(.45,2.28,.45,[v.x,1.14,z],m.limestone,.035);box(.55,.12,.55,[v.x,2.31,z],m.trim,.02);block(v.x,z,.45,.45,0,2.38);}
  box(.22,.12,3.88,[v.x,2.48,v.z],frame,.018);
  const chefSign=paint(512,96,(c,w,h)=>{c.fillStyle="#293832";c.fillRect(0,0,w,h);c.textAlign="center";c.fillStyle="#f4e7cf";c.font="600 32px system-ui";c.fillText("CHEF’S TABLE",w/2,59);});
  batch.add(new THREE.PlaneGeometry(2.3,.43),new THREE.MeshBasicMaterial({map:chefSign}),[v.x-.125,2.76,v.z],[0,-Math.PI/2,0]);
  finial.dispose();
  batch.flush(root,"South campus architecture",16);
  return root;
}
