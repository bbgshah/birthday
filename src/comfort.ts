import { GRAPHICS_KEY } from "./graphics-settings";

function apply(){
  document.documentElement.classList.toggle("gentle-motion",localStorage.getItem("rail-motion")==="1");
  document.documentElement.classList.toggle("gentle-flash",localStorage.getItem("rail-flash")==="1");
}
apply();
export function comfort(container:HTMLElement){
  const heading=document.createElement("h2");
  heading.textContent="Comfort & support";container.append(heading);
  for(const [key,title] of [["rail-motion","Reduced motion"],["rail-flash","Reduced flashes"]]){
    const button=document.createElement("button");
    const sync=()=>{
      const on=localStorage.getItem(key)==="1";
      button.textContent=title;button.dataset.value=on?"On":"Off";button.setAttribute("aria-pressed",String(on));
    };
    sync();
    button.onclick=()=>{
      localStorage.setItem(key,button.dataset.value==="On"?"0":"1");sync();apply();
      window.dispatchEvent(new Event("rail-options"));
    };
    container.append(button);
  }
  const report=document.createElement("button");
  report.textContent="Copy bug report";
  report.onclick=async()=>{
    const room=(window as Window & {Room?:{rooms:{current():string}}}).Room;
    try {
      const saved=JSON.parse(localStorage.getItem(GRAPHICS_KEY)||"{}");
      const {q,res,reflections,fps,drs}=saved;
      const data={room:room?.rooms.current(),q,res,reflections,fps,drs,screen:[innerWidth,innerHeight],
        engine:navigator.userAgent,webgpu:"gpu" in navigator,worklet:typeof AudioWorkletNode!=="undefined",
        isolated:crossOriginIsolated,online:navigator.onLine,at:new Date().toISOString()};
      await navigator.clipboard.writeText(JSON.stringify(data,null,2));
      report.textContent="Copied · paste into your report";
    }catch{report.textContent="Clipboard unavailable · retry";}
  };
  container.append(report);
}
