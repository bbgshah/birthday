import {plantBox,plantTorus,plantShade,plantFinish,plantDisplay,type PlantReflective} from "./plant-finishes";
import { mainDisconnect, rocker, rotary, pilotLens } from "./breaker-hardware";
import { sharedPanel } from "../../party-state";
import { Color, LinearFilter, InstancedMesh, Object3D, Mesh, BoxGeometry, TorusGeometry, MeshBasicMaterial, PlaneGeometry, type Group } from "three";
import type { Interact } from "../mansion/kit";
import { bays, pumps, returns, rearRacks } from "./plant-route";
import { housePower, type Breaker } from "../mansion/power";
import { merge } from "./gallery-kit";
import { faceAtlas,facePlane,InstrumentHardware } from "./instrument-hardware";
import { meterReadout,pilotTint,meterModes,pumpHead,pressureNeedleAngle } from "./instrument-model.ts";
import { meters, dots } from "./studio/objects";
import {railHealth,signedMillimetres,type RailHealth} from "./studio/rail-health.ts";
import {rendererDiagnostics} from "./studio/motion";

const units: [string, Breaker][] = [
  ["Isolation transformer", "cinemaAV"],
  ["Step-down transformer", "studio"],
  ["Servo stabilizer", "auditorium"],
  ["Line conditioner", "studioStrip"],
  ["Lift inverter", "lift"],
  ["Battery bank", "studioCeiling"],
  ["Plant auxiliaries", "powerRoom"],
  ["Surge protection", "foyer"],
  ["Lighting contactors", "gallery"],
  ["Garden distribution", "grounds"],
  ["Cove regulator", "foyerCove"],
  ["Kitchen feeder", "kitchen"],
  ["West recreation", "westGames"],
  ["West lounge", "westLounge"],
  ["Wet services", "bath"],
  ["East recreation", "eastGames"],
  ["East lounge", "eastLounge"],
  ["Legacy distribution", "L1"],
  ["Garden suite", "L2"],
  ["Silk suite", "L3"],
  ["West suite", "L4"],
  ["East suite", "L5"],
];

