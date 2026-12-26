import * as THREE from "three";
import {bindFinish} from "../../appearance.ts";
import {Batch,boxG,cylG,rboxG,type V3} from "../auditorium/prop";
import {paint,powderCoatSurface} from "../auditorium/tex";
import {isMobileScreen} from "../../video-render";
import {sharedSwitch} from "../../party-state";
import {createMotion} from "../motion";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import {gasketFrame} from "./architectural-detail.ts";
import {markEstateSunCasterMoved} from "./sun-shadows";
import {hingedDoor} from "./architecture";
import {wettableSurface} from "./wet-surfaces";
import {bakeFixture,bakeLineEmitter} from "./light-fixtures";
import {createContactShadows} from "./contact-shadows";
import {circuitGlow,type Kit,type Interact,type Seating} from "./kit";
import {housePower} from "./power";
import {within,type Point} from "./layout";
import {buildGreenhousePlants,greenhouseSurfaces} from "./greenhouse-plants";
import {irrigationDroplet,ventilationAngle} from "./greenhouse-model.ts";
import {
 GREENHOUSE as B,GREENHOUSE_ENTRY as E,GREENHOUSE_PATH as PATH,GREENHOUSE_BEDS,GREENHOUSE_BENCH,GREENHOUSE_SEATS,
 GREENHOUSE_LIGHTS,GREENHOUSE_PANEL,GREENHOUSE_TANK,greenhouseWalls,greenhousePlantBudget,greenhousePathX,
} from "./greenhouse-layout.ts";

