import { BufferAttribute, Color, TorusGeometry, CylinderGeometry, Mesh, MeshBasicMaterial, type BufferGeometry, type Group } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { merge } from "./gallery-kit";

// Store the overhead strip and the dark floor return in local vertex colours.
// Moving parts retain their moulded shading without lights or a frame callback.
export function shade(g:BufferGeometry, tint:number, gloss=.16){
  const n=g.getAttribute("normal"), c=new Color(tint);
  const rgb=new BufferAttribute(new Float32Array(3*n.count),3);
  for(let i=0;i<n.count;i++){
    const y=n.getY(i), z=Math.abs(n.getZ(i));
    const fill=.29+.19*y+.39*z;
    const strip=gloss*Math.pow(Math.max(0,.72*y+.694*z),12);
    rgb.setXYZ(i,c.r*fill+strip,c.g*fill+strip,c.b*fill+strip);
  }
  return g.setAttribute("color",rgb);
}
const mould=(w:number,h:number,d:number,r:number)=>new RoundedBoxGeometry(w,h,d,2,r);
const shaft=(r:number,len:number,sides=24)=>new CylinderGeometry(r,r,len,sides).rotateZ(Math.PI/2);

export function rotary(){
  const parts=[shade(new CylinderGeometry(.066,.066,.086,32).rotateX(Math.PI/2),0x28323b)];
  for(const sign of [-1,1]){
    parts.push(shade(new CylinderGeometry(.058,.058,.008,32).rotateX(Math.PI/2).translate(0,0,sign*.043),0x46515a));
  }
  for(let k=0;k<24;k++){
    const a=k*Math.PI/12;
    parts.push(shade(new CylinderGeometry(.005,.005,.078,6).rotateX(Math.PI/2)
      .translate(.066*Math.sin(a),.066*Math.cos(a),0),0x161d24,.08));
  }
  return merge(parts);
}

export function rocker(){
  const pieces=[shade(mould(.235,.085,.116,.014),0xffffff)];
  for(const d of [-1,1])for(let k=-2;k<=2;k++){
    pieces.push(shade(mould(.191,.006,.007,.002).translate(0,.012*k,d*.058),0xbac5cb));
  }
  return merge(pieces);
}

// A raised two-sided diffused lens with moulded highlights; per-instance
// colour still follows exactly the existing phase and lamp-test state.
export function pilotLens(){
  return merge([
    shade(new CylinderGeometry(.027,.031,.032,12).rotateX(Math.PI/2),0xffffff,.11),
    shade(new CylinderGeometry(.021,.025,.008,12).rotateX(Math.PI/2).translate(0,0,.018),0xffffff,.28),
    shade(new CylinderGeometry(.021,.025,.008,12).rotateX(Math.PI/2).translate(0,0,-.018),0xffffff,.28),
  ]);
}
export function mainDisconnect(parent:Group){
  const steel=0xb4c2ce, rubber=0x151c24, red=0xc72413;
  const fixed=[shade(mould(.603,.625,.053,.024).translate(0,0,.002),0x39444f),
    shade(mould(.548,.554,.04,.018).translate(0,0,-.026),rubber),
    shade(shaft(.04,.536).translate(0,0,-.076),steel,.55),
    shade(mould(.602,.317,.042,.014).translate(0,.55,.018),0x11171b)];
  fixed.push(shade(mould(.009,.038,.006,.002).translate(0,.193,-.048),0xfffbe9),
    shade(new TorusGeometry(.017,.004,6,24).translate(0,-.193,-.049),0xfffbe9));
  const moving=[shade(shaft(.059,.518,32).translate(0,0,-.245),red,.19)];
  for(const side of [-1,1]){
    const x=side*.183;
    fixed.push(shade(mould(.104,.432,.034,.015).translate(x,0,-.053),0x080c10),
      shade(mould(.086,.169,.111,.019).translate(side*.24,0,-.069),0x505862),
      shade(shaft(.052,.036).translate(side*.27,0,-.076),steel,.54),
      shade(shaft(.029,.012,6).translate(side*.29,0,-.076),0x333b40),
      shade(mould(.44,.026,.014,.005).translate(0,side*.244,-.049),side>0?0xdf4727:0x328965));
    for(const y of [-.267,.267]){
      fixed.push(shade(new CylinderGeometry(.015,.015,.015,8).rotateX(Math.PI/2).translate(side*.258,y,-.029),steel),
        shade(mould(.017,.003,.003,.001).translate(side*.258,y,-.037),rubber));
    }
    moving.push(shade(mould(.059,.079,.255,.015).translate(x,0,-.12),0x77201a),
      shade(mould(.042,.057,.195,.01).translate(x,0,-.127),red),
      shade(shaft(.055,.079).translate(x,0,0),rubber),
      shade(shaft(.067,.033).translate(side*.25,0,-.245),red),
      shade(shaft(.045,.008).translate(side*.269,0,-.245),rubber));
  }
  for(let j=-9;j<=9;j++)moving.push(shade(shaft(.061,.007).translate(j*.016,0,-.245),0x85150c,.09));
  const material=new MeshBasicMaterial({vertexColors:true});
  const base=new Mesh(merge(fixed),material), grip=new Mesh(merge(moving),material);
  base.position.set(.05,1.15,-5.58);
  grip.position.set(.05,1.15,-5.656);
  parent.add(base,grip);
  return grip;
}
