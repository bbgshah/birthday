import { rearWall } from "./service-route";
import * as T from "three";
import { Shell, fillet, tubeGeo, at } from "./gallery-kit";
import { AUDITORIUM as hall, CONTROL_ROOMS, TIER_Y } from "./layout";
import { HALL } from "./hall-speakers";
import { LFE, HEIGHT } from "./studio/channels";

const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const steel=0xdbe5ef, brass=0xd3a269, liner=0x29292c;
export const cableRadius=.021;
export function wiring(shell:Shell,metal:T.Material,jacket:T.Material,small:boolean){
  const id=new T.Matrix4(), radial=small?8:12;
  function lead(points:T.Vector3[],radius=.018,tint=0x777986){
    const path=fillet(points,.095,small?4:8);
    shell.add(tubeGeo(path,radius*1.12,radial),jacket,tint,id);
  }
  // Open U section with turned lips, clipped looms and nickel end couplers.
  function channel(a:T.Vector3,b:T.Vector3,vertical=false){
    const dir=b.clone().sub(a), len=dir.length();
    if(len<.01)return;
    const mid=a.clone().lerp(b,.5),yaw=vertical?0:Math.atan2(-dir.z,dir.x);
    const frame=at(mid.x,mid.y,mid.z,0,yaw,vertical?Math.PI/2:0);
    function part(x:number,y:number,z:number,l:number,h:number,w:number,tint:number){
      const p=V(x,y,z).applyMatrix4(frame);
      shell.box(metal,tint,p.x,p.y,p.z,l,h,w,0,yaw,vertical?Math.PI/2:0);
    }
    part(0,-.036,0,len,.014,.19,liner);
    for(const s of [-1,1]){
      part(0,0,s*.092,len,.088,.012,steel);
      part(0,.05,s*.084,len,.012,.022,steel);
    }
    // A folded steel splice plate bridges each long trunk section. The
    // outer bolt heads face the maintenance aisle instead of the cable.
    function fastener(x:number,y:number,z:number,sign:number){
      const a=V(x,y,z).applyMatrix4(frame), b=V(x,y,z+sign*.009).applyMatrix4(frame);
      shell.rod(metal,0xb1bdc5,a,b,.008,6);
    }
    for(const i of [-1,0,1]){
      const off=V(0,0,i).transformDirection(frame).multiplyScalar(.049);
      lead([a.clone().add(off),b.clone().add(off)],.021,i===0?0x805548:0x545765);
    }
    const spans=Math.ceil(len/1.35);
    for(let i=0;i<=spans;i++){
      const x=(i/spans-.5)*(len-.04);
      part(x,.03,0,.037,.014,.19,steel);
      if(!small)for(const sign of [-1,1])part(x,.043,sign*.071,.013,.012,.013,brass);
      if(i>0&&i<spans&&i%3===0)for(const sign of [-1,1]){
        part(x,-.003,sign*.101,.16,.059,.012,0x9aa8b3);
        for(const u of small?[0]:[-.051,.051])fastener(x+u,-.003,sign*.104,sign);
      }
    }
  }
  function joint(p:T.Vector3){
    shell.box(metal,liner,p.x,p.y,p.z,.25,.21,.26);
    shell.box(metal,brass,p.x,p.y+.109,p.z,.22,.012,.23);
    shell.box(metal,steel,p.x,p.y+.12,p.z,.18,.012,.19);
    // Removable underside cover and recessed fasteners, visible from the
    // walkway looking up at the conduit junction.
    shell.box(metal,0xa1afb9,p.x,p.y-.109,p.z,.218,.012,.225);
    for(const dx of [-.082,.082])for(const dz of [-.085,.085]){
      if(small&&Math.sign(dx)!==Math.sign(dz))continue;
      shell.pin(metal,0x394951,p.x+dx,p.y-.12,p.z+dz,"y",.011,.012,6);
    }
  }
  const room=CONTROL_ROOMS[0],rx=(room.x1+room.x2)/2+.08,rz=(room.z1+room.z2)/2+2.32;
  const rear=rearWall+.16, high=14.64, low=6.08;
  const origin=V(rx,TIER_Y+1,rz), bend=V(rx,11.72,rz), tee=V(rear,11.72,rz);
  channel(origin,bend,true);channel(bend,tee);joint(origin);joint(bend);joint(tee);
  channel(tee,V(rear,high,rz),true);joint(V(rear,high,rz));
  const line=(s:number)=>hall.z+s*9.94;
  for(const y of [low,high]){
    channel(V(rear,y,line(-1)),V(rear,y,line(1)));
    for(const sign of [-1,1]){
      const a=V(rear,y,line(sign)), b=V(-31,y,line(sign));
      channel(a,b);joint(a);joint(b);
      if(y===high)channel(a,V(rear,low,a.z),true);
    }
  }
  // Four baffle subs branch from the corresponding side trunk.
  for(let i=LFE;i<HEIGHT;i++){
    const p=HALL[i],s=Math.sign(p.z-hall.z),tap=V(p.x,low,line(s));
    const socket=V(p.x,p.y,hall.z+s*9.73);
    joint(tap);
    channel(tap,V(p.x,p.y,tap.z),true);
    shell.box(metal,liner,p.x,p.y,socket.z,.38,.32,.21);
    shell.pin(metal,brass,p.x,p.y,socket.z+s*.12,"z",.05,.05);
    const drop=.22+.065*(i-LFE);
    lead([V(p.x,p.y,tap.z),V(p.x-.18,p.y-drop,tap.z+s*.16),
      V(p.x+.12,p.y-drop,tap.z+s*.11),V(p.x,p.y,socket.z+s*.16),V(p.x,p.y,p.z)],.019);
  }
  function branch(a:T.Vector3,rearWall:boolean,upper:boolean,side:number){
    const tap=rearWall?V(rear,low,a.z):V(a.x,upper?high:low,line(upper?Math.sign(a.z-hall.z):side));
    joint(tap);
    // Ceiling feeds cross above head height. Only the final drop enters the rail bay.
    const elbow=upper?V(a.x,high,a.z):V(tap.x,a.y,tap.z);
    if(upper)channel(tap,elbow);
    else channel(tap,elbow,true);
    shell.box(metal,steel,elbow.x,elbow.y,elbow.z,.14,.135,.14);
    lead([elbow,a]);
    shell.box(metal,liner,a.x,a.y,a.z,.081,.079,.083);
    shell.pin(metal,brass,a.x,a.y+.041,a.z,"y",.025,.018);
  }
  return {lead,channel,joint,branch,screenFeed:V(-31,low,line(-1))};
}
