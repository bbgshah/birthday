import { emitAction, partyAction } from "../../party-state";
import * as THREE from "three";
import { PIANO } from "./layout";
import { frequency, keyboard, NOTES } from "./piano-notes";
import { pm, rboxG } from "./prop";

function keybed(parent: THREE.Group) {
  const actions = new Map<number, (down: boolean) => void>();
  const pitch = 1.22 / 52;
  for (const black of [false, true]) {
    const list = keyboard(21,108).filter(k => k.black === black);
    const length = black ? .144 : .25;
    const mesh = new THREE.InstancedMesh(
      rboxG(length,.025,pitch * (black ? .58 : .95),.0015),
      black ? pm().gloss : pm().ivory, list.length);
    mesh.name = black ? "Ebony keys" : "Ivory keys";
    mesh.position.set(PIANO.x + 1.05, .687 + (black ? .024 : 0), PIANO.z);
    const matrix = new THREE.Matrix4();
    list.forEach(({note,position}, i) => {
      const move = (down: boolean) => {
        const angle = down ? -.045 : 0;
        matrix.makeRotationZ(angle).setPosition(length/2, length/2 * Math.sin(angle), (.5 - position/52) * 1.22);
        mesh.setMatrixAt(i,matrix);
        mesh.instanceMatrix.needsUpdate = true;
      };
      actions.set(note, move);
      move(false);
    });
    parent.add(mesh);
  }
  return (note: number, down: boolean) => actions.get(note)?.(down);
}

// Two slightly detuned strings and a short, brighter hammer attack.
function instrument(ctx: AudioContext) {
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -15;
  out.ratio.value = 8;
  out.connect(ctx.destination);
  const wave = ctx.createPeriodicWave(new Float32Array(10),
    Float32Array.from([0,1,.47,.25,.12,.06,.1,.035,.04,.02]));
  const voices = new Map<number, () => void>();
  function release(note: number) {
    voices.get(note)?.();
    voices.delete(note);
  }
  function strike(note: number, velocity: number) {
    release(note);
    if (voices.size >= 20) release(voices.keys().next().value!);
    const now = ctx.currentTime, hz = frequency(note);
    const env = ctx.createGain(), tone = ctx.createBiquadFilter();
    tone.frequency.setValueAtTime(Math.min(16000, hz * 9 + 1800 * velocity),now);
    tone.frequency.exponentialRampToValueAtTime(hz * 1.7 + 320,now + .32);
    tone.connect(env).connect(out);
    env.gain.setValueAtTime(0,now);
    env.gain.linearRampToValueAtTime(.095 * velocity,now + .005);
    env.gain.exponentialRampToValueAtTime(.047 * velocity, now + .18);
    const end = now + 10 - note * .07;
    env.gain.exponentialRampToValueAtTime(.00001,end);
    const strings = [-1.7,1.7].map(cents => {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(wave);
      osc.frequency.value = hz;
      osc.detune.value = cents;
      osc.connect(tone);
      osc.start(now);
      osc.stop(end);
      return osc;
    });
    const damp = () => {
      const t = ctx.currentTime;
      const current = env.gain.value;
      env.gain.cancelScheduledValues(t);
      env.gain.setValueAtTime(current,t);
      env.gain.setTargetAtTime(0,t,.032);
      for (const osc of strings) osc.stop(Math.min(end,t + .19));
    };
    voices.set(note,damp);
    strings[0].onended = () => { if (voices.get(note) === damp) voices.delete(note); };
  }
  return { strike, release };
}

