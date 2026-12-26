import * as THREE from "three";
import {cylG,rboxG} from "../auditorium/prop";
import {paint,rng} from "../auditorium/tex";
import {sharedSwitch} from "../../party-state";
import {EYE,within,type Point} from "./layout";
import {housePower} from "./power";
import {bakeFixture} from "./light-fixtures";
import {circuitGlow,type Kit,type Interact,type Seating} from "./kit";
import {createContactShadows} from "./contact-shadows";
import {waterSurface,waterJets} from "./water-surface";
import {wettableSurface} from "./wet-surfaces";
import {KOI as B,KOI_ENTRY as ENTRY,KOI_PATH as PATH,KOI_PONDS as PONDS,KOI_SEATS,KOI_LIGHTS,KOI_CONTROL} from "./koi-layout.ts";
import {buildKoiFish} from "./koi-fish";

export function buildKoiGarden(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
  const {batch,box,block,materials:m}=kit,shadow=createContactShadows(batch),w=B.x2-B.x1,d=B.z2-B.z1;
  const paving=wettableSurface(m.stone),border=wettableSurface(m.trim),r=rng(35721);
  const inside=(p:Point)=>Math.abs(p.y-EYE)<.6&&within(B,p.x,p.z);
  box(w+.08,.061,d+.08,[B.x,-.021,B.z],m.limestone);
  const nx=6,nz=7,sx=w/nx,sz=d/nz;
  for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++)
    box(sx-.018,.035,sz-.018,[B.x1+(ix+.5)*sx,.026,B.z1+(iz+.5)*sz],(ix+iz)%5===0?border:paving,.009);
  box(PATH.width,.052,PATH.depth,[PATH.x,-.012,PATH.z],paving,.025);
  for(const side of [-1,1])box(PATH.width,.036,.085,[PATH.x,.014,PATH.z+side*(PATH.depth/2-.09)],m.trim,.009);
  const label=paint(512,128,(c,w,h)=>{
    c.fillStyle="#1d2729";c.fillRect(0,0,w,h);c.strokeStyle="#b99967";c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);
    c.fillStyle="#ede2cb";c.textAlign="center";c.font="600 29px system-ui";c.fillText("WEST KOI GARDEN",w/2,58);c.font="18px system-ui";c.fillText("WATER • STILLNESS • LIFE",w/2,91);
  });
  for(const side of [-1,1]){
    const z=ENTRY.z+side*(ENTRY.width/2+.13);
    box(.28,2.25,.28,[ENTRY.x,1.13,z],m.limestone,.025);box(.39,.10,.39,[ENTRY.x,2.30,z],m.trim,.018);
    block(ENTRY.x,z,.28,.28,0,2.35);shadow(ENTRY.x,.045,z,.48,.48,0,"base");
  }
  box(.14,.40,ENTRY.width+.34,[ENTRY.x,2.38,ENTRY.z],m.iron,.021);
  batch.add(new THREE.PlaneGeometry(2.38,.32),new THREE.MeshBasicMaterial({map:label}),[ENTRY.x+.077,2.38,ENTRY.z],[0,Math.PI/2,0]);
  // Two raised ponds keep the central route fully flush and collision-safe.
  const basinFloor=new THREE.MeshStandardMaterial({color:0x426b66,roughness:.79,envMap:m.stone.envMap,envMapIntensity:.25,userData:{estateReflection:"floor"}});
  const pebbleMats=[0x526663,0x7c8c80,0x344b4a,0x9d9880].map(color=>new THREE.MeshStandardMaterial({color,roughness:.85}));
  const pebble=new THREE.IcosahedronGeometry(1,0),petal=new THREE.SphereGeometry(1,8,5);
  // Notched, gently curled discs with fine radial veins rather than flat cylinders.
  const pad=new THREE.BufferGeometry(),padPos=[0,0,0],padIndices:number[]=[];
  for(let i=0;i<=28;i++){
    const a=.25+i*(Math.PI*2-.50)/28,edge=1+.035*Math.sin(a*5);
    padPos.push(Math.cos(a)*edge,.022+.017*Math.sin(a*4),Math.sin(a)*edge);
    if(i)padIndices.push(0,i+1,i);
  }
  pad.setAttribute("position",new THREE.Float32BufferAttribute(padPos,3));pad.setIndex(padIndices);pad.computeVertexNormals();
  const surfaces:ReturnType<typeof waterSurface>[]=[],curves:THREE.QuadraticBezierCurve3[]=[];
  const underwaterGlow=circuitGlow(new THREE.MeshBasicMaterial({color:0xd2f6e5}),"koi");
  for(const [i,p] of PONDS.entries()){
    box(p.width,.10,p.depth,[p.x,.095,p.z],basinFloor,.025);
    for(const side of [-1,1]){
      box(p.width,.36,.17,[p.x,.27,p.z+side*(p.depth/2-.084)],m.limestone,.018);
      box(p.width+.14,.095,.24,[p.x,.48,p.z+side*(p.depth/2-.084)],m.stone,.025);
      box(.17,.36,p.depth-.28,[p.x+side*(p.width/2-.084),.27,p.z],m.limestone,.018);
      box(.24,.095,p.depth-.25,[p.x+side*(p.width/2-.084),.48,p.z],m.stone,.025);
    }
    block(p.x,p.z,p.width+.12,p.depth+.12,0,.54);
    shadow(p.x,.044,p.z,p.width+.34,p.depth+.34,0,"base");
    for(let j=0;j<74;j++){
      const x=p.x+(r()-.5)*(p.width-.63),z=p.z+(r()-.5)*(p.depth-.56),s=.028+.057*r();
      batch.add(pebble,pebbleMats[j%4],[x,.154+s*.16,z],[r(),r()*6.28,r()],[s,.37*s,.73*s]);
    }
    const surface=waterSurface("Koi pond "+(i+1),m.glass.envMap,0x7cbfb4,[3.2,2.1]);
    surface.material.transparent=true;surface.material.opacity=.38;surface.material.depthWrite=false;surface.material.forceSinglePass=true;
    surface.material.userData.weatherSurface="water";surface.material.userData.glazing="clear";surface.material.userData.glazingGrazing=.86;
    surface.material.normalScale.setScalar(.20);
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(p.width-.36,p.depth-.36),surface.material);
    mesh.name="Transparent koi pond "+(i+1);mesh.rotation.x=-Math.PI/2;mesh.position.set(p.x,p.water,p.z);root.add(mesh);surfaces.push(surface);
    // Two recessed warm-white underwater luminaires; the same garden
    // breaker controls their baked directional contribution and lens.
    for(const dx of [-1.6,1.6]){
      const x=p.x+dx,z=p.z+p.feedDirection*.85;
      batch.add(cylG(.10,.115,.034,18),m.hardware,[x,.165,z]);
      batch.add(cylG(.068,.068,.012,18),underwaterGlow,[x,.189,z]);
      const light=bakeFixture(new THREE.PointLight(0xffebcf,3.2,2.25),"fixed");
      light.userData.koi=true;light.position.set(x,.28,z);root.add(light);
    }
    const jetX=p.x+p.width/2-.49;
    for(const offset of [-.58,.58]){
      const z=p.z+offset;
      batch.add(cylG(.10,.12,.24,18),m.brass,[jetX,.54,z]);
      batch.rod([jetX,.66,z],[jetX-.14,.72,z],.035,m.brass,12);
      curves.push(new THREE.QuadraticBezierCurve3(new THREE.Vector3(jetX-.14,.72,z),new THREE.Vector3(jetX-.63,1.04,z),new THREE.Vector3(jetX-1.12,p.water,z)));
    }
    // Low planters, sparse evergreen foliage and lotus leaves add layers.
    const leaf=new THREE.MeshPhysicalMaterial({color:i?0x547c42:0x5e8f50,roughness:.74,side:THREE.DoubleSide,userData:{weatherSurface:"foliage"}});
    const vein=new THREE.MeshStandardMaterial({color:i?0x8da663:0x87a962,roughness:.85});
    const flower=new THREE.MeshStandardMaterial({color:i?0xe7a4c3:0xf3dfc9,roughness:.51});
    const flowerCore=new THREE.MeshStandardMaterial({color:0xe1be64,roughness:.7});
    for(let j=0;j<5;j++){
      const x=p.x-1.75+r()*.68,z=p.z+(r()-.5)*1.65,rad=.15+r()*.09;
      const yaw=r()*Math.PI*2,f=batch.frame(x,p.water+.017,z,yaw);
      f.add(pad,leaf,[0,0,0],[0,0,0],rad);
      for(let k=0;k<7;k++){
        const a=.45+k*(Math.PI*2-.9)/6;
        f.rod([0,.009,0],[Math.cos(a)*rad*.84,.016,Math.sin(a)*rad*.84],.0015,vein,4);
      }
      if(j%2===0){
        for(let layer=0;layer<2;layer++)for(let k=0;k<8;k++){
          const a=k*Math.PI*2/8+layer*.35,rr=layer?.034:.058;
          f.add(petal,flower,[Math.sin(a)*rr,.037+layer*.027,Math.cos(a)*rr],[layer?-.50:-.28,a,0],[.025,.015,.056-layer*.017]);
        }
        f.add(cylG(.024,.031,.025,12),flowerCore,[0,.074,0]);
      }
    }
  }
  pad.dispose();petal.dispose();pebble.dispose();
  // Architectural reed planters frame the western seats without taking
  // space from their stand-up exits or the middle walk.
  const reed=new THREE.MeshStandardMaterial({color:0x547344,roughness:.8,userData:{weatherSurface:"foliage"}});
  const reedTip=new THREE.MeshStandardMaterial({color:0xb6a07a,roughness:.82});
  for(const z of [-10.7,-4.7]){
    const x=B.x1+.34;
    box(.43,.48,.76,[x,.29,z],m.iron,.04);
    box(.38,.042,.69,[x,.54,z],m.walnut,.015);
    block(x,z,.43,.76,0,.57);shadow(x,.045,z,.62,.90,0,"base");
    for(let i=0;i<12;i++){
      const px=x+(r()-.5)*.26,pz=z+(r()-.5)*.56,h=.48+r()*.48,a=r()*Math.PI*2;
      const dx=Math.cos(a)*.20,dz=Math.sin(a)*.20;
      batch.rod([px,.56,pz],[px+dx*.4,.56+h*.65,pz+dz*.4],.009,reed,5);
      batch.rod([px+dx*.4,.56+h*.65,pz+dz*.4],[px+dx,.56+h,pz+dz],.005,reed,5);
      if(i%4===0)batch.add(cylG(.016,.021,.13,7),reedTip,[px+dx,.585+h,pz+dz],[.15,a,.15]);
    }
  }
  const pellets=new THREE.InstancedMesh(new THREE.SphereGeometry(.019,6,4),new THREE.MeshStandardMaterial({color:0xa88142,roughness:.8}),PONDS.length*12);
  pellets.name="Koi floating feed";let pelletIndex=0;
  const pelletPose=new THREE.Object3D();
  for(const p of PONDS)for(let i=0;i<12;i++){
    pelletPose.position.set(p.x+(r()-.5)*1.4,p.water+.004,p.z+p.feedDirection*(.46+r()*.28));
    pelletPose.scale.setScalar(.65+r()*.6);pelletPose.updateMatrix();pellets.setMatrixAt(pelletIndex++,pelletPose.matrix);
  }
  pellets.computeBoundingSphere();pellets.visible=false;root.add(pellets);
  const fish=buildKoiFish(root,PONDS),jets=waterJets(root,curves,m.glass.envMap,"Koi garden circulation jets","Koi circulation droplets");
  const diffuser=circuitGlow(new THREE.MeshBasicMaterial({color:0xffdfae}),"koi");
  for(const p of KOI_LIGHTS){
    box(.27,.18,.27,[p.x,.13,p.z],m.stone,.027);batch.add(cylG(.055,.078,1.95,12),m.iron,[p.x,1.125,p.z]);
    box(.29,.23,.29,[p.x,2.12,p.z],diffuser,.025);box(.37,.075,.37,[p.x,2.27,p.z],m.hardware,.023);
    block(p.x,p.z,.29,.29,0,2.31);shadow(p.x,.046,p.z,.51,.51,0,"base");
    const light=bakeFixture(new THREE.PointLight(0xffe0b4,8.1,4.25),"fixed");light.userData.koi=true;light.position.set(p.x,p.y,p.z);root.add(light);
  }
  const loungeYaw=-Math.PI/2;
  KOI_SEATS.forEach((p,i)=>{
    const f=batch.frame(p.x,.04,p.z,loungeYaw);
    f.add(rboxG(.91,.16,.78,.065),m.walnut,[0,.42,0]);f.add(rboxG(.83,.13,.70,.045),m.linen,[0,.52,0]);
    f.add(rboxG(.84,.52,.14,.055),m.walnut,[0,.73,.35],[.14,0,0]);
    for(const side of [-1,1]){
      f.add(rboxG(.078,.17,.69,.015),m.walnut,[side*.455,.65,0]);
      for(const z of [-.29,.29])f.add(cylG(.025,.033,.36,12),m.hardware,[side*.34,.18,z]);
    }
    block(p.x,p.z,.84,.97,0,1.05);shadow(p.x,.045,p.z,1.1,.96,loungeYaw,"soft");
    for(const x of [-.34,.34])for(const z of [-.29,.29])shadow.foot(p.x,.045,p.z,loungeYaw,x,z,.16);
    if(sit)interact([1,.73,1],{x:p.x,y:.58,z:p.z},"Sit by koi pond "+(i+1),2.6,inside,()=>sit({k:"bench",n:"Koi garden chair",x:p.x,y:1.20,z:p.z,yaw:loungeYaw,pitch:-.23,out:{x:p.x+1.15,z:p.z,yaw:loungeYaw}}));
  });
  let pump=true,feeding=false;
  sharedSwitch("tap:koi-pump",()=>pump,v=>{pump=v;});
  sharedSwitch("tap:koi-feeder",()=>feeding,v=>{feeding=v;});
  const ctl=KOI_CONTROL;
  box(.45,1.05,.48,[ctl.x,.55,ctl.z],m.walnut,.035);
  box(.49,.11,.53,[ctl.x,1.11,ctl.z],m.stone,.025);
  block(ctl.x,ctl.z,.5,.54,0,1.17);shadow(ctl.x,.045,ctl.z,.71,.74,0,"base");
  const status=[new THREE.MeshBasicMaterial({color:0x94ddab}),new THREE.MeshBasicMaterial({color:0x594f38}),diffuser];
  for(const [i,z] of [-.15,0,.15].entries()){
    box(.041,.095,.09,[ctl.x+.252,.95,ctl.z+z],m.hardware,.01);
    box(.024,.055,.064,[ctl.x+.279,.95,ctl.z+z],status[i],.008);
  }
  interact([.14,.15,.13],{x:ctl.x+.30,y:.95,z:ctl.z-.15},"Koi circulation pump",2.4,inside,()=>{pump=!pump;});
  interact([.14,.15,.13],{x:ctl.x+.30,y:.95,z:ctl.z},"Koi feeding mode",2.4,inside,()=>{feeding=!feeding;});
  interact([.14,.15,.13],{x:ctl.x+.30,y:.95,z:ctl.z+.15},"Koi garden lights",2.4,inside,()=>housePower.toggle("koi"));
  return (p:Point,dt:number)=>{
    const near=Math.hypot(p.x-B.x,p.z-B.z)<24&&p.y>-.5&&p.y<8,active=housePower.on("koi"),running=active&&pump,feed=active&&feeding;
    jets.setActive(near&&running);fish.step(dt,feed,near);pellets.visible=near&&feed;
    if(near){for(const surface of surfaces)surface.step(dt,running);jets.step(dt);}
    status[0].color.setHex(running?0x94ddab:0x594f38);status[1].color.setHex(feed?0x94ddab:0x594f38);
  };
}
