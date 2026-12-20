import { sharedPanel } from "../../party-state";
import { Mesh, BoxGeometry, TorusGeometry, CanvasTexture, MeshBasicMaterial, PlaneGeometry, type Group } from "three";
import type { Interact } from "../mansion/kit";
import { bays, pumps, returns } from "./plant-route";
import { housePower, breakerTitles, type Breaker } from "../mansion/power";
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
  const testing = units.map(()=>false);
  let refresh: (() => void) | undefined;
  const page = units.map(() => 0);
  function sync() {
    units.forEach(([title, key], i) => {
      const on = housePower.on(key);
      c.save();
      c.translate(i % 4 * 256, Math.floor(i / 4) * 128);
      c.fillStyle = "#412337";
      c.fillRect(0, 0, 256, 128);
      c.fillStyle = "#fff1f7";
      c.font = "bold 18px sans-serif";
      c.fillText(title, 12, 25, 232);
      for (let j = 0; j < 3; j++) {
        c.fillStyle = on || testing[i] ? ["#ff5849","#ffd34f","#56baff"][j] : "#645261";
        c.beginPath();
        c.arc(25 + j * 37, 54, 10, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = on || testing[i] ? "#90fbd0" : "#e4bb80";
      c.fillText(testing[i] ? "TEST" : housePower.status(key), 132, 61, 115);
      c.font = "bold 24px monospace";
      c.fillText(testing[i] ? "888.8   L1 L2 L3" :
        [on ? "230 V    50 Hz" : "0 V     0 Hz", on ? "L1 L2 L3   OK" : "NO OUTPUT", "BUS " + (i + 1) + " / " + key][page[i]], 12, 105, 232);
      c.restore();
    });
    map.needsUpdate = true;
    refresh?.();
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

  function inspect(i: number) {
    const [title, key] = units[i];
    const dialog = document.createElement("dialog");
    dialog.className = "party-dialog house-breakers";
    dialog.innerHTML = '<h2>' + title + '</h2><p>' + breakerTitles[key] +
      '</p><p aria-live="polite"></p><div class="house-breaker-list"><button></button> <button>Cycle meter</button> <button>Test lamps</button><form method="dialog"><button>Close</button></form></div>';
    const [toggle, meter, test] = dialog.querySelectorAll("button");
    refresh = () => {
      toggle.textContent = housePower.state[key] ? "Open breaker" : "Close breaker";
      test.textContent = testing[i] ? "End lamp test" : "Test lamps";
      dialog.querySelector("p[aria-live]")!.textContent = housePower.status(key) + " · " +
        (testing[i] ? "Indicator test" : ["Simulated output " + (housePower.on(key) ? "230 V / 50 Hz" : "0 V / 0 Hz"),
          housePower.on(key) ? "All phases present" : "No phases live", "Bus " + (i + 1) + " / " + key][page[i]]);
    };
    toggle.onclick = () => housePower.toggle(key);
    meter.onclick = () => { page[i] = (page[i] + 1) % 3; testing[i] = false; sync(); };
    test.onclick = () => { testing[i] = !testing[i]; sync(); };
    dialog.onkeydown = e => e.stopPropagation();
    dialog.onclose = () => { refresh = undefined; testing[i] = false; sync(); dialog.remove(); };
    document.body.append(dialog);
    refresh();
    dialog.showModal();
  }

  // Duplicated displays share the same atlas cells and breaker actions.
  const labels=document.createElement("canvas");
  labels.width=1024;labels.height=6*80;
  const ink=labels.getContext("2d")!;
  const tags=bays.map(({x,z,face},i)=>{
    const u=i%4*256,v=Math.floor(i/4)*80;
    ink.fillStyle="#48233b";ink.fillRect(u,v,256,80);
    ink.fillStyle="#ffbad4";ink.fillRect(u,v,15,80);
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
  const screens = bays.map(({x,z,face},i)=>{
    interact([1.55,2.24,.48],{x,y:1.19,z:z+face*.46},units[i][0],2.65,
      p=>p.y<2.65&&(p.z-z)*face>.56,()=>inspect(i));
    return screen(i,.62,.31,face,x-face*.35,1.61,z+face*.524);
  });
  returns.forEach((x,j)=>{
    const i=[0,1,4,7][j];
    screens.push(screen(i,.65,.3,1,x,2,-8.51));
    interact([3,2.22,.82],{x,y:1.12,z:-9.01},units[i][0]+" · patch rack",2.8,
      p=>p.y<2.65&&p.z>-8.5,()=>inspect(i));
  });
  parent.add(new Mesh(merge(screens),display));
  const updateWater=waterPlant(parent,interact);
  const bar=new Mesh(new BoxGeometry(.54,.028,.012),new MeshBasicMaterial({color:0x58e5ad}));
  bar.position.set(bays[0].x+.35,1.369,bays[0].z-.51);
  parent.add(bar);
  let last=-Infinity;
  return (now:number,f:Float32Array,reduce:boolean)=>{
    if(now-last<100)return;
    last=now;
    let peak=0;
    if(housePower.on("cinemaAV"))for(let i=meters;i<dots;i++)peak=Math.max(peak,f[i]);
    bar.scale.x=Math.min(1,Math.sqrt(peak));
    bar.visible=bar.scale.x>.001;
    bar.position.x=bays[0].x+.62-.27*bar.scale.x;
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
