import { sharedPanel } from "../../party-state";
import { CanvasTexture, MeshBasicMaterial, PlaneGeometry, type Group } from "three";
import type { Interact } from "../mansion/kit";
import { within } from "../mansion/layout";
import { housePower, breakerTitles, type Breaker } from "../mansion/power";
import { CONTROL_ROOMS, controlSolid } from "./layout";
import { Batch, boxG, cylG, rboxG } from "./prop";
import type { Kit } from "./kit";

const units: [string, Breaker, "coil" | "rack" | "drive"][] = [
  ["Isolation transformer", "cinemaAV", "coil"],
  ["Step-down transformer", "studio", "coil"],
  ["Servo stabilizer", "auditorium", "drive"],
  ["Line conditioner", "studioStrip", "drive"],
  ["Lift inverter", "lift", "drive"],
  ["Battery bank", "studioCeiling", "rack"],
  ["Online UPS", "powerRoom", "rack"],
  ["Surge protection", "foyer", "rack"],
  ["Lighting contactors", "gallery", "rack"],
  ["Garden distribution", "grounds", "rack"],
  ["Cove regulator", "foyerCove", "drive"],
  ["Kitchen feeder", "kitchen", "coil"],
];

export function buildSwitchgear(parent: Group, interact: Interact, m: Kit["mats"]) {
  const room = CONTROL_ROOMS[1], batch = new Batch();
  const panel = document.createElement("canvas");
  panel.width = 1024;
  panel.height = 384;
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

  // Face into the aisle on three walls. Leave the window, slider and breaker bank clear.
  units.forEach(([title, , kind], i) => {
    const side = i >= 4 && i < 10, rear = i >= 10;
    const x = side ? room.x2 - .39 : rear ? room.x2 - 2.40 + (i - 10) * .89 : room.x1 + .55 + i * .93;
    const z = side ? room.z1 + .55 + (i - 4) * .87 : rear ? room.z2 - .39 : room.z1 + .39;
    const f = batch.frame(x, 0, z, side ? -Math.PI / 2 : rear ? Math.PI : 0);
    const w = side ? .39 : .43, d = side ? .43 : .39;
    controlSolid({x1:x-w,x2:x+w,z1:z-d,z2:z+d});
    interact([2*w, 1.95, 2*d], {x,y:1,z}, title, 2.7,
      p => p.y < 3 && within(room,p.x,p.z), () => inspect(i));
    f.add(boxG(.85,.13,.7), m.dark, [0,.065,0]);
    f.add(rboxG(.82,1.86,.62,.035), m.silver, [0,1.06,0]);
    f.add(boxG(.76,1.76,.04), m.dark, [0,1.06,.32]);
    const g = new PlaneGeometry(.69,.345), uv = g.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, (i % 4 + uv.getX(j))/4, (2 - Math.floor(i/4) + uv.getY(j))/3);
    f.add(g, display, [0,1.65,.345]);
    g.dispose();
    for (const a of [-.26,0,.26]) {
      f.add(cylG(.055,.055,.24,8), m.brass, [a,2.1,0]);
      for (let b = 0; b < 3; b++) f.add(cylG(.083,.068,.036,8),m.dark,[a,2.04+b*.064,0]);
      f.rod([a,2.2,0],[a,3.06,0],.024,m.dark);
      f.add(boxG(.13,.12,.06),m.base,[a,1.32,.36]);
      f.add(boxG(.075,.036,.052),m.silver,[a,1.34,.395]);
    }
    f.add(boxG(.88,.13,.24),m.silver,[0,3.09,0]);
    for (const a of [-.29,.29]) f.rod([a,3.14,0],[a,3.4,0],.015,m.dark);
    if (kind === "coil") {
      for (const a of [-.22,0,.22]) {
        f.add(cylG(.091,.091,.82,10),m.dark,[a,.72,.34]);
        for (let b=0;b<9;b++) f.add(cylG(.102,.102,.063,10),m.brass,[a,.4+b*.08,.34]);
      }
    } else if (kind === "rack") {
      for (let b=0;b<5;b++) {
        f.add(boxG(.68,.145,.07),m.silver,[0,.37+b*.18,.36]);
        f.add(boxG(.36,.052,.04),m.dark,[0,.37+b*.18,.401]);
      }
    } else {
      for (let b=0;b<12;b++) f.add(boxG(.66,.026,.064),m.silver,[0,.32+b*.045,.36]);
      for (const a of [-.19,.19]) f.add(cylG(.109,.123,.07,16),m.brass,[a,1.02,.37],[Math.PI/2,0,0]);
    }
  });
  batch.flush(parent, "Electrical plant");
}
