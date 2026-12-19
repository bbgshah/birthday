import * as T from "three";
import { BACKDROP,CENTER,polar } from "./layout";
import { HALL } from "./hall-speakers";
import { Shell,at } from "./gallery-kit";
import { cabinetGeometry,cabinetMaterials,KEYS } from "./gallery-speaker";
import { flightsBack,returns,edge,turn,entry,landing,platforms,rim,halfSpan,strips,west,level } from "./backstage-route";
import type { wiring } from "./gallery-wiring";
import type { plates } from "./gallery-trim";
import type { Box } from "./gallery-light";

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const steel=0x969da5, black=0x292a30, gold=0xe5ad72, bronze=0x826049;
export function backstage(shell:Shell,small:boolean,metal:T.Material,cloth:T.Material,light:T.Material,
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
      shell.pin(metal,bronze,p.x,p.y+.034,p.z,"y",.04,.068);
    }
    for(const h of [.12,.54,1.055]){
      const up=V(0,h,0);
      shell.rod(metal,h>1?gold:steel,a.clone().add(up),b.clone().add(up),h>1?.024:.013,8);
    }
  }
  function strip(x:number,y:number,z:number,yaw=0){
    shell.box(metal,bronze,x,y+.04,z,.92,.078,.155,0,yaw);
    shell.box(light,0xffedd5,x,y,z,.83,.018,.115,0,yaw);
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
    shell.box(metal,black,-37.2,p.y+2.52,z,1.82,.08,.09);
  }
  deck(edge,-33.88,CENTER.z+halfSpan,entry,0);
  for(const f of flightsBack){
    const dz=(f.to-f.from)/f.steps, rise=level/f.steps;
    for(let i=0;i<f.steps;i++){
      const y=f.high-(i+.5)*rise,z=f.from+(i+.5)*dz;
      shell.box(metal,steel,f.x,y-.028,z,1.16,.056,Math.abs(dz));
      shell.box(metal,black,f.x,y-rise/2,z+dz*.45,1.13,rise,.025);
      shell.box(metal,gold,f.x,y+.004,z+dz*.405,1.155,.008,.031);
      for(const k of [-1,1])shell.box(metal,black,f.x,y+.003,z+k*.032,1.03,.006,.012);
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
  // A continuous return skin closes the back of the auditorium's one-sided baffle.
  const rad=BACKDROP.radius+.035;
  shell.add(new T.CylinderGeometry(rad,rad,12,72,8,true,-Math.PI/2-BACKDROP.half,2*BACKDROP.half),
    cloth,0x493731,at(CENTER.x,6,CENTER.z));
  const arc=(r:number,phi:number,y:number)=>{const p=polar(r,phi);return V(p.x,y,p.z);};
  for(let i=-12;i<=12;i++){
    const phi=i*BACKDROP.half/12;
    const p=arc(rad+.035,phi,6);
    shell.box(metal,black,p.x,6,p.z,.066,12,.071,0,phi);
    shell.box(metal,bronze,p.x-.036*Math.cos(phi),6,p.z+.036*Math.sin(phi),.01,12,.022,0,phi);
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
      guard(V(side>0&&y===0?-33.88:edge,y,z),V(rim(z),y,z));
    }
    if(y>0){
      guard(V(edge,y,CENTER.z-halfSpan),V(edge,y,returns[1].t));
      guard(V(edge,y,turn),V(edge,y,CENTER.z+halfSpan));
    }else guard(V(edge,y,CENTER.z-halfSpan),V(edge,y,entry));
    for(let i=-2;i<=2;i++){
      const p=arc(14.4,i*.305,y+2.58);
      strip(p.x,p.y,p.z,Math.PI/2+i*.305);
      shell.box(metal,black,(west+p.x)/2,p.y+.09,p.z,p.x-west,.065,.08);
    }
  }
  // Three curved distribution rails share a riser at the north end.
  const railR=13.22, endPhi=.72;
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
  const parts=cabinetGeometry(small),materials=cabinetMaterials();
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
      const q=V(side*.415,0,0).applyMatrix4(at(centre.x,p.y,centre.z,0,yaw));
      shell.box(metal,black,q.x,p.y,q.z,.054,1.18,.56,0,yaw);
      for(const dy of [-.46,.46])shell.pin(metal,gold,q.x,p.y+dy,q.z,"y",.039,.055);
    }
    const tap=arc(railR,phi,5.65),jack=arc(rad+.62,phi,p.y-.11);
    loom.joint(tap);
    shell.rod(metal,gold,arc(rad+.56,phi,jack.y),jack,.046);
    const belly=jack.y-.25-.055*((p.id.charCodeAt(0)+p.id.length*3)%7);
    loom.lead([tap,arc(railR+.18,phi-.014,5.38),arc(railR+.19,phi-.015,belly+.12),
      arc(railR+.15,phi-.007,belly),arc(railR+.1,phi+.006,belly),arc(railR+.09,phi+.01,jack.y),jack],.018);
    const label=arc(railR,phi,p.y+.69);
    shell.box(metal,bronze,label.x,label.y,label.z,.87,.23,.038,0,yaw);
    const face=arc(railR+.022,phi,label.y);
    plate(p.id+"   /   SCREEN","STAGE   •   FIXED",face.x,face.y,face.z,yaw+Math.PI,.84);
  }
  for(const g of Object.values(parts))g?.dispose();
  for(const m of Object.values(materials))m.dispose();
  plate("03   SCREEN   ↓","STAGE ACCESS   /   STAIRS",-32.05,13.68,17.85,Math.PI,1.7);
  for(const p of returns){
    const title=p.y===0?"00   LOOMS":p.y===level?"01   SCREEN":p.y===3*level?"03   UPPER":p.y===2*level?"02   TURN":"04   GALLERY";
    plate(title,"SERVICE   /   B",west+.075,p.y+1.54,(p.t+p.b)/2,Math.PI/2,1.02);
  }
}
