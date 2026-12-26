import { feeder,lane } from "./tray-route";
import { distribution } from "./distribution";
import { Matrix4, Vector3, type Material } from "three";
import { fillet, tubeGeo, type Shell } from "./gallery-kit";
import type { Box } from "./gallery-light";
import { bays, board, pumps, returns, slabs } from "./plant-route";
import {plantDetail} from "./gallery-plant-detail.ts";

const steel=0xadbcc7, enamel=0xd3d8d6, rim=0x536170, black=0x111820, copper=0xc36b36;
const phases=[0xdb4234,0xffc633,0x3778cc,0x18232c,0x379457,0xd9ded7];
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z);

export function plantShell(s:Shell,plateSteel:Material,metal:Material,hardware:Material,plain:Material,light:Material,small:boolean,blocks:Box[]){
  const identity=new Matrix4();
  const box=s.box.bind(s), pin=s.pin.bind(s);
  const detail=plantDetail(s,metal,hardware,plain,small);
  function run(tint:number,r:number,points:Vector3[],bend=.18,mat=plain){
    const geo=tubeGeo(fillet(points,bend,small?4:8),r,small?6:10);
    s.add(geo,mat,tint,identity);
  }
  for(const [l,r,t,b] of slabs)s.floor(plateSteel,0xabb8bf,l,r,t,b,-.006,true,.85,2);
  distribution(s,metal,hardware,plain,light,small,blocks);
  // Sealed riser with a recessed floor sleeve and a removable gland plate.
  const {x:bx,z:bz}=board;
  box(metal,steel,bx-.94,1.19,bz+.24,3.36,2.38,.32);
  box(plain,black,bx-.94,.064,bz+.035,3.36,.13,.105);
  for(const d of [-1,1]){
    box(metal,steel,-2.98+d*.37,.065,-5.18,.04,.14,.48);
    box(metal,steel,-2.98,.065,-5.18+d*.22,.7,.14,.04);
  }
  box(plain,black,-2.98,.087,-5.18,.67,.012,.36);
  for(let i=0;i<6;i++){
    const x=-3.24+i*.104;
    pin(metal,steel,x,.117,-5.2,"y",.05,.052);
    detail.gland(x,.153,-5.2,.05);
    run(black,.042,[V(x,.09,-5.2),V(x,.46,-5.2),V(x,.46,-4.65)],.16);
    pin(plain,phases[i],x,.23,-5.2,"y",.043,.058);
    run(phases[i],.032,[V(x,2.36,-4.54),V(x,2.82,-4.54),V(x,2.82,-5.24)]);
  }
  // The two banks share one continuous U-shaped ladder around the lift.
  const path=(offset:number,y:number)=>lane(feeder,offset,.89,small?7:12).map(([x,z])=>V(x,y,z));
  for(let i=0;i<10;i++){
    const tube=tubeGeo(path((i-4.5)*.074,2.81),i<6?.033:.026,small?7:10);
    s.add(tube,plain,i<6?black:phases[i-6],identity);
  }
  for(const sign of [-1,1])
    s.add(tubeGeo(path(sign*.427,2.762),.031,6),hardware,0xdbe4ed,identity);
  const left=path(-.427,2.746),right=path(.427,2.746);
  for(let i=0;i<left.length;i+=2)s.rod(hardware,0xdbe4ed,left[i],right[i],.025,6);
  for(let z=-4;z<=15;z+=.8){
    box(hardware,0xdbe4ed,2.68,2.745,z,.94,.055,.08);
    for(const d of [-.427,.427])pin(hardware,0xdbe4ed,2.68+d,3,z,"y",.014,.53);
  }
  for(const [a,b,z] of [[-36.6,-32,-5.23],[-36.6,-33.7,18.8]])
    for(let x=a;x<b;x+=.72)box(hardware,0xdbe4ed,x,2.745,z,.083,.053,.9);
  for(let z=-3;z<16;z+=3){
    s.lamp(1.64,2.86,z);
    box(metal,rim,1.64,3.1,z,.17,.32,1.4);
    box(light,0xffffff,1.64,2.93,z,.14,.03,1.34);
  }
  for(const d of [-1,1]){
    const z=5.5+d*10.73;


    for(let i=0;i<44;i++){
      const x=-31.5+i*.77;
      box(hardware,0xdbe4ed,x,2.745,z,.09,.055,.95);
      if(i%2===0){
        box(plain,black,x,2.854,z,.043,.025,.76);
        for(const side of [-1,1]){
          const a=z+side*.427;
          pin(hardware,0xdbe4ed,x,3,a,"y",.016,.53);
          pin(hardware,0xcbd4dc,x,2.704,a,"y",.034,.03,6);
          if(i%4===0)detail.trayFastener(x,2.672,a);
        }
      }
    }
    for(let x=-30;x<=1;x+=4){
      if(d<0&&x===-6)continue;
      const a=z+d*1.26;
      s.lamp(x,2.79,a);
      box(hardware,0xdbe4ed,x,2.92,a,1.84,.105,.23);
      box(light,0xffffff,x,2.852,a,1.76,.04,.184);
      for(const k of [-.73,.73])pin(hardware,0xcbd4dc,x+k,3.09,a,"y",.014,.35);
    }
    box(plain,0xffbd39,-20,.001,z+d*.71,22,.009,.054);
    // Rigid return conduits turn down into a floor pull box beyond the last bay.
    for(let i=0;i<6;i++){
      const a=z+d*(.48+i*.055);
      run(0xdbe4ed,.022,[V(-31.45+i*.07,0,a),V(-31.45+i*.07,3.04,a),V(-8.9,3.04,a),V(-8.9,2.81,z)],.32-i*.028,hardware);
    }
    box(metal,rim,-31.27,.055,z+d*.62,.62,.12,.46);
    for(let x=-31;x<-9;x+=1.5)box(hardware,0xcbd4dc,x,3.16,z+d*.62,.05,.21,.38);
  }
  bays.forEach(({x,z,face:d},i)=>{
    const panel=(color:number,u:number,y:number,v:number,w:number,h:number,depth:number,mat=metal)=>
      box(mat,color,x+u,y,z+d*v,w,h,depth);
    blocks.push([x-.79,x+.79,0,2.33,z-.45,z+.45]);
    panel(black,0,.08,0,1.61,.16,.91,plain);
    panel(rim,0,1.25,0,1.58,2.2,.88);
    panel(enamel,0,2.34,0,1.64,.064,.93);
    for(const side of [-1,1]){
      panel(steel,side*.776,1.24,.45,.05,2.15,.065);
      for(const y of [.28,1.26,2.16])pin(metal,rim,x+side*.776,y,z+d*.49,"z",.019,.025,6);
    }
    panel(enamel,-d*.35,1.25,.463,.76,2.14,.042);
    panel(black,-d*.35,1.61,.49,.657,.37,.06,plain);
    panel(black,-d*.35,.97,.51,.52,.64,.105,plain);
    panel(rim,-d*.35,1.06,.58,.36,.31,.053);
    for(const a of [-.95,0,.95]){
      const u=x-d*.35-.097*Math.sin(a);
      box(plain,0xf5dfaa,u,1.326+.097*Math.cos(a),z+d*.51,.009,.026,.014,0,0,a);
    }
    pin(hardware,steel,x-d*.35,1.326,z+d*.505,"z",.084,.034,24);
    panel(black,-d*.35,1.06,.614,.145,.25,.018,plain);
    panel(0xffb52c,-d*.35,.735,.568,.41,.025,.01,plain);
    for(const dx of [-.275,.275]){
      panel(rim,-d*.35+dx,1.99,.5,.056,.27,.042);
      for(const y of [1.89,2.09])pin(metal,steel,x-d*.35+dx,y,z+d*.53,"z",.018,.026,6);
    }
    panel(black,-d*.35,1.99,.49,.45,.158,.017,plain);
    for(let j=0;j<5;j++)panel(black,-d*.35,.28+j*.046,.49,.5,.019,.012,plain);
    panel(black,d*.395,1.24,.446,.69,2.13,.018,plain);
    panel(rim,d*.723,1.26,.56,.047,2.03,.064);
    for(let k=0;k<6;k++){
      const a=z+d*(.51+.021*k);
      run(phases[k],.009,[V(x+d*.68,2.37,z),V(x+d*.68,2.43,z),V(x+d*.68,2.43,a),V(x+d*.68,.32,a),V(x+d*.42,.32,a)],.067);
    }
    // Open DIN side. The first two bays expose transformer windings.
    for(let j=0;j<4;j++){
      const y=.34+j*.47;
      panel(steel,d*.394,y,.49,.67,.055,.07);
      if(i<2){
        pin(plain,copper,x+d*.39,y+.22,z+d*.56,"y",.171,.35,16);
        for(let k=0;k<7;k++)pin(metal,copper,x+d*.39,y+.09+k*.044,z+d*.56,"y",.18,.022,16);
      }else{
        panel(j%2?0x26554a:rim,d*.39,y+.206,.475,.62,.32,.032,plain);
        for(let k=0;k<6;k++){
          const u=d*(.151+k*.096);
          panel(k%3?enamel:steel,u,y+.159,.53,.087,.19,.08);
          panel(black,u,y+.16,.581,.054,.057,.031,plain);
          if(!small||j===3)run(phases[k],.011,[V(x+u,y+.25,z+d*.55),V(x+u,y+.33+k*.019,z+d*.58),V(x+d*.68,y+.33+k*.019,z+d*.58)],.062);
        }
      }
    }
    for(let k=0;k<6;k++){
      const u=x-.51+k*.2, a=z+d*(.12+k*.062);
      pin(metal,steel,u,2.39,z-d*.28,"y",.052,.08);
      detail.gland(u,2.441,z-d*.28,.051);
      run(k<3?black:phases[k-3],.032,[V(u,2.4,z-d*.28),V(u,2.63,z-d*.28),V(u,2.63,a),V(u,2.79,a)],.105);
      pin(plain,phases[k],u,2.466,z-d*.28,"y",.034,.047);
    }
  });
  // Low-voltage distribution opposite the switchboards. Each patch return
  // bends into its own gland; the ladder rails sit outside the bundle.
  for(const [i,x] of returns.entries()){
    const z=-9.19;
    blocks.push([x-1.53,x+1.53,0,2.25,z-.4,z+.4]);
    box(plain,black,x,1.12,z,3,2.24,.72);
    for(const dx of [-1.51,1.51]){
      box(metal,steel,x+dx,1.14,z,.066,2.28,.85);
      for(let j=0;j<9;j++)box(plain,black,x+dx,.2+j*.23,z+.431,.025,.066,.014);
    }
    for(let j=0;j<5;j++){
      const y=.22+j*.402;
      box(metal,steel,x,y,z+.28,3,.052,.38);
      box(metal,rim,x,y+.172,z+.38,2.73,.24,.12);
      for(let k=0;k<12;k++){
        const a=x+(k-5.5)*.215;
        box(plain,black,a,y+.19,z+.45,.179,.125,.037);
        if(j===4&&k>=4&&k<=7)continue;
        if(small&&k%2)continue;
        const b=x+Math.sign(k-5.5)*(1.22+.042*(k%3));
        run(j%2?black:phases[(i+k)%6],.017,[V(a,y+.18,z+.46),V(a,y+.18,z+.565),V(a,y+.065,z+.63),V(b,y+.065,z+.63),V(b,y+.065,z+.35)],.055);
      }
    }
    for(let k=0;k<8;k++){
      const u=x+(k-3.5)*.079;
      pin(metal,steel,u,2.27,z,"y",.039,.082);
      detail.gland(u,2.324,z,.039);
      run(k===0?phases[4]:k===1?phases[1]:black,.032,[V(u,2.28,z),V(u,2.58,z),V(u,2.58,-5.23),V(u,2.78,-5.23)],.15);
    }
    for(const dx of [-.36,.36])box(hardware,0xdbe4ed,x+dx,2.56,-7.24,.038,.12,3.94);
    for(let k=0;k<8;k++)box(hardware,0xcad5de,x,2.525,-9+k*.5,.74,.044,.055);
  }
  // Paired supply and return headers, flanged pump skids and isolators.
  box(plain,0xffbc35,-19,.002,18.92,22,.01,.054);
  for(const [y,color] of [[.47,0x396e92],[1.86,0xab3430]]){
    run(color,.101,[V(-29.8,0,20.22),V(-29.8,y,20.22),V(-8.2,y,20.22),V(-8.2,0,20.22)],.29,metal);
    for(const x of [-29.8,-8.2])pin(metal,rim,x,.045,20.22,"y",.185,.1,16);
    for(let x=-29;x<=-9;x+=2){
      if((x+29)%4===0)detail.headerFlange(x,y,20.22);
      else pin(metal,steel,x,y,20.22,"x",.122,.073,16);
      box(metal,rim,x,y,20.53,.065,.084,.41);
    }
  }
  for(const x of pumps){
    box(metal,rim,x,.108,19.86,2.6,.23,1.28);
    pin(metal,0x375972,x-.34,.59,19.71,"x",.313,1.22,20);
    for(let j=0;j<15;j++)pin(metal,0x487597,x-.9+j*.075,.59,19.71,"x",.35,.038,20);
    pin(metal,steel,x+.46,.59,19.71,"x",.34,.42,20);
    run(steel,.09,[V(x+.45,.59,19.71),V(x+.45,1.86,19.71),V(x+.45,1.86,20.22)],.19,metal);
    run(steel,.086,[V(x+.65,.59,19.71),V(x+1,.59,19.71),V(x+1,.47,20.22)],.12,metal);
    for(const y of [1.06,1.46]){
      pin(metal,rim,x+.45,y,19.71,"y",.16,.064,16);
      for(let j=0;j<8;j++)pin(metal,steel,x+.45+.129*Math.cos(j*.7854),y,19.71+.129*Math.sin(j*.7854),"y",.017,.088,6);
    }
    pin(metal,steel,x+.45,1.26,19.53,"z",.048,.36);
    box(metal,steel,x-.52,1.06,19.75,.064,1.77,.074);
    box(metal,rim,x-.52,1.44,19.58,.78,.56,.32);
    run(black,.038,[V(x-.52,1.68,19.58),V(x-.52,2.55,19.58),V(x-.52,2.55,16.24),V(x-.52,2.8,16.24)]);
    detail.pump(x);
  }
}