export function buildSwitchgear(parent: Group, interact: Interact, compact:boolean, reflections:PlantReflective[]) {
  const panel = document.createElement("canvas");
  panel.width = 1024;
  panel.height = 768;
  const c = panel.getContext("2d")!;
  const atlas=faceAtlas(panel,true),map=atlas.map!;
  const display=plantDisplay(map,compact);atlas.dispose();reflections.push(display);
  // One live atlas. Only the visible gallery schedules sampling.
  map.generateMipmaps=false;
  map.minFilter=LinearFilter;
  const page=units.map(()=>0), testing=units.map(()=>false);
  const toggles=new InstancedMesh(rocker(),new MeshBasicMaterial({vertexColors:true}),units.length);
  const selectors=new InstancedMesh(rotary(),new MeshBasicMaterial({vertexColors:true}),units.length);
  const marks=new InstancedMesh(new BoxGeometry(.016,.06,.014),new MeshBasicMaterial({color:0xffd269}),units.length);
  const pilots=new InstancedMesh(pilotLens(),
    new MeshBasicMaterial({vertexColors:true}),units.length*3);
  parent.add(toggles,selectors,marks,pilots);
  const pose=new Object3D(), tint=new Color();
  function sync(){
    bays.forEach(({x,z,face:d},i)=>{
      const key=units[i][1],closed=housePower.state[key];
      for(let k=0;k<3;k++){
        pose.position.set(x-d*.35+(k-1)*.116,1.861,z+d*.516);
        pose.rotation.set(0,d<0?Math.PI:0,0);
        pose.updateMatrix();
        pilots.setMatrixAt(i*3+k,pose.matrix);
        pilots.setColorAt(i*3+k,tint.setHex(pilotTint(housePower.on(key),testing[i],k)));
      }
      pose.position.set(x-d*.35,closed?1.145:.982,z+d*.678);
      pose.rotation.set(d*(closed?-.35:.35),0,0);
      pose.updateMatrix();
      toggles.setMatrixAt(i,pose.matrix);
      toggles.setColorAt(i,tint.setHex(housePower.on(key)?0x42b78c:closed?0xb9843d:0xa23d31));
      const angle=(page[i]-1)*.95;
      pose.position.set(x-d*.35,1.326,z+d*.547);
      pose.rotation.set(0,0,angle);
      pose.updateMatrix();selectors.setMatrixAt(i,pose.matrix);
      pose.position.x-=Math.sin(angle)*.03;
      pose.position.y+=Math.cos(angle)*.03;
      pose.position.z+=d*.051;
      pose.updateMatrix();marks.setMatrixAt(i,pose.matrix);
    });
    for(const inst of [toggles,selectors,marks,pilots]){
      inst.instanceMatrix.needsUpdate=true;
      inst.computeBoundingSphere();
    }
    toggles.instanceColor!.needsUpdate=pilots.instanceColor!.needsUpdate=true;
    dirty=true;
  }
  let dirty=true,lastMeter=-Infinity;
  function meter(i:number){
    page[i]=(page[i]+1)%3;
    testing[i]=false;
    sync();
  }
  function paintMeters(time:number,peak:number,rail?:RailHealth){
    const live=units.filter(([,key])=>housePower.on(key)).length;
    for(let i=0;i<24;i++){
      const incoming=i===22,main=i===23;
      const [name,key]=units[i]??[incoming?"TX-01   LINE IN":"MAIN   /   HOUSE","master"];
      const on=incoming||housePower.on(key), test=testing[i], mode=page[i]??0;
      const noise=Math.sin(time*2.1+i)*.42+Math.cos(time*5.7)*.17;
      const volts=on?230.5+noise-(incoming?0:live*.041):0;
      const current=on?(incoming||main?live*1.8:1.1+i%5*.73+(i===0?peak*4:0)) : 0;
      c.save();
      c.translate(i%4*256,Math.floor(i/4)*128);
      c.fillStyle="#081217";c.fillRect(0,0,256,128);
      c.fillStyle="#23323b";c.fillRect(0,0,256,23);
      c.fillStyle="#e0ebe9";c.font="bold 16px sans-serif";c.fillText(name,9,17,238);
      c.fillStyle=on||test?"#8ff8c5":"#ffad78";c.font="bold 14px monospace";
      c.fillText(test?"LAMP TEST":incoming?"LINE IN":housePower.status(key).toUpperCase(),9,40,137);
      for(let k=0;k<3;k++){
        const x=184+k*25;
        c.fillStyle="#536068";c.beginPath();c.arc(x,34,8,0,Math.PI*2);c.fill();
        c.fillStyle=on||test?["#ff5346","#ffcd38","#59abff"][k]:"#232c32";
        c.beginPath();c.arc(x,34,6,0,Math.PI*2);c.fill();
      }
      const value=meterReadout(mode,on,Boolean(test),volts,current,time,noise);
      c.fillStyle="#8fa5ac";c.font="bold 11px sans-serif";c.fillText(value.title,9,54);
      c.fillStyle=on||test?"#d4fff0":"#aeb8ba";c.font=mode===1&&!test?"bold 20px monospace":"bold 22px monospace";
      const step=238/value.values.length;
      for(const [j,text] of value.values.entries())c.fillText(text,9+j*step,77,step-4);
      c.fillStyle="#29404a";
      for(let j=0;j<24;j++)c.fillRect(10+j*10,106,1,3);
      for(let k=0;k<3;k++){
        c.strokeStyle=["#f46c5a","#ffce50","#469cff"][k];c.beginPath();
        for(let x=0;x<=232;x+=4)c.lineTo(10+x,93+(on?7*Math.sin(.057*x+time+k*2.094)+noise*Math.sin(x):0));
        c.stroke();
      }
      const level=i===0?Math.sqrt(peak):current/(main||incoming?44:5);
      for(let j=0;j<24;j++){
        c.fillStyle=j<level*24||test?(j>20?"#f95140":j>16?"#fac945":"#5fe8ad"):"#253039";
        c.fillRect(10+j*10,111,7,10);
      }
      // Existing Servo stabilizer display gains a read-only model footer
      // only during runtime sampling. It is not an electric sensor claim.
      if(i===2&&rail){
        c.fillStyle="#081217";c.fillRect(0,82,256,46);
        c.fillStyle="#9fcac2";c.font="bold 11px monospace";
        c.fillText("RAIL MODEL "+rail.link+" · "+(rail.moving??"—")+"/"+rail.drives+" MOVE",9,95,238);
        c.fillStyle="#f0d49e";c.font="bold 11px monospace";
        const r=rail.worst;
        c.fillText(r?r.name+" CMD "+signedMillimetres(r.commandOffset)+" ACT "+signedMillimetres(r.observedOffset)+" MM":"SETPOINT / ACTUAL NOT LIVE",9,110,238);
        c.fillStyle="#97b5bf";c.fillText(r?"MAX Δ "+Math.round(r.error*1000)+" MM  |  CMD LIMIT "+rail.limited:"NO MEASURED SENSOR DATA",9,123,238);
      }
      c.restore();
    }
    map.needsUpdate=true;
  }
  units.forEach((_,i)=>{
    sharedPanel("cabinet:"+i,()=>({page:page[i],test:testing[i]}),value=>{
      if(!Number.isInteger(value.page)||value.page<0||value.page>2||typeof value.test!=="boolean")return;
      if(page[i]===value.page && testing[i]===value.test)return;
      page[i]=value.page;
      testing[i]=value.test;
      sync();
    });
  });
  housePower.listen(sync);
  sync();

  // Duplicated displays share the same atlas cells and breaker actions.
  const labels=document.createElement("canvas");
  labels.width=1024;labels.height=6*80;
  const ink=labels.getContext("2d")!;
  const tags=bays.map(({x,z,face},i)=>{
    const u=i%4*256,v=Math.floor(i/4)*80;
    ink.fillStyle="#182127";ink.fillRect(u,v,256,80);
    ink.fillStyle="#ffca47";ink.fillRect(u,v,10,80);
    ink.fillStyle="#d5a54d";ink.font="bold 24px monospace";ink.fillText("DB-"+String(i+1).padStart(2,"0")+"  /  3P+N",u+18,v+31,230);
    ink.fillStyle="#f1f2ee";ink.font="bold 20px sans-serif";ink.fillText(units[i][0].toUpperCase(),u+18,v+62,230);
    return facePlane(i,.49,.15,4,6,256,80).rotateY(face<0?Math.PI:0).translate(x-face*.35,1.99,z+face*.501);
  });
  parent.add(new Mesh(merge(tags),faceAtlas(labels)));
  const hardware=new InstrumentHardware();
  const legends=document.createElement("canvas");legends.width=512;legends.height=256;
  const legendInk=legends.getContext("2d")!;
  const captions=["I / ON","O / OFF",...meterModes,"L1","L2","L3","ISOLATOR","LOCK OUT","RUN / STOP","VALVE"];
  const legendPlanes:PlaneGeometry[]=[];
  for(const [i,text] of captions.entries()){
    const x=i%4*128,y=Math.floor(i/4)*64;
    legendInk.fillStyle="#242b32";legendInk.fillRect(x,y,128,64);
    legendInk.fillStyle="#ede7d9";legendInk.font="bold 24px sans-serif";legendInk.textAlign="center";
    legendInk.fillText(text,x+64,y+39,118);
  }
  function legend(i:number,w:number,h:number,d:number,x:number,y:number,z:number){
    legendPlanes.push(facePlane(i,w,h,4,4,128,64).rotateY(d<0?Math.PI:0).translate(x,y,z));
  }
  function screen(i:number,w:number,h:number,d:number,x:number,y:number,z:number){
    // Meters on the rear rack are reoriented below, so do not frame the
    // origin placeholder geometry for that special installation.
    if(x||y||z)hardware.frame(w,h,x,y,z,d<0?Math.PI:0);
    return facePlane(i,w,h,4,6,256,128).rotateY(d<0?Math.PI:0).translate(x,y,z);
  }
  const screens=bays.map(({x,z,face:d},i)=>{
    const [name,key]=units[i], u=x-d*.35;
    const near=(p:{y:number,z:number})=>p.y<2.7&&(p.z-z)*d>.5;
    const ry=d<0?Math.PI:0;
    for(let k=0;k<3;k++){
      const px=u+(k-1)*.116;
      hardware.collar(.037,px,1.861,z+d*.511,ry);
      legend(5+k,.075,.036,d,px,1.805,z+d*.535);
    }
    legend(0,.12,.048,d,u-d*.17,1.145,z+d*.629);
    legend(1,.12,.048,d,u-d*.17,.982,z+d*.629);
    legend(8,.235,.052,d,u,.815,z+d*.573);
    for(let k=0;k<3;k++){
      const angle=(k-1)*.95;
      legend(2+k,.111,.043,d,u-Math.sin(angle)*.157,1.326+Math.cos(angle)*.085,z+d*.562);
    }
    if(i>=2)interact([.63,1.96,.18],{x:x+d*.38,y:1.24,z:z+d*.54},name+" · DIN bank",2.75,near,()=>housePower.toggle(key));
    interact([.62,.52,.24],{x:u,y:1.02,z:z+d*.62},name,2.75,near,()=>housePower.toggle(key));
    interact([.64,.5,.16],{x:u,y:1.55,z:z+d*.53},name+" · meter",2.75,near,()=>meter(i));
    interact([.59,.28,.14],{x:u,y:1.99,z:z+d*.51},name+" · lamps",2.75,near,()=>{
      testing[i]=!testing[i];sync();
    });
    return screen(i,.62,.31,d,u,1.61,z+d*.524);
  });
  returns.forEach((x,j)=>{
    const i=[0,1,4,7][j];
    screens.push(screen(i,.65,.3,1,x,2,-8.51));
    const near=(p:{y:number,z:number})=>p.y<2.65&&p.z>-8.5;
    interact([3,1.65,.86],{x,y:.93,z:-9.01},units[i][0]+" · patch rack",2.8,near,()=>housePower.toggle(units[i][1]));
    interact([1,.53,.2],{x,y:2,z:-8.53},"Rack meter "+(j+1),2.8,near,()=>meter(i));
  });
  rearRacks.forEach((z,j)=>{
    const i=[0,1,2,3,4,5,6,8][j];
    screens.push(screen(i,.81,.41,1,0,0,0).rotateY(Math.PI/2).translate(-36.72,1.86,z));
    hardware.frame(.81,.41,-36.72,1.86,z,Math.PI/2);
    const near=(p:{y:number,x:number})=>p.y<2.65&&p.x>-36.68;
    interact([.26,1.28,1.76],{x:-36.79,y:.85,z},units[i][0]+" · rear isolator",2.75,near,()=>housePower.toggle(units[i][1]));
    interact([.26,.62,1.2],{x:-36.79,y:1.86,z},"Rear meter "+(j+1),2.75,near,()=>meter(i));
  });
  screens.push(screen(22,.56,.28,-1,.05,1.7,-5.59),screen(23,.91,.41,-1,-3.35,1.59,-4.88));
  const handle=mainDisconnect(parent);
  function trip(){handle.rotation.x=housePower.on("master") ? .8 : -.8;}
  housePower.listen(trip);trip();
  interact([.77,.83,.45],{x:.05,y:1.14,z:-5.69},"TX-01 main breaker",3,
    p=>p.y<2.7&&p.z< -5.7,()=>housePower.toggle("master"));
  legend(9,.30,.08,-1,.05,.745,-5.62);
  for(const x of pumps){
    legend(10,.17,.032,-1,x-.52+.18,1.172,19.399);
    legend(11,.15,.032,-1,x-.52-.18,1.172,19.399);
  }
  parent.add(new Mesh(merge(screens),display));
  parent.add(new Mesh(merge(legendPlanes),faceAtlas(legends)));
  const updateWater=waterPlant(parent,interact,hardware,compact,reflections);
  hardware.flush(parent);
  let last=-Infinity;
  return (now:number,f:Float32Array,reduce:boolean)=>{
    if(!dirty&&now-last<100)return;
    last=now;
    if(dirty||now-lastMeter>=(reduce?1200:350)){
      let peak=0;
      if(housePower.on("cinemaAV"))for(let i=meters;i<dots;i++)peak=Math.max(peak,f[i]);
      paintMeters(reduce?0:now*.001,peak,railHealth(f,rendererDiagnostics()));
      lastMeter=now;dirty=false;
    }
    updateWater(now,reduce);
  };
}

