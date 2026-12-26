import {Matrix4,TorusGeometry,Vector3,type Material} from "three";
import type {Shell} from "./gallery-kit.ts";

const zinc=0xd0d7dc, steel=0xaab9c4, iron=0x465661, rubber=0x171d23;
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z);
const turn=(x:number,y:number,z:number,axis:"x"|"y"|"z")=>{
  const m=new Matrix4();
  if(axis==="x")m.makeRotationY(Math.PI/2);
  if(axis==="y")m.makeRotationX(-Math.PI/2);
  return m.setPosition(x,y,z);
};

/** Small industrial hardware, consolidated into the existing gallery bins. */
export function plantDetail(s:Shell,metal:Material,hardware:Material,plain:Material,small:boolean){
  const box=s.box.bind(s),pin=s.pin.bind(s),rod=s.rod.bind(s);
  const radial=small?6:8, round=small?16:28;
  function ring(color:number,x:number,y:number,z:number,axis:"x"|"y"|"z",r:number,tube:number,mat=metal){
    const geo=new TorusGeometry(r,tube,radial,round);
    s.add(geo,mat,color,turn(x,y,z,axis));geo.dispose();
  }
  // Washers under hex heads, tiny relative to a real M12 flange or anchor.
  function bolt(x:number,y:number,z:number,axis:"x"|"y"|"z",r=.012){
    pin(hardware,zinc,x,y,z,axis,r*1.34,r*.42,8);
    const out=r*.62;
    pin(hardware,steel,x+(axis==="x"?out:0),y+(axis==="y"?out:0),z+(axis==="z"?out:0),axis,r,r*.88,6);
  }
  function gland(x:number,y:number,z:number,r=.05){
    // A hex body and insulating bushing hug the existing cable and sleeve.
    pin(hardware,zinc,x,y,z,"y",r,.025,6);
    pin(plain,rubber,x,y+.022,z,"y",r*.88,.024,small?6:10);
  }
  function headerFlange(x:number,y:number,z:number){
    pin(metal,iron,x,y,z,"x",.142,.076,round);
    pin(plain,rubber,x,y,z,"x",.145,.006,round);
    for(const d of [-1,1])pin(hardware,steel,x+d*.027,y,z,"x",.144,.027,round);
    const n=small?6:8;
    for(let i=0;i<n;i++){
      const a=(i+.5)*Math.PI*2/n,yy=y+Math.cos(a)*.121,zz=z+Math.sin(a)*.121;
      pin(hardware,zinc,x,yy,zz,"x",.008,.103,6);
    }
  }
  function trayFastener(x:number,y:number,z:number){
    // Tensioner plate and paired hex bolt under the ladder angle, rather
    // than exposed threads at every rung or an extra dense mesh.
    box(hardware,iron,x,y,z,.087,.021,.07);
    bolt(x,y-.017,z,"y",.012);
  }
  function pump(x:number){
    const z=19.71, y=.59;
    // Actual mounting feet touch the motor and skid; rubber isolation pads
    // and anchor washers expose the assembly rather than a floating cylinder.
    for(const u of [-.77,.06])for(const d of [-1,1]){
      box(plain,rubber,x+u,.237,z+d*.17,.25,.027,.18);
      box(metal,0x375972,x+u,.283,z+d*.16,.22,.09,.18);
      bolt(x+u,.334,z+d*.207,"y",.017);
    }
    for(const u of [-1.12,1.12])for(const zz of [19.36,20.33])bolt(x+u,.238,zz,"y",.024);
    // Motor fan shroud: dark recessed opening and protective concentric
    // grille, not a painted cylinder end. Compact keeps three guard rings.
    pin(metal,0x375a70,x-1.015,y,z,"x",.326,.13,round);
    pin(plain,rubber,x-1.088,y,z,"x",.284,.018,round);
    for(const d of [-1,1])pin(hardware,steel,x-1.078,y+d*.293,z,"x",.019,.046,6);
    for(const r of small?[.105,.19,.265]:[.076,.134,.191,.243,.274])ring(steel,x-1.109,y,z,"x",r,.007,hardware);
    const n=small?4:6;
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      rod(hardware,iron,V(x-1.105,y,z),V(x-1.105,y+.271*Math.cos(a),z+.271*Math.sin(a)),.007,6);
    }
    pin(metal,iron,x-1.112,y,z,"x",.054,.025,12);
    // Cast volute's split line, raised outer rim and bolts around the
    // otherwise smooth pump body; maintain centreline and connected pipe.
    pin(plain,rubber,x+.253,y,z,"x",.341,.011,round);
    ring(steel,x+.665,y,z,"x",.301,.013,hardware);
    for(let i=0;i<(small?6:8);i++){
      const a=(i+.5)*Math.PI*2/(small?6:8);
      bolt(x+.681,y+.275*Math.cos(a),z+.275*Math.sin(a),"x",.015);
    }
    // Existing isolation valve stem faces the aisle (negative Z). The
    // wheel and spokes are dynamic in switchgear.ts; bake only the stem
    // and shaft hub so the interactive wheel is not superimposed twice.
    const vx=x+.45,vy=1.26,vz=19.335;
    pin(metal,0x415d56,vx,vy,19.66,"z",.118,.133,round);
    pin(hardware,steel,vx,vy,19.47,"z",.061,.105,12);
    pin(plain,0x26383d,vx,vy,vz,"z",.044,.05,12);
    pin(hardware,zinc,vx,vy,vz-.034,"z",.028,.018,6);
    // Analogue pressure gauge housing and dial marks. The live pointer
    // in switchgear.ts follows the existing simulated plant head.
    const gy=1.68,gz=19.43;
    rod(hardware,steel,V(vx,1.58,19.71),V(vx,1.58,gz),.021,8);
    rod(hardware,steel,V(vx,1.58,gz),V(vx,gy-.075,gz),.017,8);
    pin(metal,iron,vx,gy,gz,"z",.093,.062,round);
    pin(plain,0xe5dfcb,vx,gy,gz-.034,"z",.081,.005,round);
    ring(steel,vx,gy,gz-.038,"z",.085,.008,hardware);
    for(let i=0;i<9;i++){
      const a=(-135+i*33.75)*Math.PI/180, r=i%2?.064:.058;
      rod(plain,i===8?0xba4335:0x30363c,V(vx+r*Math.sin(a),gy+r*Math.cos(a),gz-.039),V(vx+.071*Math.sin(a),gy+.071*Math.cos(a),gz-.039),i%2?.0016:.0025,4);
    }
    pin(plain,iron,vx,gy,gz-.044,"z",.008,.007,8);
  }
  return {bolt,gland,headerFlange,trayFastener,pump};
}
