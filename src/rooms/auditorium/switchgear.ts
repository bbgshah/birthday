import { sharedPanel } from "../../party-state";
import { Color, LinearFilter, InstancedMesh, Object3D, CylinderGeometry, Mesh, BoxGeometry, TorusGeometry, CanvasTexture, MeshBasicMaterial, PlaneGeometry, type Group } from "three";
import type { Interact } from "../mansion/kit";
import { bays, pumps, returns, rearRacks } from "./plant-route";
import { housePower, type Breaker } from "../mansion/power";
import { merge } from "./gallery-kit";
import { meters, dots } from "./studio/objects";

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

export function buildSwitchgear(parent: Group, interact: Interact) {
  const panel = document.createElement("canvas");
  panel.width = 1024;
  panel.height = 768;
  const c = panel.getContext("2d")!, map = new CanvasTexture(panel);
  const display = new MeshBasicMaterial({ map });
  // One live atlas. Only the visible gallery schedules sampling.
  map.generateMipmaps=false;
  map.minFilter=LinearFilter;
  const page=units.map(()=>0), testing=units.map(()=>false);
  const toggles=new InstancedMesh(new BoxGeometry(.235,.085,.105),new MeshBasicMaterial(),units.length);
  const selectors=new InstancedMesh(new CylinderGeometry(.071,.071,.086,16).rotateX(Math.PI/2),
    new MeshBasicMaterial({color:0x26303c}),units.length);
  const marks=new InstancedMesh(new BoxGeometry(.016,.06,.014),new MeshBasicMaterial({color:0xffd269}),units.length);
  const pilots=new InstancedMesh(new CylinderGeometry(.027,.032,.037,12).rotateX(Math.PI/2),
    new MeshBasicMaterial(),units.length*3);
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
        pilots.setColorAt(i*3+k,tint.setHex(housePower.on(key)||testing[i]?[0xff3922,0xffb929,0x358fff][k]:0x252b32));
      }
      pose.position.set(x-d*.35,closed?1.145:.982,z+d*.678);
      pose.rotation.set(d*(closed?-.35:.35),0,0);
      pose.updateMatrix();
      toggles.setMatrixAt(i,pose.matrix);
      toggles.setColorAt(i,tint.setHex(housePower.on(key)?0x42b78c:closed?0xb9843d:0xa23d31));
      const angle=(page[i]-1)*.95;
      pose.position.set(x-d*.35,1.326,z+d*.547);
      pose.rotation.set(0,0,0);
      pose.updateMatrix();selectors.setMatrixAt(i,pose.matrix);
      pose.rotation.z=angle;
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
  function paintMeters(time:number,peak:number){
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
      c.fillStyle="#09151b";c.fillRect(0,0,256,128);
      c.font="bold 17px monospace";
      c.fillStyle="#dfebe9";c.fillText(name,9,20,235);
      for(let k=0;k<3;k++){
        const x=20+k*31;
        c.fillStyle="#536068";c.beginPath();c.arc(x,41,11,0,Math.PI*2);c.fill();
        c.fillStyle=on||test?["#ff5346","#ffcd38","#59abff"][k]:"#232c32";
        c.beginPath();c.arc(x,41,8,0,Math.PI*2);c.fill();
        if(on||test){c.fillStyle="#fff9";c.fillRect(x-4,36,5,3);}
      }
      c.fillStyle=on||test?"#8ff8c5":"#ffad78";
      c.fillText(test?"LAMP TEST":incoming?"L1 L2 L3":housePower.status(key).toUpperCase(),108,47,140);
      c.font="bold 21px monospace";
      c.fillText(test?"888.8 V    88.8 A":mode===1?
        [0,1,2].map(k=>on?(volts+Math.cos(k*2+time)).toFixed(1):"0.0").join(" "):
        mode===2?(volts*current/1000).toFixed(2)+" kW  "+(on?(50+noise*.04).toFixed(2):"0")+" Hz":
        volts.toFixed(1)+" V  "+current.toFixed(1)+" A",9,77,236);
      c.fillStyle="#1b3741";
      for(let j=0;j<24;j++)c.fillRect(10+j*10,108,1,8);
      for(let k=0;k<3;k++){
        c.strokeStyle=["#f46c5a","#ffce50","#469cff"][k];c.beginPath();
        for(let x=0;x<=232;x+=4)c.lineTo(10+x,94+(on?10*Math.sin(.057*x+time+k*2.094)+noise*Math.sin(x):0));
        c.stroke();
      }
      const level=i===0?Math.sqrt(peak):current/(main||incoming?44:5);
      for(let j=0;j<24;j++){
        c.fillStyle=j<level*24||test?(j>20?"#f95140":j>16?"#fac945":"#5fe8ad"):"#253039";
        c.fillRect(10+j*10,111,7,10);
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
    ink.fillStyle="#ffca47";ink.fillRect(u,v,15,80);
    ink.font="bold 26px monospace";ink.fillText("DB-"+String(i+1).padStart(2,"0")+"   3P+N",u+24,v+31);
    ink.fillStyle="#f1f2ee";ink.font="bold 20px sans-serif";ink.fillText(units[i][0].toUpperCase(),u+23,v+62,223);
    return screen(i,.444,.15,face,x-face*.35,1.99,z+face*.501);
  });
  parent.add(new Mesh(merge(tags),new MeshBasicMaterial({map:new CanvasTexture(labels)})));
  function screen(i:number,w:number,h:number,d:number,x:number,y:number,z:number){
    const g=new PlaneGeometry(w,h),uv=g.getAttribute("uv");
    for(let k=0;k<uv.count;k++)uv.setXY(k,(i%4+uv.getX(k))/4,1-(Math.floor(i/4)+1-uv.getY(k))/6);
    return g.rotateY(d<0?Math.PI:0).translate(x,y,z);
  }
  const screens=bays.map(({x,z,face:d},i)=>{
    const [name,key]=units[i], u=x-d*.35;
    const near=(p:{y:number,z:number})=>p.y<2.7&&(p.z-z)*d>.5;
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
    const near=(p:{y:number,x:number})=>p.y<2.65&&p.x>-36.68;
    interact([.26,1.28,1.76],{x:-36.79,y:.85,z},units[i][0]+" · rear isolator",2.75,near,()=>housePower.toggle(units[i][1]));
    interact([.26,.62,1.2],{x:-36.79,y:1.86,z},"Rear meter "+(j+1),2.75,near,()=>meter(i));
  });
  screens.push(screen(22,.56,.28,-1,.05,1.7,-5.59),screen(23,.91,.41,-1,-3.35,1.59,-4.88));
  const handle=new Mesh(merge([new BoxGeometry(.55,.112,.125).translate(0,0,-.205),
    ...[-.19,.19].map(x=>new BoxGeometry(.066,.086,.23).translate(x,0,-.1))]),
    new MeshBasicMaterial({color:0xe44632}));
  handle.position.set(.05,1.15,-5.58);parent.add(handle);
  function trip(){handle.rotation.x=housePower.on("master") ? .8 : -.8;}
  housePower.listen(trip);trip();
  interact([.77,.83,.45],{x:.05,y:1.14,z:-5.69},"TX-01 main breaker",3,
    p=>p.y<2.7&&p.z< -5.7,()=>housePower.toggle("master"));
  parent.add(new Mesh(merge(screens),display));
  const updateWater=waterPlant(parent,interact);
  let last=-Infinity;
  return (now:number,f:Float32Array,reduce:boolean)=>{
    if(!dirty&&now-last<100)return;
    last=now;
    if(dirty||now-lastMeter>=(reduce?1200:350)){
      let peak=0;
      if(housePower.on("cinemaAV"))for(let i=meters;i<dots;i++)peak=Math.max(peak,f[i]);
      paintMeters(reduce?0:now*.001,peak);
      lastMeter=now;dirty=false;
    }
    updateWater(now,reduce);
  };
}