function waterPlant(root:Group,interact:Interact,hardware:InstrumentHardware,compact:boolean,reflections:PlantReflective[]){
  const canvas=document.createElement("canvas");
  canvas.width=1024; canvas.height=128;
  const ctx=canvas.getContext("2d")!, atlas=faceAtlas(canvas,true),map=atlas.map!;
  const display=plantDisplay(map,compact);atlas.dispose();
  const red=plantFinish("enamel",compact),yellow=new MeshBasicMaterial({color:0xffc833});
  const fanMaterial=plantFinish("machined",compact);
  reflections.push(display,red,fanMaterial);
  const wheelParts=[plantTorus(new TorusGeometry(.195,.023,10,32),.24),
    ...[0,1,2,3].map(i=>plantBox(new BoxGeometry(.175,.024,.025),.24,false).translate(.09,0,0).rotateZ(i*Math.PI/2))];
  const wheelGeo=merge(wheelParts.map(plantShade));for(const g of wheelParts)g.dispose();
  // The rotor now sits behind the open physical fan grille, not deep
  // inside the motor. Five restrained steel blades rotate around its axis.
  const fanParts=Array.from({length:5},(_,i)=>plantBox(new BoxGeometry(.007,.185,.055),.13,true)
    .translate(0,.103,.025).rotateX(i*Math.PI*2/5));
  const fanGeo=merge(fanParts.map(plantShade));for(const g of fanParts)g.dispose();
  const gaugeNeedles=new InstancedMesh(new BoxGeometry(.005,.065,.004).translate(0,.031,0),new MeshBasicMaterial({color:0xb93530}),pumps.length);
  gaugeNeedles.name="Plant analogue pressure needles";root.add(gaugeNeedles);
  const motors=pumps.map((x,i)=>{
    const wheel=new Mesh(wheelGeo,red);
    wheel.name="Isolation handwheel "+(i+1);wheel.position.set(x+.45,1.26,19.34);
    const mark=new Mesh(new BoxGeometry(.051,.041,.046),yellow);
    mark.position.y=.195;
    wheel.add(mark);
    const rotor=new Mesh(fanGeo,fanMaterial);
    rotor.name="Motor fan "+(i+1);rotor.position.set(x-1.101,.59,19.71);
    root.add(wheel,rotor);
    const state={run:i%2===0,open:true};
    const near=(p:{y:number,z:number})=>p.y<2.7&&p.z<19.4;
    interact([.54,.54,.26],{x:x+.45,y:1.26,z:19.34},"Isolation valve "+(i+1),2.6,near,()=>{
      state.open=!state.open;
      refreshWater();
    });
    interact([1.42,1.64,.79],{x:x-.51,y:1,z:19.65},"Circulation pump "+(i+1),2.6,near,()=>{
      state.run=!state.run;
      refreshWater();
    });
    return {state,wheel,rotor,active:false};
  });
  // Paired visible state indicators share the exact pump/valve state and
  // update only on the existing refreshWater event, never on animation frames.
  const pumpPilots=new InstancedMesh(pilotLens().scale(.65,.65,.65),new MeshBasicMaterial({vertexColors:true}),pumps.length*2);
  const pose=new Object3D(),tint=new Color();
  pumps.forEach((x,i)=>{
    for(let k=0;k<2;k++){
      const px=x-.52+(k===0?.18:-.18);
      hardware.collar(.025,px,1.214,19.413,Math.PI);
      pose.position.set(px,1.214,19.402);pose.rotation.y=Math.PI;pose.updateMatrix();
      pumpPilots.setMatrixAt(i*2+k,pose.matrix);
    }
  });
  pumpPilots.instanceMatrix.needsUpdate=true;pumpPilots.computeBoundingSphere();root.add(pumpPilots);
  const panels=pumps.map((x,i)=>{
    hardware.frame(.71,.36,x-.52,1.44,19.413,Math.PI);
    return facePlane(i,.71,.36,4,1,256,128).rotateY(Math.PI).translate(x-.52,1.44,19.413);
  });
  root.add(new Mesh(merge(panels),display));
  function refreshWater(){
    const live=housePower.on("powerRoom");
    const count=motors.filter(m=>live&&m.state.run&&m.state.open).length;
    const head=pumpHead(count);
    motors.forEach(({state,wheel},i)=>{
      motors[i].active=live&&state.open&&state.run;
      wheel.rotation.z=state.open?0:Math.PI/2;
      pose.position.set(pumps[i]+.45,1.68,19.385);
      pose.rotation.set(0,0,pressureNeedleAngle(head));pose.updateMatrix();
      gaugeNeedles.setMatrixAt(i,pose.matrix);
      pumpPilots.setColorAt(i*2,tint.setHex(motors[i].active?0x59dfa5:live?0xc95c39:0x252b32));
      pumpPilots.setColorAt(i*2+1,tint.setHex(live?(state.open?0xe8b64c:0xb46137):0x252b32));
      ctx.save();
      ctx.translate(i*256,0);
      ctx.fillStyle="#10191e";ctx.fillRect(0,0,256,128);
      ctx.fillStyle=motors[i].active?"#8af8ce":"#ffb257";
      ctx.font="bold 21px monospace";
      ctx.fillText("P-0"+(i+1)+"  "+(!live?"NO POWER":!state.open?"ISOLATED":state.run?"RUN":"STOP"),12,30);
      ctx.fillText((motors[i].active?84-4*count:0)+" L/min   "+head.toFixed(1)+" bar",12,71);
      ctx.fillText("VALVE "+(state.open?"OPEN":"CLOSED"),12,110);
      ctx.restore();
    });
    map.needsUpdate=true;pumpPilots.instanceColor!.needsUpdate=true;
    gaugeNeedles.instanceMatrix.needsUpdate=true;gaugeNeedles.computeBoundingSphere();
  }
  motors.forEach(({state},i)=>sharedPanel("cabinet:pump"+i,()=>({...state}),v=>{
    if(typeof v.run!=="boolean"||typeof v.open!=="boolean")return;
    state.run=v.run;state.open=v.open;refreshWater();
  }));
  housePower.listen(refreshWater);
  refreshWater();
  return (now:number,reduce:boolean)=>{
    if(!reduce)for(const m of motors)if(m.active)m.rotor.rotation.x=now*.008;
  };
}