export function installPiano(parent: THREE.Group) {
  const move = keybed(parent);
  const mesh = new THREE.Object3D();
  mesh.position.set(PIANO.x + 1.14,.68,PIANO.z);
  mesh.rotation.set(-.39,Math.PI/2,0,"YXZ");
  parent.add(mesh);
  const screen = document.createElement("section");
  screen.hidden = true;
  screen.tabIndex = -1;
  screen.id = "concert-grand";
  screen.innerHTML = `<style>
    #concert-grand{position:fixed;left:50%;top:50%;width:960px;height:537px;z-index:2147483001;outline:none;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;font:22px system-ui;color:#fff4dc}
    #concert-grand header{display:flex;align-items:center;gap:12px;padding:10px 14px;background:#17120ef2;border-radius:14px;box-shadow:inset 0 0 0 1px #dbaf6555}
    #concert-grand strong{flex:1;font:italic 32px Georgia}
    #concert-grand button{font:inherit;color:inherit;border:1px solid #b28a59;background:#39291d;border-radius:10px;padding:12px 18px;touch-action:none}
    #concert-grand button[aria-pressed=true]{background:#ab7136}
    #concert-grand button:disabled{opacity:.4}
    #concert-grand article{position:absolute;bottom:0;width:100%;height:214px;border-top:7px solid #851e29;box-shadow:0 0 0 9px #171312;background:#151414}
    #concert-grand i{position:absolute;top:0;height:100%;box-sizing:border-box;border:1px solid #39332e;border-radius:0 0 6px 6px;background:linear-gradient(#a49582,#f9f3e7 22%,white 94%,#cabfae);color:#655748;display:flex;align-items:end;justify-content:center;padding-bottom:18px;font:19px system-ui}
    #concert-grand i.black{z-index:1;height:61%;color:#ddd;background:linear-gradient(100deg,#454343,#090809 20%,#191719 90%,#555);box-shadow:1px 5px 5px #0008,inset 0 -8px #050505}
    #concert-grand i.down{background:linear-gradient(#74441f,#efb665);transform:translateY(4px)}
  </style><header><strong>Concert grand</strong><button>− Oct</button><span></span><button>+ Oct</button><button aria-pressed="false">Sustain</button><button>Leave</button></header><article></article>`;
  document.body.append(screen);
  const [prev,next,pedal,leave] = Array.from(screen.querySelectorAll("button"));
  const board = screen.querySelector("article")!;
  const labels = "awsedftgyhujkolp;";
  const active = new Map<string,number>();
  const keys = new Map<number,HTMLElement>();
  let ctx: AudioContext, sound: ReturnType<typeof instrument>, start = 48, sustain = false;
  function draw() {
    keys.clear();
    board.replaceChildren();
    const end = start + 24;
    const list = keyboard(start,end);
    const unit = 100 / list.filter(k => !k.black).length;
    prev.disabled = start === 21;
    next.disabled = start === 84;
    screen.querySelector("span")!.textContent = start === 21 ? "A0" : "C" + (start/12-1);
    list.forEach(({note,position,black}) => {
      const el = document.createElement("i");
      el.dataset.note = String(note);
      el.className = black ? "black" : "";
      el.style.width = unit * (black ? .62 : 1) + "%";
      el.style.left = unit * (position - (black ? .31 : .5)) + "%";
      el.textContent = note % 12 === 0 ? "C" + (note/12 - 1) : "";
      keys.set(note,el);
      board.append(el);
    });
  }
  partyAction("piano",value=>{
    const note=Math.abs(value);
    if (!NOTES.includes(note) || [...active.values()].includes(note)) return;
    move(note,value>0);
    if (value<0) { sound?.release(note); return; }
    for (let node:THREE.Object3D|null=parent;node;node=node.parent) if (!node.visible) return;
    ctx ??= new AudioContext({latencyHint:"interactive"});
    sound ??= instrument(ctx);
    if (ctx.state==="running") sound.strike(note,.85);
  });
  function up(id: string) {
    const n = active.get(id);
    if (n === undefined) return;
    active.delete(id);
    if ([...active.values()].includes(n)) return;
    keys.get(n)?.classList.remove("down");
    move(n,false);
    emitAction("piano",-n);
    if (!sustain) sound.release(n);
  }
  function down(id: string, n: number, velocity = .85) {
    if (active.get(id) === n) return;
    up(id);
    if (!keys.has(n)) return;
    if (ctx.state !== "running") void ctx.resume();
    active.set(id,n);
    keys.get(n)!.classList.add("down");
    move(n,true);
    sound.strike(n,velocity);
    emitAction("piano",n);
  }
  function setPedal(on: boolean) {
    sustain = on;
    pedal.setAttribute("aria-pressed",String(on));
    if (!on && sound) {
      const held = new Set(active.values());
      for (const n of NOTES) if (!held.has(n)) sound.release(n);
    }
  }
  function reset() {
    active.forEach((_,id) => up(id));
    setPedal(false);
  }
  prev.onclick = () => { reset(); start = Math.max(21,start-12); draw(); };
  next.onclick = () => { reset(); start = start === 21 ? 24 : Math.min(84,start+12); draw(); };
  pedal.onclick = () => setPedal(!sustain);
  leave.onclick = () => window.dispatchEvent(new Event("studio:leave"));
  function touch(e: PointerEvent) {
    const el = document.elementFromPoint(e.clientX,e.clientY) as HTMLElement | null;
    down(String(e.pointerId), Number(el?.dataset.note), .6 + .5 * e.pressure);
  }
  board.onpointerdown = e => { e.preventDefault(); board.setPointerCapture(e.pointerId); touch(e); };
  board.onpointermove = e => { if (board.hasPointerCapture(e.pointerId)) touch(e); };
  board.onpointerup = board.onpointercancel = board.onlostpointercapture = e => up(String(e.pointerId));
  screen.onkeydown = e => {
    const key = e.key.toLowerCase(), i = labels.indexOf(key);
    if (i < 0 && key !== "escape" && key !== " ") return;
    e.preventDefault(); e.stopPropagation();
    if (e.repeat) return;
    if (key === "escape") leave.click();
    else if (key === " ") setPedal(true);
    else down(key,start+i);
  };
  screen.onkeyup = e => e.key === " " ? setPedal(false) : up(e.key.toLowerCase());
  let session:AbortController|undefined;
  return () => {
    session?.abort();
    session=new AbortController();
    const {signal}=session;
    window.addEventListener("blur",reset,{signal});
    document.addEventListener("visibilitychange",()=>{if(document.hidden)reset();},{signal});
    ctx ??= new AudioContext({latencyHint:"interactive"});
    sound ??= instrument(ctx);
    void ctx.resume();
    draw();
    window.dispatchEvent(new CustomEvent("studio:focus",{ detail:{mesh,screen,close:()=>{session?.abort();reset();},pitch:-.39} }));
  };
}
