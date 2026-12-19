import { paint, rng } from "./tex";
import { links } from "./service-route";
import * as T from "three";
import { BACKDROP,CENTER,polar } from "./layout";
import { HALL } from "./hall-speakers";
import { Shell,at } from "./gallery-kit";
import { type cabinetGeometry,type cabinetMaterials,KEYS } from "./gallery-speaker";
import { flightsBack,returns,edge,turn,entry,landing,platforms,rim,halfSpan,strips,west,level,topDeck as roof } from "./backstage-route";
import type { wiring } from "./gallery-wiring";
import type { plates } from "./gallery-trim";
import type { Box } from "./gallery-light";

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const steel=0xf2d2df, black=0x49203b, gold=0xffd2b9, bronze=0xd28183;
export function backstage(shell:Shell,parts:ReturnType<typeof cabinetGeometry>,materials:ReturnType<typeof cabinetMaterials>,
  metal:T.Material,light:T.Material,
  loom:ReturnType<typeof wiring>,plate:ReturnType<typeof plates>["plate"],blocks:Box[]){
  function deck(l:number,r:number,t:number,b:number,y:number){
    shell.box(metal,steel,(l+r)/2,y-.052,(t+b)/2,r-l,.1,b-t);
    shell.box(metal,black,(l+r)/2,y-.114,(t+b)/2,r-l,.026,b-t);
    if(b-t>.5)blocks.push([l,r,y-.13,y,t,b]);
  }
  function guard(a:T.Vector3,b:T.Vector3){
    const n=Math.ceil(a.distanceTo(b)/1.15);
    for(let i=0;i<=n;i++){
      const p=a.clone().lerp(b,i/n);
      shell.pin(metal,steel,p.x,p.y+.52,p.z,"y",.019,1.04);
      shell.pin(metal,steel,p.x,p.y+.034,p.z,"y",.04,.068);
    }
    for(const h of [.12,.54,1.055]){
      const up=V(0,h,0);
      shell.rod(metal,steel,a.clone().add(up),b.clone().add(up),h>1?.024:.013,8);
    }
  }
  function strip(x:number,y:number,z:number,yaw=0){
    shell.box(metal,bronze,x,y+.04,z,.92,.078,.155,0,yaw);
    shell.box(light,0xffdeef,x,y,z,.83,.018,.115,0,yaw);
    shell.lamp(x,y-.055,z);
  }
  for(const p of returns){
    deck(p.l,p.r,p.t,p.b,p.y);
    const outer=p.t===turn-landing?p.t:p.b;
    guard(V(p.l,p.y,outer),V(p.r,p.y,outer));
    guard(V(p.l,p.y,p.t),V(p.l,p.y,p.b));
    if(p.y===level*2)guard(V(edge,p.y,p.t),V(edge,p.y,p.b));
    if(p.y>level*3)guard(V(-36.3,p.y,entry),V(-33,p.y,entry));
    if(p.y===0)guard(V(-37.6,0,entry),V(-36.3,0,entry));
    const z=(p.t+p.b)/2;
    strip(-36.25,p.y+2.47,z);
    // Wall brackets stay over the landing, outside both stair flights.
    shell.box(metal,black,(west-36.25)/2,p.y+2.585,z,-36.25-west,.075,.09);
  }
  deck(edge,-33.88,CENTER.z+halfSpan,entry,0);
  // Guard the outer edge of the bottom landing and its short approach.
  guard(V(-33.88,0,CENTER.z+halfSpan),V(-33.88,0,entry+landing));
  for(const f of flightsBack){
    const dz=(f.to-f.from)/f.steps, rise=level/f.steps;
    for(let i=0;i<f.steps;i++){
      const y=f.high-(i+.5)*rise,z=f.from+(i+.5)*dz;
      const direction=Math.sign(dz), depth=Math.abs(dz);
      // Recess the riser below the tread. The leading strip occupies its
      // own section of the step so it cannot shimmer against the steel.
      shell.box(metal,steel,f.x,y-.028,z-direction*.02,1.16,.056,depth-.04);
      shell.box(metal,gold,f.x,y-.028,z+direction*(depth-.04)/2,1.16,.056,.04);
      shell.box(metal,black,f.x,y-(rise+.056)/2,z+direction*(depth/2-.018),1.13,rise-.056,.025);
    }
    for(const s of [-1,1]){
      const x=f.x+s*.573;
      guard(V(x,f.high,f.from),V(x,f.low,f.to));
      shell.rod(metal,black,V(x,f.high-.115,f.from),V(x,f.low-.115,f.to),.082,6);
    }
  }
  for(const z of [turn,entry])for(const x of [-37.66,-36.3,-34.97]){
    shell.box(metal,black,x,6,z,.09,12.3,.09);
    for(const p of returns)shell.box(metal,bronze,x,p.y-.07,z,.14,.12,.14);
  }
  // One charcoal membrane. Each bay has a shallow tension roll-off and
  // darker contact seams baked into the cloth, without a live shadow pass.
  const rad=BACKDROP.radius+.035, pitch=BACKDROP.half/12;
  const fabric=paint(128,512,(ctx,w,h)=>{
    const random=rng(731),grain=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=(x+.5)/w, v=(y+.5)/h, edge=Math.min(u,1-u);
      const tension=Math.sin(Math.PI*u)*(1+.35*Math.cos(4*Math.PI*v));
      const value=34+5*tension-16*Math.exp(-edge*18)+3*(random()-.5);
      const j=(y*w+x)*4;
      grain.data[j]=value;grain.data[j+1]=value+1;
      grain.data[j+2]=value+3;grain.data[j+3]=255;
    }
    ctx.putImageData(grain,0,0);
  });
  fabric.wrapS=T.RepeatWrapping;
  fabric.repeat.set(24,1);
  const matte=new T.MeshBasicMaterial({map:fabric,side:T.DoubleSide});
  matte.name="Matte screen backing";
  shell.add(new T.CylinderGeometry(rad,rad,12,96,1,true,-Math.PI/2-BACKDROP.half,2*BACKDROP.half),
    matte,0xffffff,at(CENTER.x,6,CENTER.z));
  const arc=(r:number,phi:number,y:number)=>{const p=polar(r,phi);return V(p.x,y,p.z);};
  const frame=shell.material(), powder=0x191a1d, flange=0x292b30;
  const bar=(phi:number,y:number,depth:number,w:number,h:number,d:number,tint:number)=>{
    const p=arc(rad+depth,phi,y);
    shell.box(frame,tint,p.x,y,p.z,w,h,d,0,phi-Math.PI/2);
  };
  const chords=[.18,3.34,6.15,8.81,11.82];
  for(let i=-12;i<=12;i++){
    const phi=i*pitch;
    // Clamping flanges grip the cloth. Deeper uprights carry the drive boxes.
    bar(phi,6,.014,.105,12,.035,powder);
    bar(phi,6,.064,.046,12,.066,flange);
    for(const y of chords){
      if(i<12){
        const r=rad+.13;
        bar(phi+pitch/2,y,r*Math.cos(pitch/2)-rad,2*r*Math.sin(pitch/2),.094,.07,powder);
      }
      bar(phi,y,.175,.16,.18,.026,flange);
      for(const sign of [-1,1])
        shell.rod(metal,steel,arc(rad+.185,phi+sign*.0038,y),arc(rad+.201,phi+sign*.0038,y),.014,6);
    }
    // Alternate diagonal stays across the open upper span, above the speakers.
    if(i<12 && i%2===0){
      const a=i%4===0?8.81:11.82, b=a===8.81?11.82:8.81;
      shell.rod(frame,flange,arc(rad+.23,phi,a),arc(rad+.23,phi+2*pitch,b),.021,8);
      shell.rod(frame,powder,arc(rad+.18,phi,a),arc(rad+.254,phi,a),.038,8);
      if(i===10)shell.rod(frame,powder,arc(rad+.18,phi+2*pitch,b),arc(rad+.254,phi+2*pitch,b),.038,8);
    }
  }
  for(const y of platforms){
    blocks.push([edge,rim(CENTER.z),y-.13,y,CENTER.z-halfSpan,CENTER.z+halfSpan]);
    const dz=2*halfSpan/strips;
    for(let i=0;i<strips;i++){
      const z=CENTER.z-halfSpan+i*dz, end=rim(z+dz/2);
      deck(edge,end,z,z+dz,y);
      shell.box(metal,black,(edge+end)/2,y+.001,z+.008,end-edge,.005,.014);
      if(i%3===0){
        guard(V(rim(z),y,z),V(rim(z+3*dz),y,z+3*dz));
        shell.box(metal,bronze,(edge+end)/2,y-.16,z,end-edge,.085,.063);
      }
    }
    for(const side of [-1,1]){
      const z=CENTER.z+side*halfSpan;
      if(y===level){
        const link=links.find(p=>p.side===side)!;
        guard(V(edge,y,z),V(link.l,y,z));
        guard(V(link.r,y,z),V(rim(z),y,z));
        continue;
      }
      guard(V(side>0&&y===0?-33.88:edge,y,z),V(rim(z),y,z));
    }
    if(y>0){
      guard(V(edge,y,CENTER.z-halfSpan),V(edge,y,returns[1].t));
      guard(V(edge,y,turn),V(edge,y,CENTER.z+halfSpan));
    }else guard(V(edge,y,CENTER.z-halfSpan),V(edge,y,entry));
    for(let i=-2;i<=2;i++){
      const p=arc(14.4,i*.305,y+2.58);
      strip(p.x,p.y,p.z,Math.PI/2+i*.305);
      // No transverse beams through the switchbacks. Suspend each strip
      // from the next service deck, roof underside or outer ceiling.
      const top=y===0?level-.127:y===level?3*level-.127:p.x<-33?15.52:roof-.133;
      const base=p.y+.077;
      shell.pin(metal,steel,p.x,(base+top)/2,p.z,"y",.022,top-base,8);
    }
  }
  // Three curved distribution rails share a riser at the north end.
  const railR=13.22, endPhi=.72;
  // Paired take-up drums and deck-accessible drive boxes sit inside the guard line.
  for(const phi of [-.6,-.4,-.2,0,.2,.4,.6]){
    const yaw=Math.PI/2+phi;
    const boxAt=(r:number,y:number,w:number,h:number,d:number,color:number)=>{
      const p=arc(r,phi,y);
      shell.box(metal,color,p.x,y,p.z,w,h,d,0,yaw);
    };
    for(const [bus,dir] of [[1.65,1],[10.28,-1]]){
      const y=bus+.54*dir;
      // Mount the drive on a pair of standoffs and a folded baseplate.
      for(const sign of [-1,1]){
        bar(phi,y+sign*.25,.079,.63,.068,.155,powder);
        bar(phi,y+sign*.25,.157,.64,.1,.023,flange);
      }
      boxAt(rad+.188,y,.54,.66,.04,black);
      boxAt(rad+.216,y,.47,.57,.023,steel);
      boxAt(rad+.235,y,.448,.55,.016,black);
      for(let j=0;j<5;j++) boxAt(rad+.249,y+.025*j,.32,.012,.013,steel);
      boxAt(rad+.249,y-.15,.135,.033,.015,gold);
      const drumY=y+.58*dir;
      for(const side of [-1,1]){
        const a=phi+side*.017;
        const p=arc(rad+.22,a,drumY);
        shell.box(metal,bronze,p.x,drumY,p.z,.046,.34,.43,0,yaw);
        const tap=arc(railR,phi+side*.028,bus);
        loom.joint(tap);
        loom.lead([tap,arc(railR+.085,phi+side*.028,bus-.13),
          arc(railR+.03,a,bus-.24),arc(rad+.38,a,y-.23),arc(rad+.22,phi+side*.01,y-.23)],.013);
        const high=arc(rad+.235,phi+side*.009,drumY+dir*.86);
        shell.rod(metal,steel,arc(rad+.235,phi+side*.009,drumY),high,.009);
        shell.rod(metal,bronze,high,arc(rad,phi+side*.009,high.y),.025);
      }
      const shaft=(angle:number)=>arc(rad+.22,angle,drumY);
      shell.rod(metal,steel,shaft(phi-.02),shaft(phi+.02),.073,14);
      for(let j=-3;j<=3;j++) shell.rod(metal,black,shaft(phi+j*.004-.001),shaft(phi+j*.004+.001),.094,14);
    }
  }
  const start=arc(railR,-endPhi,loom.screenFeed.y);
  loom.channel(loom.screenFeed,start);
  for(const y of [1.65,5.65,10.28]){
    const first=arc(railR,-endPhi,y);
    loom.joint(first);
    for(let k=0;k<18;k++){
      const t=-endPhi+2*endPhi*k/18;
      loom.channel(arc(railR,t,y),arc(railR,t+2*endPhi/18,y));
      if(k%2===0)shell.rod(metal,bronze,arc(rad,t,y-.12),arc(railR,t,y-.05),.024);
    }
    loom.joint(arc(railR,endPhi,y));
  }
  loom.channel(arc(railR,-endPhi,1.65),arc(railR,-endPhi,10.28),true);
  loom.channel(arc(railR,endPhi,1.65),arc(railR,endPhi,10.28),true);
  loom.joint(start);
  // Match each fixed line's acoustic azimuth, with the grille facing through the screen.
  const surfaces=KEYS.map(k=>({key:k,material:shell.material(materials[k].map??undefined),color:materials[k].color.getHex()}));
  for(const p of HALL.slice(0,5)){
    const phi=Math.atan2(p.z-CENTER.z,CENTER.x-p.x), yaw=Math.PI/2+phi;
    const centre=arc(rad+.32,phi,p.y);
    const frame=at(centre.x,p.y,centre.z,0,yaw).scale(V(1.62,1.95,1.55));
    for(const s of surfaces){
      const geo=parts[s.key];
      if(geo)shell.add(geo,s.material,s.color,frame);
    }
    for(const side of [-1,1]){
      const q=V(side*.425,0,0).applyMatrix4(at(centre.x,p.y,centre.z,0,yaw));
      shell.box(metal,black,q.x,p.y,q.z,.054,1.18,.56,0,yaw);
      for(const dy of [-.46,.46])shell.pin(metal,gold,q.x,p.y+dy,q.z,"y",.039,.055);
    }
    const tap=arc(railR,phi,5.65),jack=arc(rad+.69,phi,p.y-.11);
    loom.joint(tap);
    shell.rod(metal,gold,arc(rad+.59,phi,jack.y),jack,.046);
    const belly=jack.y-.25-.055*((p.id.charCodeAt(0)+p.id.length*3)%7);
    loom.lead([tap,arc(railR+.18,phi-.014,5.38),arc(railR+.19,phi-.015,belly+.12),
      arc(railR+.15,phi-.007,belly),arc(railR+.1,phi+.006,belly),arc(railR+.09,phi+.01,jack.y),jack],.018);
    const label=arc(railR,phi,p.y+.69);
    shell.box(metal,bronze,label.x,label.y,label.z,.87,.23,.038,0,yaw);
    const face=arc(railR+.022,phi,label.y);
    plate(p.id+"   /   SCREEN","STAGE   •   FIXED",face.x,face.y,face.z,yaw+Math.PI,.84);
  }
  plate("03   SCREEN   ↓","STAGE ACCESS   /   STAIRS",-32.05,13.68,17.85,Math.PI,1.7);
  for(const p of returns){
    const title=p.y===0?"00   LOOMS":p.y===level?"01   SCREEN":p.y===3*level?"03   UPPER":p.y===2*level?"02   TURN":"04   GALLERY";
    plate(title,"SERVICE   /   B",west+.075,p.y+1.54,(p.t+p.b)/2,Math.PI/2,1.02);
  }
}