// Native extension only. Static greenhouse architecture has its own
// material batches and the usual mansion collision registry.
export function buildGreenhouse(outside:THREE.Group,outer:Kit,interact:Interact,sit?:(spot:Seating)=>void){
  const root=new THREE.Group();root.name="North botanical greenhouse";outside.add(root);
  const batch=new Batch(),block=outer.block,m=outer.materials;
  const box=(w:number,h:number,d:number,p:V3,mat:THREE.Material,r=0)=>batch.add(r?rboxG(w,h,d,r):boxG(w,h,d),mat,p);
  const kit:Kit={...outer,batch,box,block};
  const shadow=createContactShadows(batch),width=B.x2-B.x1,depth=B.z2-B.z1;
  const mobile=isMobileScreen(navigator),budget=greenhousePlantBudget(mobile),coating=powderCoatSurface();
  const frame=new THREE.MeshPhysicalMaterial({color:0x3a5147,map:coating.color,roughnessMap:coating.linear,
    bumpMap:mobile?null:coating.linear,bumpScale:.0009,roughness:.56,metalness:.74,
    clearcoat:.16,clearcoatRoughness:.36,envMap:m.hardware.envMap,envMapIntensity:.68,userData:{estateReflection:"finish"}});
  bindFinish(frame,"frame");
  const trim=m.hardware,seal=m.rubber,glass=rainExposedGlass(m.visionGlass);
  const inside=(p:Point)=>p.y>.45&&p.y<2.35&&within(B,p.x,p.z,.04);

  // Raised stone plinth and metric ceramic pavers. No step is introduced
  // into the native walking surface or the existing observatory route.
  const maps=greenhouseSurfaces().paver;
  const floorMaterial=new THREE.MeshStandardMaterial({color:0xffffff,map:maps.color,bumpMap:maps.linear,bumpScale:.004,
    roughnessMap:maps.linear,roughness:.83,envMap:m.stone.envMap,envMapIntensity:.18,userData:{estateReflection:"floor"}});
  box(width+.24,.07,depth+.24,[B.x,-.024,B.z],m.limestone,.028);
  const floor=new THREE.PlaneGeometry(width,depth),uv=floor.getAttribute("uv");
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width/.60,uv.getY(i)*depth/.60);
  batch.add(floor,floorMaterial,[B.x,.018,B.z],[-Math.PI/2,0,0]);floor.dispose();
  // The approach bends between the two existing bollards. No old lamp,
  // landscaping or path moves. The deck is a flush trapezoid.
  const start=greenhousePathX(PATH.z1),end=greenhousePathX(PATH.z2),h=PATH.walkWidth/2;
  const walk=new THREE.Shape([new THREE.Vector2(start-h,-PATH.z1),new THREE.Vector2(start+h,-PATH.z1),
    new THREE.Vector2(end+h,-PATH.z2),new THREE.Vector2(end-h,-PATH.z2)]);
  const approach=new THREE.ExtrudeGeometry(walk,{depth:.041,bevelEnabled:false});approach.rotateX(-Math.PI/2);
  batch.add(approach,wettableSurface(m.stone),[0,-.028,0]);approach.dispose();
  for(const side of [-1,1])batch.rod([start+side*(h-.027),.018,PATH.z1],[end+side*(h-.027),.018,PATH.z2],.011,m.limestone,6);
  // Linear stainless drains border the planting rows, not the aisle.
  for(const side of [-1,1]){
    const x=B.x+side*1.62;
    box(.07,.004,depth-.55,[x,.020,B.z],m.iron,.002);
    for(let i=0;i<31;i++)box(.058,.003,.023,[x,.023,B.z+(i-15)*.24],m.hardware,.001);
  }

  // Glazing banks have continuous rubber gaskets with thin compression rails
  // and a stone kick wall. Light passes through real pane geometry.
  for(const w of greenhouseWalls()){
    const along=w.axis==="x",span=w.to-w.from,mid=(w.from+w.to)/2;
    const f=batch.frame(along?0:w.at,0,along?w.at:0,along?0:-Math.PI/2);
    f.add(boxG(span,.205,.19),m.limestone,[mid,.103,0]);
    const count=Math.ceil(span/1.62),panel=span/count;
    const h=B.height-.25;
    for(let i=0;i<count;i++){
      const x=w.from+(i+.5)*panel;
      const g=rainGlassPane(panel-.038,h-.04,w.at+x*1.77);
      f.add(g,glass,[x,.22+h/2,0]);g.dispose();
      const gasket=gasketFrame(panel-.008,h,.028,.018);
      f.add(gasket,seal,[x,.22+h/2,0]);gasket.dispose();
      // Real shallow aluminum pressure plate covers only the gasket edge.
      f.add(rboxG(.061,B.height-.14,.091,.012),frame,[w.from+i*panel+.029,(B.height+.14)/2,0]);
    }
    f.add(rboxG(.061,B.height-.14,.091,.012),frame,[w.to-.029,(B.height+.14)/2,0]);
    for(const y of [.235,1.18,B.height-.035])f.add(rboxG(span,.050,.093,.008),trim,[mid,y,0]);
    // Diagonal brace at the bay end and fasteners seated in the mullion.
    const end=w.from+.07;
    f.rod([end,.29,.011],[Math.min(w.to-.07,end+1.12),1.18,.011],.015,frame,6);
    for(const y of [.29,1.18,B.height-.10])for(const edge of [w.from+.032,w.to-.032]){
      f.add(cylG(.013,.013,.008,8),m.brassRecess,[edge,y,.051],[Math.PI/2,0,0]);
    }
    block(along?mid:w.at,along?w.at:mid,along?span:.20,along?.20:span,0,B.height);
  }
  // Entrance uses the established native synchronized hinge and clearance.
  box(E.width,B.height-2.78,.032,[E.x,(B.height+2.78)/2,E.z],glass);
  for(const side of [-1,1])box(.105,B.height,.12,[E.x+side*(E.width/2+.014),B.height/2,E.z],frame,.015);
  box(E.width+.13,.085,.14,[E.x,2.78,E.z],trim,.011);
  const door=hingedDoor(root,kit,interact,"x",E.z,E.x,E.width,0,"Botanical greenhouse entrance",1,false,true);
  const sign=paint(512,96,(c,w,h)=>{
    c.fillStyle="#233e32";c.fillRect(0,0,w,h);c.strokeStyle="#b9a276";c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
    c.font="600 26px system-ui";c.fillStyle="#f2efdb";c.textAlign="center";c.fillText("NORTH BOTANICAL GREENHOUSE",w/2,58,w-28);
  });
  box(2.34,.28,.092,[E.x,3.01,E.z+.055],frame,.016);
  batch.add(new THREE.PlaneGeometry(2.23,.235),new THREE.MeshBasicMaterial({map:sign}),[E.x,3.01,E.z+.106]);

  // Gabled canopy aligned along X, with glazing pressure caps, purlins,
  // ridge gutter and two actual top-hinged motorized roof vents.
  const half=depth/2,rise=B.ridge-B.height,slope=Math.hypot(half,rise),angle=Math.atan2(rise,half);
  const bays=6,ventLength=1.36,vents:THREE.Group[]=[];
  const roofGlass=rainExposedGlass(m.glass);
  function roofPane(f:Batch,x:number,side:number,length:number,from:number,span:number){
    const center=from+length/2,y=B.ridge-Math.sin(angle)*center,z=B.z+side*Math.cos(angle)*center;
    const g=rainGlassPane(span-.058,length-.036,x+side*11.3+from*3.17);
    f.add(g,roofGlass,[x,y,z],[-Math.PI/2+side*angle,0,0]);g.dispose();
  }
  for(const side of [-1,1]){
    for(let i=0;i<bays;i++){
      const x=B.x1+(i+.5)*width/bays,span=width/bays;
      if(side===1&&(i===1||i===4)){
        roofPane(batch,x,side,slope-ventLength,ventLength,span);
        const vent=new THREE.Group();vent.name="Hinged green roof vent "+i;vent.position.set(x,B.ridge-.022,B.z+.015);
        vent.rotation.x=angle;root.add(vent);vents.push(vent);
        const v=new Batch(),pane=rainGlassPane(span-.09,ventLength-.07,x+19);
        v.add(pane,roofGlass,[0,0,ventLength/2],[-Math.PI/2,0,0]);pane.dispose();
        for(const x of [-span/2+.035,span/2-.035])v.add(rboxG(.052,.073,ventLength,.012),frame,[x,0,ventLength/2]);
        for(const z of [.022,ventLength-.022])v.add(rboxG(span-.05,.073,.064,.012),frame,[0,0,z]);
        for(const x of [-span*.34,span*.34]){
          v.add(cylG(.023,.023,.11,10),trim,[x,.025,.031],[0,0,Math.PI/2]);
          // Visible motor cylinder rides the frame; no moving collisions.
          v.rod([x,-.04,.45],[x,-.04,.88],.012,m.polishedSteel,8);
        }
        v.flush(vent,"Greenhouse roof vent");
      }else roofPane(batch,x,side,slope,0,span);
    }
    for(let i=0;i<=bays;i++){
      const x=B.x1+i*width/bays;
      batch.add(rboxG(.095,.115,slope+.14,.018),frame,[x,(B.height+B.ridge)/2,B.z+side*half/2],[side*angle,0,0]);
    }
    for(const t of [1.36,2.72,slope-.09]){
      const y=B.ridge-Math.sin(angle)*t,z=B.z+side*Math.cos(angle)*t;
      box(width+.11,.071,.075,[B.x,y,z],frame,.014);
    }
    // An eave gutter with lower return and slim drain pipe.
    const z=B.z+side*half;
    box(width+.20,.125,.19,[B.x,B.height-.035,z+side*.045],frame,.025);
    box(width+.20,.042,.15,[B.x,B.height-.095,z+side*.065],seal,.008);
    for(const x of [B.x1+.06,B.x2-.06]){
      batch.rod([x,B.height-.14,z+side*.075],[x,.24,z+side*.075],.036,trim,10);
      for(const y of [.48,1.65,2.72])batch.add(new THREE.TorusGeometry(.045,.008,6,12),frame,[x,y,z+side*.075],[-Math.PI/2,0,0]);
    }
  }
  box(width+.17,.145,.158,[B.x,B.ridge+.012,B.z],frame,.023);
  // Transparent end gables, with ridge-to-eave bracing and tie rods.
  for(const x of [B.x1,B.x2])for(const side of [-1,1]){
    const z=B.z+side*half,g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute([x,B.height,B.z,x,B.ridge,B.z,x,B.height,z],3));
    g.setAttribute("uv",new THREE.Float32BufferAttribute([.5,0,.5,1,side>0?1:0,0],2));g.computeVertexNormals();
    batch.add(g,roofGlass,[0,0,0]);g.dispose();
    batch.rod([x,B.ridge,B.z],[x,B.height,z],.040,trim,10);
    batch.rod([x,B.height,z],[x,B.height,B.z],.023,frame,8);
    batch.rod([x,B.height,B.z],[x,B.ridge,B.z],.025,frame,8);
  }

  // Grow lights have visible heat sinks and diffusers that exactly match
  // finite-length baked radiance. Runtime never gets new live lamps.
  const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe2b1}),"greenhouse");
  for(const p of GREENHOUSE_LIGHTS){
    box(.17,.079,1.92,[p.x,2.94,p.z],frame,.015);
    box(.118,.020,1.84,[p.x,2.887,p.z],glow,.009);
    for(const side of [-1,1]){
      box(.027,.11,1.93,[p.x+side*.085,2.95,p.z],trim,.005);
      batch.rod([p.x,2.98,p.z+side*.73],[p.x,B.ridge-rise*Math.abs(p.z+side*.73-B.z)/half-.055,p.z+side*.73],.008,m.hardware,6);
    }
    const light=bakeLineEmitter(bakeFixture(new THREE.PointLight(0xffe4bd,p.power,p.range),"fixed"),1.84,[0,0,1]);
    light.position.set(p.x,p.y,p.z);light.userData.greenhouse=true;root.add(light);
  }

  // Reservoir, visible copper manifold and drip emitters above every raised
  // planter. The valve's shared state is separate from room supply.
  const tank=GREENHOUSE_TANK;
  batch.add(cylG(tank.radius,tank.radius,.88,28),frame,[tank.x,.47,tank.z]);
  batch.add(cylG(tank.radius+.025,tank.radius+.025,.054,28),trim,[tank.x,.925,tank.z]);
  batch.add(cylG(.084,.09,.07,16),m.brassRecess,[tank.x,.985,tank.z]);
  for(const y of [.16,.76])batch.add(new THREE.TorusGeometry(tank.radius+.007,.018,8,28),trim,[tank.x,y,tank.z],[-Math.PI/2,0,0]);
  block(tank.x,tank.z,tank.radius*2,tank.radius*2,0,.97);
  const line=new THREE.MeshPhysicalMaterial({color:0x99734c,metalness:.87,roughness:.48,envMap:m.hardware.envMap,envMapIntensity:.6,userData:{estateReflection:"finish"}});
  const lineHeight=2.62;
  batch.rod([tank.x,.98,tank.z],[tank.x,lineHeight,tank.z],.019,line,10);
  batch.rod([tank.x,lineHeight,tank.z],[B.x+2.75,lineHeight,tank.z],.019,line,10);
  for(const side of [-1,1]){
    const x=B.x+side*2.75;
    batch.rod([x,lineHeight,B.z1+.45],[x,lineHeight,B.z2-.52],.018,line,10);
    for(const z of [B.z1+.66,GREENHOUSE_BEDS[0].z,GREENHOUSE_BEDS[2].z,B.z2-.72])batch.add(cylG(.027,.027,.048,10),m.brassRecess,[x,lineHeight,z],[Math.PI/2,0,0]);
  }
  for(const bed of GREENHOUSE_BEDS)for(const offset of [-.72,0,.72]){
    const z=bed.z+offset;
    batch.rod([bed.x-.82,lineHeight,z],[bed.x+.82,lineHeight,z],.010,line,8);
    for(const dx of [-.72,.72]){
      batch.add(cylG(.023,.012,.042,10),m.brassRecess,[bed.x+dx,lineHeight-.025,z]);
      batch.add(cylG(.011,.011,.012,8),seal,[bed.x+dx,lineHeight-.051,z]);
    }
  }
  buildGreenhousePlants(kit,frame);

  // Observation bench and two native seats. The central stand-up route
  // remains over two metres wide all the way to the entrance.
  const bench=GREENHOUSE_BENCH,f=batch.frame(bench.x,0,bench.z,Math.PI);
  f.add(rboxG(bench.width,.13,.72,.045),frame,[0,.43,0]);
  for(let i=0;i<7;i++)f.add(rboxG(bench.width-.13,.043,.082,.014),m.walnut,[0,.51,-.27+i*.09]);
  for(let i=0;i<5;i++)f.add(rboxG(bench.width-.13,.071,.052,.013),m.walnut,[0,.70+i*.081,.30],[.09,0,0]);
  for(const side of [-1,1]){
    f.add(rboxG(.074,.48,.075,.018),frame,[side*.86,.24,-.26]);
    f.add(rboxG(.074,.98,.075,.018),frame,[side*.86,.49,.29],[.08,0,0]);
    f.add(rboxG(.10,.064,.57,.025),m.walnut,[side*.93,.73,.02]);
  }
  shadow(bench.x,.021,bench.z,2.17,.99,0,"soft");
  block(bench.x,bench.z,bench.width,bench.depth,0,1.10);
  if(sit)GREENHOUSE_SEATS.forEach((p,i)=>interact([.78,.65,.69],{x:p.x,y:.52,z:p.z},"Observe plants · seat "+(i+1),2.55,inside,()=>
    sit({k:"bench",n:"Greenhouse observation bench",x:p.x,y:1.19,z:p.z,yaw:Math.PI,pitch:-.09,
      out:{x:p.x,z:p.z+1.18,yaw:Math.PI}})));

  // Readable three-control panel beside the entry. Requested irrigation
  // and ventilation states survive supply interruptions and party sync.
  const p=GREENHOUSE_PANEL;
  box(.79,.52,.11,[p.x,p.y,p.z],frame,.025);
  box(.73,.46,.028,[p.x,p.y,p.z-.069],seal,.015);
  const labels=paint(384,128,(c,w,h)=>{
    c.fillStyle="#202924";c.fillRect(0,0,w,h);c.strokeStyle="#b2a076";c.strokeRect(4,4,w-8,h-8);
    c.font="bold 20px system-ui";c.fillStyle="#f0e9d8";c.textAlign="center";c.fillText("ENVIRONMENT CONTROLLER",w/2,27);
    c.font="13px system-ui";["LIGHTS","IRRIGATION","VENTILATION"].forEach((s,i)=>c.fillText(s,(i+.5)*w/3,61));
    c.fillStyle="#9da995";c.font="12px monospace";c.fillText("LOCAL · SHARED SUPPLY",w/2,113);
  });
  batch.add(new THREE.PlaneGeometry(.69,.23),new THREE.MeshBasicMaterial({map:labels}),[p.x,p.y+.064,p.z-.085],[0,Math.PI,0]);
  let irrigation=false,ventilate=true;
  sharedSwitch("tap:greenhouse-irrigation",()=>irrigation,v=>{irrigation=v;});
  sharedSwitch("tap:greenhouse-ventilation",()=>ventilate,v=>{ventilate=v;});
  const status=[
    {name:"Greenhouse room supply",mat:new THREE.MeshBasicMaterial(),action:()=>housePower.toggle("greenhouse")},
    {name:"Greenhouse irrigation",mat:new THREE.MeshBasicMaterial(),action:()=>{irrigation=!irrigation;}},
    {name:"Greenhouse roof ventilation",mat:new THREE.MeshBasicMaterial(),action:()=>{ventilate=!ventilate;}},
  ];
  for(const [i,s] of status.entries()){
    // Face labels are viewed from north; reverse world ordering.
    const x=p.x+(.24-i*.24);
    box(.15,.093,.045,[x,p.y-.087,p.z-.095],trim,.016);
    box(.095,.055,.020,[x,p.y-.087,p.z-.125],s.mat,.008);
    interact([.19,.145,.14],{x,y:p.y-.087,z:p.z-.13},s.name,2.55,inside,s.action);
  }
  function sync(){
    const on=housePower.on("greenhouse");
    status[0].mat.color.setHex(on?0x87d6a1:0x693f39);
    status[1].mat.color.setHex(on&&irrigation?0x8cd6e0:irrigation?0x6d6147:0x35443c);
    status[2].mat.color.setHex(on&&ventilate?0xc5e3a2:ventilate?0x6d6147:0x35443c);
  }
  sync();
  let latch="";
  const ventMove=createMotion(0,.55,.66);
  let lastVent=0,spray:THREE.InstancedMesh|undefined,phase=0,acc=0;
  const dummy=new THREE.Object3D();
  batch.flush(root,"Botanical greenhouse architecture",9);
  return (player:Point,dt:number)=>{
    door(player,dt);
    const powered=housePower.on("greenhouse"),watering=powered&&irrigation,target=powered&&ventilate?1:0;
    const key=String(powered)+String(irrigation)+String(ventilate);if(key!==latch){latch=key;sync();}
    const next=ventMove(target,dt);
    if(next!==lastVent){lastVent=next;for(const vent of vents)vent.rotation.x=ventilationAngle(next,angle);markEstateSunCasterMoved("greenhouse");}
    if(!watering||!inside(player)){if(spray){spray.visible=false;spray.count=0;}return;}
    if(!spray){
      spray=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0035,.0045,.075,4),
        new THREE.MeshBasicMaterial({color:0xc7e2d9,transparent:true,opacity:.4,depthWrite:false}),budget.drops);
      spray.name="Greenhouse irrigation droplets";spray.frustumCulled=false;
      spray.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(spray);
    }
    if(!(dt>0)||!Number.isFinite(dt))return;
    phase=(phase+Math.min(dt,.12))%4096;acc+=Math.min(dt,.12);if(acc<1/25)return;acc=0;
    spray.visible=true;
    for(let i=0;i<budget.drops;i++){
      const d=irrigationDroplet(i,budget.drops,phase),b=GREENHOUSE_BEDS[d.bed];
      dummy.position.set(b.x+d.x,d.y,b.z+d.z);dummy.scale.setScalar(d.scale);dummy.updateMatrix();
      spray.setMatrixAt(i,dummy.matrix);
    }
    spray.count=budget.drops;spray.instanceMatrix.needsUpdate=true;
  };
}
