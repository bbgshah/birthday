import {worldAppearance as appearance} from "./appearance.ts";
import {calendarMonth} from "./appearance-model.ts";
import "./appearance.css";
export function buildDesktopWidget(root:HTMLElement){
 const widget=document.createElement("aside");widget.className="local-desktop-widget";widget.setAttribute("aria-label","Clock and calendar");widget.hidden=true;
 widget.innerHTML='<time class="local-widget-time"></time><strong class="local-widget-month"></strong><div class="local-widget-days" role="list"></div>';
 root.querySelector(".dsk")?.prepend(widget);
 return widget;
}
export function tickDesktopWidget(root:HTMLElement,now=new Date()){
 const widget=root.querySelector<HTMLElement>(".local-desktop-widget");if(!widget)return;
 widget.hidden=!appearance().widget;root.dataset.localWidget=String(!widget.hidden);if(widget.hidden)return;
 const time=widget.querySelector("time")!;const label=now.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"});if(time.textContent!==label)time.textContent=label;
 const dayKey=now.getFullYear()+":"+now.getMonth()+":"+now.getDate();if(widget.dataset.day===dayKey)return;widget.dataset.day=dayKey;
 widget.querySelector("strong")!.textContent=now.toLocaleDateString(undefined,{month:"long",year:"numeric"});
 const days=widget.querySelector(".local-widget-days")!;
 days.replaceChildren();
 for(let i=0;i<7;i++){const d=document.createElement("span");d.textContent=new Date(2024,8,1+i).toLocaleDateString(undefined,{weekday:"narrow"});d.setAttribute("aria-hidden","true");days.append(d);}
 for(const i of calendarMonth(now)){
  const d=document.createElement("span");if(i){d.textContent=String(i);d.setAttribute("role","listitem");d.setAttribute("aria-label",new Date(now.getFullYear(),now.getMonth(),i).toLocaleDateString(undefined,{weekday:"long",day:"numeric",month:"long"}));if(i===now.getDate()){d.setAttribute("aria-current","date");}}else d.setAttribute("aria-hidden","true");days.append(d);
 }
}