function waterPlant(root:Group,interact:Interact){
  const canvas=document.createElement("canvas");
  canvas.width=1024; canvas.height=128;
  const ctx=canvas.getContext("2d")!, map=new CanvasTexture(canvas);
  const red=new MeshBasicMaterial({color:0xcb4232}), yellow=new MeshBasicMaterial({color:0xffc833});
  const wheelGeo=merge([new TorusGeometry(.195,.022,8,28),
    ...[0,1,2].map(i=>new BoxGeometry(.39,.017,.024).rotateZ(i*Math.PI/3))]);
  const motors=pumps.map((x,i)=>{
    const wheel=new Mesh(wheelGeo,red);
    wheel.position.set(x+.45,1.26,19.34);
    const mark=new Mesh(new BoxGeometry(.051,.041,.046),yellow);
    mark.position.y=.195;
    wheel.add(mark);
    const rotor=new Mesh(new BoxGeometry(.022,.44,.047),yellow);
    rotor.position.set(x-.97,.59,19.71);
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
  const panels=pumps.map((x,i)=>{
    const g=new PlaneGeometry(.71,.36), uv=g.getAttribute("uv");
    for(let k=0;k<uv.count;k++)uv.setX(k,(i+uv.getX(k))/4);
    return g.rotateY(Math.PI).translate(x-.52,1.44,19.413);
  });
  root.add(new Mesh(merge(panels),new MeshBasicMaterial({map})));
  function refreshWater(){
    const live=housePower.on("powerRoom");
    const count=motors.filter(m=>live&&m.state.run&&m.state.open).length;
    const head=count?1.8+count*.45:0;
    motors.forEach(({state,wheel},i)=>{
      motors[i].active=live&&state.open&&state.run;
      wheel.rotation.z=state.open?0:Math.PI/2;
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
    map.needsUpdate=true;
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
