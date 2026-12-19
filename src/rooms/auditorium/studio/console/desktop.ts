import { LOGO, PIN } from "../../../../windows-common";
import type { Engine } from "../engine";
import "./desktop.css";

// A monitor owns its session. The rack and media transports outlive its windows.
export function studioDesktop(screen:HTMLElement, engine:Engine, right:boolean,
  start:()=>void, show:(id:string)=>void, leave:()=>void) {
  const win=document.createElement("div");
  win.className="studio-window";
  win.hidden=true;
  win.append(screen.querySelector("header")!,screen.querySelector("article")!);
  const shell=document.createElement("div");
  shell.className="studio-shell";
  shell.innerHTML=`
    <div class="studio-login">
      <div data-boot>${LOGO}<div class="studio-spin"></div></div>
      <button data-unlock hidden><strong></strong>Tap to sign in</button>
      <div data-login hidden><strong>Studio operator</strong><output aria-live="polite">Enter your PIN</output>
        <div class="studio-pad">${[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map(n=>n===""?"<span></span>":'<button data-digit="'+n+'">'+n+'</button>').join("")}</div>
      </div>
      <div data-welcome hidden>Welcome<div class="studio-spin"></div></div>
    </div>
    <div class="studio-desk" hidden><div class="studio-apps"></div>
      <footer><button data-home aria-label="Show desktop">${LOGO}</button><div data-tasks></div>
      <button data-lock>Lock</button></footer>
    </div>
    <button data-leave>Leave PC</button>`;
  screen.append(shell);
  const get=(s:string)=>shell.querySelector<HTMLElement>(s)!;
  const desk=get(".studio-desk"), login=get(".studio-login"), apps=get(".studio-apps");
  desk.append(win);
  const title=get("header strong"), maximize=get("[data-max]");
  const running=new Map<string,{task:HTMLElement;large:boolean;scroll:number}>();
  let current="", digits="", timer=0;
  const article=get("article");
  function minimize() {
    if (!current) return;
    const state=running.get(current)!;
    state.scroll=article.scrollTop;
    state.task.setAttribute("aria-pressed","false");
    current="";
    win.hidden=true;
  }
  function resize(large:boolean) {
    win.classList.toggle("large",large);
    maximize.textContent=large?"❐":"□";
    maximize.setAttribute("aria-label",large?"Restore":"Maximize");
  }
  function launch(id:string,name:string) {
    if (desk.hidden) return;
    minimize();
    if (!running.has(id)) {
      const task=document.createElement("button");
      task.textContent=name;
      task.onclick=()=>current===id?minimize():launch(id,name);
      get("[data-tasks]").append(task);
      running.set(id,{task,large:false,scroll:0});
    }
    current=id;
    const state=running.get(id)!;
    state.task.setAttribute("aria-pressed","true");
    title.textContent=name;
    win.hidden=false;
    resize(state.large);
    show(id);
    article.scrollTop=state.scroll;
  }
  function shortcut(id:string,name:string,icon:string) {
    const b=document.createElement("button"), tile=document.createElement("i");
    tile.textContent=icon;
    b.append(tile,name);
    b.onclick=()=>launch(id,name);
    apps.append(b);
  }
  shortcut("overview",right?"Video console":"Audio console","▥");
  shortcut("motion","Movement","◎");
  shortcut("media","Media & Drive","▶");
  shortcut("pcm","WAV stems","≋");
  shortcut("rack","Rack controls","☷");
  for (const d of engine.devs) {
    if (d.def.id!=="pow") shortcut(d.def.id,d.def.name,d.def.id.toUpperCase().slice(0,3));
  }
  get("[data-min]").onclick=get("[data-home]").onclick=minimize;
  maximize.onclick=()=>{
    const state=running.get(current)!;
    state.large=!state.large;
    resize(state.large);
  };
  get("[data-close]").onclick=()=>{
    const id=current;
    minimize();
    running.get(id)?.task.remove();
    running.delete(id);
  };
  function stage(name:string) {
    desk.hidden=name!=="desk";
    login.hidden=!desk.hidden;
    for(const child of login.children) (child as HTMLElement).hidden=!child.hasAttribute("data-"+name);
    screen.dataset.session=name;
  }
  function reset() {
    clearTimeout(timer);
    minimize();
    running.clear();
    get("[data-tasks]").replaceChildren();
    digits="";
    get("output").textContent="Enter your PIN";
    get("[data-unlock] strong").textContent=new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"});
    stage("unlock");
  }
  function key(k:string) {
    if (screen.dataset.session==="unlock") {stage("login");return;}
    if (screen.dataset.session!=="login" || digits.length===4) return;
    if (k==="Backspace" || k==="⌫") digits=digits.slice(0,-1);
    else if (/^\d$/.test(k)) digits+=k;
    else return;
    const output=get("output");
    output.textContent="● ".repeat(digits.length)||"Enter your PIN";
    if (digits.length!==4) return;
    if (digits!==PIN) { digits=""; output.textContent="Incorrect PIN. Try again."; return; }
    digits="";
    stage("welcome");
    start();
    timer=window.setTimeout(()=>stage("desk"),850);
  }
  get("[data-unlock]").onclick=()=>key("");
  for (const b of shell.querySelectorAll<HTMLButtonElement>("[data-digit]")) b.onclick=()=>key(b.dataset.digit!);
  get("[data-lock]").onclick=reset;
  get("[data-leave]").onclick=leave;
  screen.onkeydown=event=>{
    event.stopPropagation();
    if (event.key==="Escape") { if (current) minimize(); else leave(); }
    else if (desk.hidden && !event.repeat && (/^\d$/.test(event.key)||["Backspace","Enter"," "].includes(event.key))) {
      event.preventDefault();
      key(event.key);
    }
  };
  return {
    boot() {
      reset();
      stage("boot");
      timer=window.setTimeout(()=>stage("unlock"),1700);
    },
    reset, visible:()=>!!current && !screen.hidden
  };
}
