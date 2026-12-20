import { Matrix4,Vector3,type Material } from "three";
import { fillet,tubeGeo,type Shell } from "./gallery-kit";
import type { Box } from "./gallery-light";
import { lane,returnLevels,returnTray } from "./tray-route";
import { rearRacks } from "./plant-route";

const zinc=0xe4c1ce,gun=0x6f405a,core=0x2e1527,cu=0xe59472;
const jackets=[0xd9538b,0xed7db3,0x1c5598,core,core,0xf1b91e,0x36935a,core,0xd6dce0,0x2674ce];
const V=(x:number,y:number,z:number)=>new Vector3(x,y,z);

export function distribution(s:Shell,steel:Material,hardware:Material,insulator:Material,light:Material,small:boolean,blocks:Box[]){
  const box=s.box.bind(s),pin=s.pin.bind(s),id=new Matrix4();
  function cable(color:number,r:number,path:Vector3[],bend=.24,m=insulator){
    s.add(tubeGeo(fillet(path,bend,small?4:8),r,small?6:10),m,color,id);
  }
  // Return bundles run behind the stair foot, then sweep up into the
  // riser across the outer wall. Three tray elevations, independent bends.
  for(const d of [-1,1]){
    const z=5.5+15.19*d;
    const start=d<0?-5.61:-7.56;
    // Terminate the secondary feeders below the ladder instead of
    // crossing the main conductors at their first elbow.
    box(hardware,0xb0bdc8,1.21,2.743,5.5+d*10.73,1.03,.264,.956);
    box(hardware,0xdde6ef,1.21,2.743,5.5+d*11.21,.92,.196,.038);
    for(let k=0;k<7;k++){
      const x=start+.137*(6-k);
      box(hardware,0xb0bdc8,x,.039,z-d*.47,.13,.084,.29);
      pin(hardware,0xdde6ef,x,.127,z-d*.47,"y",.057,.102);
      const y=1.02+k*.112;
      const end=1.543-k*.113;
      pin(hardware,0xdde6ef,end,2.74,5.5+d*11.24,"z",.055,.092);
      cable(core,.045,[V(x,.155,z-d*.47),V(x,y,z-d*.47),V(end,y,z-d*.47),
        V(end,2.74,z-d*.47),V(end,2.74,5.5+d*11.19)],.26);
      for(const u of [x+.85,.51])pin(hardware,0xdde6ef,u,y,z-d*.47,"x",.054,.126);
      pin(insulator,jackets[k],x,.27,z-d*.47,"y",.05,.067);
    }
    for(const y of [.45,2.12,2.47]){
      for(let k=0;k<7;k++){
        const a=z-d*(.14+k*.069);
        cable(jackets[k],.03,[V(start+.98,y,a),V(2.45+k*.067,y,a),V(2.45+k*.067,y,z-d*1.53)],.25);
      }
      box(hardware,0xb0bdc8,start+1,y,z-d*.35,.16,.29,.66);
      for(const a of [.09,.62])box(hardware,0xdde6ef,(start+3.44)/2,y,z-d*a,1.44-start,.092,.04);
    }
    for(let x=start+1.05;x<2.6;x+=.9){
      box(hardware,0xb0bdc8,x,1.38,z-d*.088,.072,2.74,.11);
      for(const y of [.39,.934,2.06,2.41]){
        box(hardware,0xdde6ef,x,y,z-d*.36,.063,.052,.68);
        pin(hardware,0xdde6ef,x,y+.09,z-d*.156,"z",.03,.04,6);
      }
      box(hardware,0xdde6ef,x,1.34,z-d*.548,.054,.92,.045);
    }
    box(hardware,0xb0bdc8,2.65,1.44,z-d*1.55,.62,2.88,.22);
    box(hardware,0xdde6ef,2.65,2.8,z-d*1.65,.79,.19,.15);
    for(let k=0;k<5;k++){
      const x=start+1.28+k*.18;
      box(steel,cu,x,1.36,z-d*.19,.09,1.5,.04);
      for(const y of [.74,1.98])pin(hardware,0xdde6ef,x,y,z-d*.23,"z",.026,.06,6);
    }
    for(const x of [-3.55,.23]){
      box(hardware,0xb0bdc8,x,2.86,z-d*.39,1.64,.11,.76);
      box(light,0xffffff,x,2.79,z-d*.63,1.53,.035,.17);
      s.lamp(x,2.74,z-d*.78);
    }
  }
  // Cooling return climbs to the upper service pipe, clear of both flights.
  for(const sign of [-1,1]){
    const y=sign>0?1.86:.47, x=-8.55+sign*.19;
    const color=sign>0?0xad3a34:0x3b7099;
    cable(color,.066,[V(x,y,20.22),V(x,y,19.74),V(x,6.63,19.74),V(x,6.63,18.18+sign*.075)],.19,steel);
    for(let k=1;k<=5;k++){
      box(steel,gun,x,k+.45,20.25,.077,.082,1);
      pin(steel,zinc,x,k+.45,19.74,"y",.083,.103);
    }
  }
  // Three laminated cores, twin yokes, insulated taps and bolted copper bus bars.
  blocks.push([-2.46,.6,0,2.54,-5.69,-4.28]);
  box(steel,gun,-.93,.1,-4.98,3.05,.21,1.36);
  box(steel,gun,-.93,1.3,-4.34,3,2.38,.12);
  for(const x of [-2.39,-.38,.48]){
    for(const z of [-4.43,-5.55])box(hardware,zinc,x,1.34,z,.074,2.42,.074);
    for(const y of [.26,2.49])box(hardware,zinc,x,y,-4.99,.095,.094,1.22);
  }
  for(const y of [.4,1.92])box(steel,gun,-1.39,y,-4.97,1.95,.21,.45);
  for(let i=0;i<3;i++){
    const x=-2+i*.61;
    box(steel,core,x,1.17,-4.97,.28,1.45,.29);
    pin(insulator,0x813e24,x,1.17,-4.97,"y",.248,1.19,24);
    for(let j=0;j<24;j++)pin(hardware,cu,x,.61+j*.049,-4.97,"y",.26,.039,small?20:32);
    for(const y of [.54,1.8])pin(hardware,zinc,x,y,-4.97,"y",.285,.072,16);
    const y=2.08+i*.135;
    box(hardware,cu,-1.1,y,-5.5,2.4,.08,.035);
    for(let k=0;k<7;k++)pin(hardware,zinc,-2.22+k*.36,y,-5.54,"z",.027,.061,6);
    cable(core,.054,[V(-3.19+i*.21,.46,-4.67),V(-3.19+i*.21,.46,-5.54),V(x,.46,-5.54),V(x,.46,-5.12)],.16);
    cable(core,.045,[V(x,1.8,-5.12),V(x,y,-5.12),V(x,y,-5.5)],.12);
    cable([0xda4430,0xffc126,0x3684d9][i],.036,[V(.06,y,-5.5),V(.06,y,-4.85+i*.12),V(.06,2.83,-4.85+i*.12),V(.06,2.83,-5.2)]);
    pin(hardware,zinc,x,.46,-5.54,"x",.063,.081);
  }
  box(steel,gun,.05,1.27,-5.14,.79,1.87,.72);
  box(insulator,core,.05,1.23,-5.52,.65,1.6,.07);
  for(const x of [-.21,.31])for(const y of [.54,1.9])pin(hardware,zinc,x,y,-5.57,"z",.023,.035,6);

  // Terminate each lane in a ferrule seated in a recessed wall plate.
  // The wall is continuous behind the dark gasket, including in compact mode.
  function plate(wall:number,h:number,z:number,pitch:number,pipes=false){
    const sign=wall<0?1:-1, x=wall+sign*.087;
    box(hardware,0xdde6ef,x,h,z,.15,pipes?.32:.245,.86);
    box(insulator,core,x+sign*.083,h,z,.024,pipes?.23:.145,.72);
    for(const side of [-1,1])pin(hardware,0xb0bdc8,x+sign*.088,h,z+side*.397,"x",.019,.042,6);
    for(let i=0;i<(pipes?2:10);i++){
      const a=z+pitch*(i-(pipes?.5:4.5));
      pin(hardware,0xdde6ef,x+sign*.114,h,a,"x",pipes?.073:pitch*.487,.071,small?6:10);
      pin(insulator,core,x+sign*.155,h,a,"x",pipes?.065:pitch*.463,.019,small?6:10);
    }
  }
  // Each overhead bank has its own wall sleeves. No drops through the
  // switchback landings, and no duplicate risers at the lift corner.
  for(const d of [-1,1]){
    const z=5.5+d*12.87;
    for(const h of [6.94,14.46]){
      for(const wall of [-38.15,3.93]){
        plate(wall,h,z,.053);
        plate(wall,h-.31,z-d*.12,.15,true);
      }
      for(let j=0;j<10;j++)
        pin(insulator,jackets[j],-17.11,h,z+(j-4.5)*.053,"x",.024,41.68,small?6:10);
      for(const side of [-1,1]){
        for(const y of [h-.036,h+.103])box(hardware,0xdde6ef,-17.11,y,z+side*.29,41.72,.024,.022);
        pin(steel,side>0?0xb93529:0x46799a,-17.11,h-.31,z+d*(-.12+side*.075),"x",.061,41.68,small?8:12);
      }
      for(let j=0;j<67;j++){
        const x=-37.6+j*.62;
        box(hardware,0xdde6ef,x,h-.047,z,.028,.022,.601);
        for(const side of [-1,1])box(hardware,0xdde6ef,x,h+.035,z+side*.29,.024,.16,.024);
        if(j%4)continue;
        box(hardware,0xb0bdc8,x,h-.091,z,.074,.067,.63);
        box(insulator,core,x,h+.03,z,.052,.022,.53);
        for(const side of [-1,1])pin(hardware,0xdde6ef,x,h-.31,z+d*(-.12+side*.075),"x",.073,.08,10);
        box(hardware,0xdde6ef,x,h-.2,z-d*.12,.044,.19,.38);
        const top=h>10?15.5:7.98;
        pin(hardware,0xdde6ef,x,(top+h)/2,z-d*.31,"y",.016,top-h+.18);
        if(h<10)box(hardware,0xb0bdc8,x,7.95,z-d*.58,.09,.064,.65);
      }
    }
    for(let x=-36;x<=-32;x+=2){
      const a=d<0?-6.36:18.07;
      box(hardware,0xb0bdc8,x,2.72,a,1.32,.09,.22);
      box(light,0xffffff,x,2.66,a,1.23,.04,.18);
      s.lamp(x,2.58,a);
    }
  }
  // A three-way gland box taps each lane of the continuous vertical feeder.
  const [rx,rz]=returnTray[2];
  for(const h of returnLevels){
    plate(-38.15,h,returnTray[0][1],.058);
    box(hardware,zinc,rx,h,rz,.76,.31,.33);
    box(insulator,core,rx,h,rz-.168,.69,.117,.026);
    for(const sign of [-1,1]){
      box(hardware,0xdde6ef,rx,h+sign*.154,rz,.79,.026,.36);
      pin(hardware,gun,rx+.386,h,rz+sign*.105,"x",.024,.022,6);
    }
    for(let j=0;j<10;j++){
      const offset=(j-4.5)*.058;
      const route=lane(returnTray,offset,.555,small?7:12);
      pin(hardware,zinc,rx-offset,h,rz-.192,"z",.028,.057,8);
      for(const sign of [-1,1])pin(hardware,gun,rx-offset,h+sign*.185,rz,"y",.028,.05,8);
      s.add(tubeGeo(route.map(([x,z])=>V(x,h,z)),.024,small?6:9),insulator,jackets[j],id);
    }
    for(const side of [-1,1]){
      const route=lane(returnTray,side*.324,.555,8);
      s.add(tubeGeo(route.map(([x,z])=>V(x,h-.018,z)),.022,6),hardware,0xdde6ef,id);
    }
  }
  // Only the lowest and highest trays share the vertical sweep.
  plate(-38.15,14.89,-6.19,.058);
  for(let j=0;j<10;j++){
    const offset=(j-4.5)*.058, x=-37.15-offset;
    const steps=small?7:12;
    const top=lane(returnTray,offset,.555,steps).slice(0,steps+2).reverse();
    const rising=fillet([V(x,2.76,-8.35),V(x,2.76,7.58),V(x,14.89,7.58),V(x,14.89,5.4)],.49,small?7:12);
    s.add(tubeGeo(rising.concat(top.map(([a,b])=>V(a,14.89,b))),.024,small?6:9),insulator,jackets[j],id);
  }
  for(const h of [2.76,...returnLevels,14.89]){
    const start=h===2.76?-8.35:-5.63, end=returnLevels.includes(h)?rz-.24:7.09;
    if(!returnLevels.includes(h))for(const x of [-37.48,-36.82])
      box(hardware,0xdde6ef,x,h,(start+end)/2,.036,.088,end-start);
    for(let z=start;z<=end;z+=.72){
      box(hardware,0xdde6ef,-37.15,h-.056,z,.71,.042,.053);
      box(hardware,0xb0bdc8,-37.61,h-.102,z,1.06,.054,.059);
    }
  }
  for(let y=3.32;y<14.4;y+=1.18){
    if(returnLevels.some(h=>Math.abs(h-y)<.25))continue;
    box(hardware,0xdde6ef,-37.15,y,7.631,.72,.065,.042);
    box(hardware,0xb0bdc8,-37.53,y,7.68,1.23,.072,.056);
  }
  rearRacks.forEach((z,i)=>{
    const x=-37.42;
    blocks.push([-37.97,-36.86,0,2.35,z-.95,z+.95]);
    box(steel,gun,x,1.17,z,1.06,2.34,1.95);
    box(insulator,core,-36.88,1.2,z,.05,2.11,1.78);
    for(const side of [-1,1])box(steel,zinc,-36.82,1.18,z+side*.91,.102,2.32,.064);
    for(let k=0;k<7;k++){
      const y=.28+k*.286;
      box(steel,zinc,-36.825,y,z,.09,.036,1.73);
      for(const side of [-1,1]){
        box(steel,gun,-36.81,y+.128,z+side*.64,.08,.174,.38);
        for(let n=0;n<4;n++)box(insulator,core,-36.762,y+.075+n*.035,z+side*.64,.018,.016,.316);
      }
      if(k<4)for(let j=0;j<6;j++){
        const a=z+(j-2.5)*.119;
        pin(steel,cu,-36.811,y+.12,a,"x",.039,.116,8);
        cable(jackets[(i+j)%10],.019,[V(-36.8,y+.12,a),V(-36.71,y+.12,a),V(-36.71,y+.041,a),V(-36.71,y+.041,z+.53),V(-36.84,y+.041,z+.53)],.035);
      }
    }
    // A covered tap box spans the terminal row, including the isolated south rack.
    box(hardware,0xb0bdc8,-37.15,2.765,z,.82,.258,1.76);
    box(hardware,0xdde6ef,-37.15,2.647,z,.85,.045,1.81);
    for(const side of [-1,1])box(hardware,0xdde6ef,-37.15,2.52,z+side*.82,.061,.37,.061);
    for(let j=0;j<10;j++){
      const a=z+(j-4.5)*.14;
      pin(hardware,0xdde6ef,x,2.38,a,"y",.046,.088);
      pin(hardware,0xdde6ef,-37.04,2.61,a,"y",.042,.065);
      cable(jackets[j],.027,[V(x,2.38,a),V(x,2.515,a),V(-37.04,2.515,a),V(-37.04,2.68,a)],.09);
    }
    if(i%2===0){
      box(steel,gun,-35.91,2.64,z,.16,.085,1.54);
      box(light,0xffffff,-35.91,2.58,z,.13,.045,1.48);
      box(steel,zinc,-36.53,2.69,z,1.3,.053,.07);
      s.lamp(-35.91,2.49,z);
    }
  });
}
