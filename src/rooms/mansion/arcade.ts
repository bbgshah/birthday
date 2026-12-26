import * as THREE from "three";
import {boxG,rboxG,cylG} from "../auditorium/prop";
import {paint} from "../auditorium/tex";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import {createContactShadows} from "./contact-shadows";
import {hingedDoor} from "./architecture";
import {bakeFixture} from "./light-fixtures";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {housePower} from "./power";
import {wettableSurface} from "./wet-surfaces";
import {EYE,within,type Point} from "./layout";
import {isMobileScreen} from "../../video-render";
import {ARCADE as B,ARCADE_ENTRY as E,ARCADE_PATH as P,ARCADE_LIGHTS,ARCADE_CABINETS,arcadeWalls} from "./arcade-layout";
import {createArcadeGame,type ArcadeRound} from "./arcade-games";

const colors=[0xe6a760,0x6bd5dc,0xb49bed,0x83cf8d];
const labels=["1 · Amber","2 · Cyan","3 · Violet","4 · Green"];
export function buildArcade(root:THREE.Group,kit:Kit,interact:Interact,sit?:(s:Seating)=>void){
 const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1,mobile=isMobileScreen(navigator);
 const inside=(p:Point)=>Math.abs(p.y-EYE)<.74&&within(B,p.x,p.z);
 const dark=m.walnut.clone();dark.color.setHex(0x362b2c);
 const powder=new THREE.MeshStandardMaterial({color:0x222d39,roughness:.46,metalness:.45,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const bronze=new THREE.MeshStandardMaterial({color:0xb39569,roughness:.34,metalness:.75,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const fabric=m.linen.clone();fabric.color.setHex(0x394b59);
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe5cc}),"arcade");
 const shadow=createContactShadows(batch);
 box(P.width,.05,P.depth,[P.x,-.011,P.z],wettableSurface(m.stone),.015);
 box(W+.12,.065,D+.12,[B.x,-.018,B.z],m.limestone,.022);
 const floor=new THREE.PlaneGeometry(W,D),uv=floor.getAttribute("uv");
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/28,uv.getY(i)*D/30);
 batch.add(floor,m.marble,[B.x,.018,B.z],[-Math.PI/2,0,0]);
 for(const side of [-1,1]){
  box(W-.42,.009,.052,[B.x,.025,B.z+side*(D/2-.26)],bronze);
  box(.052,.009,D-.42,[B.x+side*(W/2-.26),.025,B.z],bronze);
 }
 for(const wall of arcadeWalls()){
  const along=wall.axis==="x",span=wall.to-wall.from,mid=(wall.from+wall.to)/2;
  const f=batch.frame(along?0:wall.at,0,along?wall.at:0,along?0:-Math.PI/2);
  if(wall.solid){
   f.add(boxG(span,B.height,.25),m.limestone,[mid,B.height/2,0]);
   for(let u=wall.from+.20;u<wall.to-.18;u+=.4)f.add(boxG(.31,3.65,.10),dark,[u,2,.18]);
  }else{
   f.add(boxG(span,.56,.24),m.limestone,[mid,.28,0]);
   for(const y of [.58,B.height-.16])f.add(boxG(span,.09,.18),bronze,[mid,y,0]);
   const n=Math.ceil(span/2.3),step=span/n;
   for(let i=0;i<n;i++){
    const at=wall.from+i*step;
    f.add(rainGlassPane(step-.10,B.height-.80,at+wall.at),rainExposedGlass(m.visionGlass),[at+step/2,B.height/2+.20,0]);
    f.add(boxG(.10,B.height-.58,.18),bronze,[at,B.height/2+.23,0]);
   }
   f.add(boxG(.10,B.height-.58,.18),bronze,[wall.to,B.height/2+.23,0]);
  }
  block(along?mid:wall.at,along?wall.at:mid,along?span:.25,along?.25:span,0,B.height);
 }
 const door=hingedDoor(root,kit,interact,"x",E.z,E.x,E.width,0,"Arcade pavilion entrance",1,false,true);
 for(const sign of [-1,1])box(.14,B.height,.20,[E.x+sign*E.width/2,B.height/2,E.z],bronze,.012);
 box(E.width,B.height-2.76,.12,[E.x,(B.height+2.76)/2,E.z],m.visionGlass);
 box(W+.22,.21,D+.22,[B.x,B.height+.06,B.z],m.limestone,.045);
 for(let x=B.x1+.35;x<B.x2;x+=.65)
  box(.19,.14,D-.24,[x,B.height-.13,B.z],dark,.015);
 // Recessed linear diffusers and deep acoustic battens avoid bare neon or
 // numerous dynamic local lights. Fixtures feed the directional bake.
 for(const p of ARCADE_LIGHTS){
  box(2.45,.16,.32,[p.x,p.y+.11,p.z],powder,.033);
  box(2.30,.026,.24,[p.x,p.y+.022,p.z],glow,.012);
  const l=bakeFixture(new THREE.PointLight(0xffe2c2,20,6),"fixed");
  l.position.set(p.x,p.y-.03,p.z);l.userData.arcade=true;root.add(l);
 }
 const marquee=paint(512,144,(c,w,h)=>{
  c.fillStyle="#18232c";c.fillRect(0,0,w,h);
  c.strokeStyle="#a88b63";c.lineWidth=4;c.strokeRect(8,8,w-16,h-16);
  c.fillStyle="#f7e3bd";c.font="700 47px system-ui";c.textAlign="center";c.fillText("ESTATE ARCADE",w/2,69);
  c.font="500 19px system-ui";c.fillText("PULSE · PATTERN · SIGNAL",w/2,111);
 });
 box(2.8,.50,.14,[E.x,3.40,E.z+.04],powder,.025);
 batch.add(new THREE.PlaneGeometry(2.64,.43),new THREE.MeshBasicMaterial({map:marquee}),[E.x,3.40,E.z+.118]);
 box(.25,.32,.075,[E.x+1.52,1.22,E.z-.18],powder,.02);
 box(.115,.125,.09,[E.x+1.52,1.22,E.z-.225],glow,.012);
 interact([.26,.32,.24],{x:E.x+1.52,y:1.22,z:E.z-.25},"Arcade lights",2.6,inside,()=>housePower.toggle("arcade"));
 // Spectator benches leave the entire 3m central entrance aisle clear.
 for(const x of [B.x1+1.22,B.x2-1.22]){
  const yaw=x<B.x?Math.PI/2:-Math.PI/2,f=batch.frame(x,.018,54.7,yaw);
  f.add(rboxG(3.05,.24,.86,.045),dark,[0,.31,0]);
  f.add(rboxG(2.96,.17,.78,.05),fabric,[0,.48,-.015]);
  f.add(rboxG(3.02,.69,.22,.05),fabric,[0,.85,.35],[.10,0,0]);
  block(x,54.7,.94,3.12,0,1.24);shadow(x,.018,54.7,3.20,1.15,yaw,"soft");
  if(sit)for(const z of [54.05,55.35])interact([.72,.65,1.04],{x,y:.58,z},"Arcade spectator bench",2.5,inside,()=>sit({k:"bench",n:"Arcade bench",x,y:1.22,z,yaw,pitch:0,out:{x:x+(x<B.x?1.3:-1.3),z,yaw}}));
 }
 const games=ARCADE_CABINETS.map(spec=>buildCabinet(spec));
 return(p:Point,dt:number)=>{door(p,dt);for(const g of games)g(p,dt);};

 function buildCabinet(spec:typeof ARCADE_CABINETS[number]){
  const {x,z,game,name,accent}=spec;
  const g=createArcadeGame(game),f=batch.frame(x,0,z,0);
  const near=(p:Point)=>inside(p)&&Math.abs(p.x-x)<1.45&&p.z>z+.50&&p.z<z+3.20;
  const body=m.iron.clone();body.color.setHex(0x23313a);
  const accentMat=new THREE.MeshStandardMaterial({color:accent,roughness:.30,metalness:.60,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
  const capMats=colors.map(color=>new THREE.MeshPhysicalMaterial({color,roughness:.27,clearcoat:.6}));
  const capLights=colors.map(color=>circuitGlow(new THREE.MeshBasicMaterial({color}),"arcade"));
  // Split case and bolted, brushed kickplate, separate screen bezel,
  // recessed rear enclosure, side rails, and real physical button collars.
  f.add(rboxG(1.72,1.04,.82,.055),body,[0,.56,0]);
  f.add(rboxG(1.70,1.22,.53,.045),powder,[0,1.68,-.13]);
  f.add(rboxG(1.78,.21,.98,.055),accentMat,[0,1.09,.14]);
  f.add(rboxG(1.70,.08,.98,.04),body,[0,1.21,.14]);
  f.add(rboxG(1.61,.42,.06,.025),m.hardware,[0,.31,.43]);
  f.add(rboxG(1.50,.94,.065,.035),m.rubber,[0,1.73,.158]);
  f.add(rboxG(1.56,.34,.12,.03),accentMat,[0,2.31,.158]);
  f.add(rboxG(1.50,.27,.09,.022),powder,[0,2.31,.23]);
  for(const s of [-1,1]){
   f.add(rboxG(.071,1.72,.071,.014),accentMat,[s*.82,1.48,.22]);
   f.add(rboxG(.10,.14,.44,.025),m.rubber,[s*.62,.07,0]);
   for(const yy of [.17,.46,1.33,2.12])f.add(cylG(.015,.015,.008,8),bronze,[s*.74,yy,.47],[Math.PI/2,0,0]);
   for(let i=0;i<7;i++)f.add(boxG(.046,.012,.19),m.rubber,[s*.858,.68+i*.027,-.15]);
  }
  const title=paint(256,64,(c,w,h)=>{c.fillStyle="#17242c";c.fillRect(0,0,w,h);c.textAlign="center";c.fillStyle="#f9e7ce";c.font="700 25px system-ui";c.fillText(name,w/2,40);});
  batch.add(new THREE.PlaneGeometry(1.42,.255),new THREE.MeshBasicMaterial({map:title}),[x,2.31,z+.277]);
  const sw=mobile?384:768,sh=mobile?240:480,tex=paint(sw,sh,(c,w,h)=>c.fillRect(0,0,w,h));
  tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;tex.anisotropy=1;
  const screen=new THREE.Mesh(new THREE.PlaneGeometry(1.37,.856),new THREE.MeshBasicMaterial({map:tex,color:0xffffff}));
  screen.name="Arcade cabinet · "+name;screen.position.set(x,1.73,z+.197);root.add(screen);
  const capMeshes:THREE.Mesh[]=[];
  for(let i=0;i<4;i++){
   const dx=(i-1.5)*.30;
   f.add(cylG(.107,.113,.028,mobile?12:20),bronze,[dx,1.27,.42]);
   const cap=new THREE.Mesh(cylG(.089,.099,.065,mobile?12:20),capMats[i]);cap.position.set(x+dx,1.30,z+.42);root.add(cap);capMeshes.push(cap);
   interact([.22,.14,.23],{x:x+dx,y:1.30,z:z+.42},name+" · "+labels[i],2.5,p=>near(p)&&housePower.on("arcade"),()=>{g.press(i);});
  }
  f.add(cylG(.093,.102,.028,16),bronze,[0,1.27,.10]);
  f.add(cylG(.076,.084,.052,16),glow,[0,1.30,.10]);
  interact([.20,.13,.20],{x,y:1.30,z:z+.10},name+" · START",2.5,p=>near(p)&&housePower.on("arcade"),()=>g.press(4));
  block(x,z+.10,1.82,1.08,0,2.49);shadow(x,.019,z+.09,2.10,1.40,0,"base");
  let last="",lastDraw=0,wasNear=false;
  function draw(v:ArcadeRound,powered:boolean){
   const c=tex.image.getContext("2d") as CanvasRenderingContext2D;
   c.save();c.scale(sw/768,sh/480);
   c.fillStyle=powered?"#101d27":"#080c10";c.fillRect(0,0,768,480);
   if(powered){
    c.fillStyle="#e7dfd2";c.font="700 34px system-ui";c.fillText(name,30,52);
    c.font="24px system-ui";c.fillText("SCORE "+v.score+"   /   BEST "+v.best,30,94);
    c.fillStyle="#aab8bc";c.font="20px system-ui";c.fillText("Stage "+v.round+" / 5",30,137);
    const hint=game==="pulse"?"Press any numbered key when the marker is centred":game==="memory"?"Watch, then repeat the numbered sequence":"Wait for the signal, then press its matching number";
    c.fillText(hint,30,430,708);
    if(game==="pulse"){
     c.fillStyle="#344451";c.fillRect(48,205,672,54);c.fillStyle="#569561";c.fillRect(334,205,100,54);
     c.fillStyle="#f3d6a1";c.fillRect(48+v.meter*660,198,12,68);
    }else for(let i=0;i<4;i++){
     const left=48+i*172,lit=v.cue===i;
     c.fillStyle=lit?"#"+colors[i].toString(16).padStart(6,"0"):"#263743";c.fillRect(left,182,154,116);
     c.fillStyle=lit?"#12212a":"#e5e9e1";c.textAlign="center";c.font="700 44px system-ui";c.fillText(String(i+1),left+77,253);
    }
    c.textAlign="center";c.fillStyle="#f4ddad";c.font="700 28px system-ui";c.fillText(v.message,384,355,714);
   }
   c.restore();tex.needsUpdate=true;
  }
  draw(g.view(),housePower.on("arcade"));
  return(p:Point,dt:number)=>{
   const powered=housePower.on("arcade"),active=near(p)&&powered;
   if(!powered||(!active&&wasNear))g.stop();
   wasNear=active;
   if(active)g.tick(dt);
   const v=g.view();
   for(let i=0;i<4;i++)capMeshes[i].material=v.cue===i&&powered?capLights[i]:capMats[i];
   // Only upload textures for visible state changes and max 30/20 Hz
   // for the moving marker; idle/departed cabinets never stream frames.
   lastDraw+=dt;
   const key=[powered,v.phase,v.score,v.best,v.round,v.cue,v.message].join("/");
   if(key!==last||(active&&game==="pulse"&&v.phase==="play"&&lastDraw>=(mobile?.05:1/30))){
    last=key;lastDraw=0;draw(v,powered);
   }
  };
 }
}
