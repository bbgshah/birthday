import * as T from "three";
import { AUDITORIUM as A, CONTROL_ROOMS,DECK_Y,TIER_Y } from "./layout";
import { decks,flights,stair,north,south,roof } from "./service-route";
import { rails } from "./studio/objects";
import { simple,motionFrame,soft } from "./studio/motion";
import { fixtureFalloff } from "../mansion/fixture-energy";
import { housePower } from "../mansion/power";

export function buildGallery(parent:T.Group){
  const root=new T.Group(),small=simple(),matrix=new T.Matrix4(),temp=new T.Object3D();
  parent.add(root);
  root.name="B • Speaker gallery";
  const steel=new T.MeshBasicMaterial({color:0xffffff});
  const fixtures:T.Vector3[]=[];
  const parts:{m:T.Matrix4;color:number}[]=[];
  const bronze=0xb88a57,graphite=0x303840,nickel=0x818e99;
  function box(x:number,y:number,z:number,w:number,h:number,d:number,color=graphite,angle=0){
    temp.position.set(x,y,z);temp.scale.set(w,h,d);temp.rotation.set(0,0,angle);
    temp.updateMatrix();parts.push({m:temp.matrix.clone(),color});
  }
  function lamp(x:number,y:number,z:number){
    fixtures.push(new T.Vector3(x,y,z));box(x,y,z,.88,.045,.14,0xffe8c0);
  }
  for(const [l,r,t,b,y] of decks){
    const n=Math.ceil((r-l)/1.15),w=(r-l)/n;
    for(let i=0;i<n;i++){
      const x=l+w*(i+.5);
      for(let z=t;z<b;z+=1.15){
        const d=Math.min(1.15,b-z);
        box(x,y-.068,z+d/2,w-.006,.13,d-.006,0x626b71);
      }
    }
  }
  for(const {start,end,low,high,count} of flights){
    const run=(start-end)/count,rise=(high-low)/count;
    for(let i=0;i<count;i++){
      const x=start-run*(i+.5),y=low+rise*(i+1);
      box(x,y-rise/2,stair,run,rise,2);
      box(x+run/2-.02,y,stair,.04,.009,2,bronze);
      if(i%10===0)lamp(x,y+2.4,stair);
      if(i%4===0)for(const side of [-1,1])box(x,y+.52,stair+side*.98,.036,1.06,.036,nickel);
    }
    for(const side of [-1,1])for(const h of [.54,1.08])
      box((start+end)/2,(low+high)/2+h,stair+side*.98,Math.hypot(start-end,high-low),.04,.04,bronze,-Math.atan2(high-low,start-end));
  }
  function guard(l:number,r:number,z:number,y:number){
    for(let x=l;x<=r;x+=1.2)box(x,y+.54,z,.04,1.08,.04,nickel);
    for(const h of [.09,.56,1.08])box((l+r)/2,y+h,z,r-l,.045,.045,bronze);
  }
  guard(-29,-16,north-1,DECK_Y);guard(-14,2,north-1,DECK_Y);
  guard(-29,2,south+1,DECK_Y);guard(-31,-9,south,roof);guard(-31,-9,north,roof);
  for(const z of [north,south])for(let x=-28;x<=2;x+=4)lamp(x,6.12,z);
  for(let z=north;z<south;z+=4){
    lamp(1,6,z);
    for(let x=-32;x<-8;x+=5)lamp(x,15,z);
  }
  lamp(-7,2.7,north);
  // Enclosure isolates the service void from the estate above it.
  for(const z of [stair-1.15,south+1.15])box(-15.5,7,z,36,18,.16);
  for(const x of [-33.45,2.3])box(x,7,4,.14,18,28);
  box(-15.55,15.6,4,36,.16,28);
  box(-15.55,-.28,4,36,.14,28);
  box(A.x,12.01,A.z,29,.03,19);
  const movers=rails.map((rail,i)=>({...rail,i})).filter(r=>r.travel);
  const rack=CONTROL_ROOMS[0],rx=(rack.x1+rack.x2)/2,rz=(rack.z1+rack.z2)/2+2;
  // Ladder tray riser and common feed along the rear bulkhead.
  box(rx,10,rz,.19,2*(10-TIER_Y-1),.26,nickel);
  box((rx-3.9)/2,12.57,rz,-3.9-rx,.09,.22,nickel);
  box(-3.9,12.57,A.z,.21,.08,21,nickel);
  const drivers:T.InstancedMesh[]=[];
  function instances(g:T.BufferGeometry,n:number,color:number){
    const mesh=new T.InstancedMesh(g,new T.MeshStandardMaterial({color,roughness:.55,metalness:.26,emissive:color,emissiveIntensity:.38}),n);
    mesh.frustumCulled=false;root.add(mesh);drivers.push(mesh);return mesh;
  }
  const cube=new T.BoxGeometry(),body=instances(cube,movers.length,0x24272b),shoe=instances(cube,movers.length,bronze);
  const cone=instances(new T.CylinderGeometry(.145,.177,.055,small?8:32),movers.length,0x69737a);
  const segments=small?3:14;
  const wire=instances(new T.CylinderGeometry(.009,.009,1,small?4:8),segments*movers.length,0x995c32);
  // A second bend follows the slack in the flexible lead as the shoe travels.
  const loops=movers.map(({home:p,travel:t,axis})=>{
    const rear=axis==="z",upper=p.y>A.height;
    const h=p.y+(upper?.38:.49);
    for(const offset of [-.12,.12])
      box(p.x+(rear?offset:0),h,p.z+(rear?0:offset),rear?.045:2*t+.44,.065,rear?2*t+.44:.045,nickel);
    const x=rear?p.x:p.x+t,z=rear?p.z+t:p.z;
    box((x-3.9)/2,h,z,Math.abs(-3.9-x),.043,.064,bronze);
    box(-3.9,(h+12.57)/2,z,.055,Math.abs(12.57-h)+.02,.045,bronze);
    const path=new T.CatmullRomCurve3([new T.Vector3(x,h,z),new T.Vector3(),new T.Vector3(),new T.Vector3()]);
    return {path,swing:0,last:p[axis]};
  });
  const batch=new T.InstancedMesh(cube,steel,parts.length),pos=new T.Vector3(),color=new T.Color();
  parts.forEach(({m,color:c},i)=>{
    batch.setMatrixAt(i,m);pos.setFromMatrixPosition(m);
    let energy=.14;
    for(const lamp of fixtures)energy+=fixtureFalloff(pos.distanceTo(lamp),5.6)*3.6;
    batch.setColorAt(i,color.setHex(c).multiplyScalar(Math.min(1.4,energy)));
  });
  root.add(batch);
  const up=new T.Vector3(0,1,0),a=new T.Vector3(),b=new T.Vector3(),dir=new T.Vector3();
  let last=-1;
  return (visible:boolean)=>{
    root.visible=visible;
    if(!visible)return;
    const now=performance.now(),dt=Math.min(.05,(now-last)/1000);
    if(now-last<(small?16:10))return;
    last=now;
    const f=motionFrame(),power=housePower.on("auditorium"),reduce=soft();
    steel.color.setScalar(power?1:.12);
    for(const mesh of drivers)(mesh.material as T.MeshStandardMaterial).emissiveIntensity=power?.38:.04;
    movers.forEach(({i,axis},j)=>{
      const x=f[i*3],y=f[i*3+1],z=f[i*3+2],rear=axis==="z",upper=y>A.height;
      temp.rotation.set(0,0,0);temp.position.set(x,y,z);temp.scale.set(.46,.52,.46);
      temp.updateMatrix();body.setMatrixAt(j,temp.matrix);
      temp.position.y+=upper?.32:.42;temp.scale.set(.36,upper?.13:.32,.36);
      temp.updateMatrix();shoe.setMatrixAt(j,temp.matrix);
      dir.set(rear?-1:0,upper?-1:0,upper||rear?0:Math.sign(A.z-z));
      temp.position.set(x,y,z).addScaledVector(dir,.26);temp.scale.setScalar(1);
      temp.quaternion.setFromUnitVectors(up,dir);temp.updateMatrix();cone.setMatrixAt(j,temp.matrix);
      const loop=loops[j],p=loop.path.points,value=rear?z:x;
      loop.swing=small||reduce?0:Math.max(-.23,Math.min(.23,(loop.swing+value-loop.last)*Math.exp(-dt*4)));
      loop.last=value;
      p[3].set(x,y+.17,z);p[1].lerpVectors(p[0],p[3],.4);p[2].copy(p[3]);
      p[1].y-=upper?.31:.73;p[2].y-=upper?.1:.27;
      p[1][rear?"x":"z"]+=.33+loop.swing;p[2][rear?"x":"z"]+=.33;
      a.copy(p[0]);
      for(let k=0;k<segments;k++){
        if(small)b.copy(p[k===0?1:k===1?2:3]);else loop.path.getPoint((k+1)/segments,b);
        dir.subVectors(b,a);temp.scale.set(1,dir.length()+.003,1);temp.position.lerpVectors(a,b,.5);
        temp.quaternion.setFromUnitVectors(up,dir.normalize());matrix.compose(temp.position,temp.quaternion,temp.scale);
        wire.setMatrixAt(j*segments+k,matrix);a.copy(b);
      }
    });
    for(const mesh of drivers)mesh.instanceMatrix.needsUpdate=true;
  };
}
