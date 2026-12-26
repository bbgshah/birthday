import type { Dev, Engine } from "../engine";
import type { Ctl } from "../types";

const routing = new Set(["vmx", "dac", "dcp", "avp", "io", "stems", "clock"]);
const displays = new Set(["mon", "dpx", "vsc", "tpg"]);
const meterDevices = new Set(["rta", "vu", "cue", "spk", "pa", "avp"]);
const playbackControls = new Set(["load", "play", "loop"]);
const pages = new Set(["pg0", "pg1", "pg2", "pg3"]);

export function mountEquipmentControls(e: Engine, d: Dev, panel: HTMLElement) {
  const id = d.def.id;
  const routes = routing.has(id);
  const display = displays.has(id);
  const isMeter = meterDevices.has(id);
  const header = document.createElement("h2");
  header.textContent = d.def.name;
  const info = document.createElement("p");
  const supply=document.createElement("p");supply.setAttribute("role","status");supply.style.color="#ffc584";
  const settings = document.createElement("div");
  const readings = document.createElement("div");
  readings.dataset.readings = "";
  panel.replaceChildren(header,info,supply,settings,readings);
  panel.style.setProperty("--equipment-accent", routes ? "#9ec4ff" : display ? "#ffc584" : isMeter ? "#baf1cf" : "#7ee4c3");

  const inputs: Ctl[] = d.def.stage ? [{ k: "toggle", id: "pwr", name: "Power" }] : [];
  inputs.push(...d.def.ctls.filter(control => !(id === "ms" && playbackControls.has(control.id)) && !pages.has(control.id)));
  const groups = new Map<string, HTMLFieldSetElement>();
  const updates: (() => void)[] = [];
  for (const control of inputs) {
    const group = control.grp || (routes ? "Routing and processing" : display ? "Picture" : isMeter ? "Meter settings" : "Controls");
    let fieldset = groups.get(group);
    if (!fieldset) {
      fieldset = document.createElement("fieldset");
      const legend = document.createElement("legend");
      legend.textContent = group;
      fieldset.append(legend);
      groups.set(group, fieldset);
      settings.append(fieldset);
    }

    const label = document.createElement("label");
    label.textContent = control.name;
    fieldset.append(label);
    if (control.k === "knob") {
      const slider = document.createElement("input"), value = document.createElement("output");
      slider.type = "range";
      slider.setAttribute("aria-label", control.name);
      slider.min = String(control.log ? 0 : control.min);
      slider.max = String(control.log ? 1000 : control.max);
      slider.step = String(control.log ? 1 : control.step ?? .01);
      const span = Math.log(control.max / control.min);
      const update = () => {
        const current = d.st[control.id];
        if (document.activeElement !== slider) slider.value = String(control.log ? 1000 * Math.log(current / control.min) / span : current);
        value.textContent = `${Number(current.toFixed(2))}${control.unit ? " " + control.unit : ""}`;
      };
      slider.oninput = () => {
        const value = slider.valueAsNumber;
        const scaled = control.log ? control.min * Math.exp(span * value / 1000) : value;
        e.set(d, control.id, control.step ? Math.min(control.max, Math.max(control.min, Math.round(scaled / control.step) * control.step)) : scaled);
        update();
      };
      slider.onblur = update;
      updates.push(update);
      label.append(slider, value);
    } else if (control.k === "select") {
      const select = document.createElement("select");
      select.setAttribute("aria-label", control.name);
      control.opts.forEach(option => select.add(new Option(option)));
      select.onchange = () => e.set(d, control.id, select.selectedIndex);
      updates.push(() => { if (select.selectedIndex !== d.st[control.id]) select.selectedIndex = d.st[control.id]; });
      label.append(select);
    } else {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", control.name);
      if (control.k === "button") {
        button.textContent = control.name;
        button.onclick = () => e.act(d, control.id);
      } else {
        updates.push(() => {
          const on = d.st[control.id] === 1;
          button.textContent = on ? "On" : "Off";
          button.setAttribute("aria-pressed", String(on));
        });
        button.onclick = () => e.set(d, control.id, Number(!d.st[control.id]));
      }
      label.append(button);
    }
  }

  const portInfo = document.createElement("div");
  const meters = new Map<string, { row: HTMLElement; level: HTMLMeterElement; value:HTMLElement }>();
  readings.append(portInfo);
  function update() {
    updates.forEach(refresh => refresh());
    supply.textContent=d.def.stage&&d.st.pwr===1&&!e.mains[d.def.stage]?"Waiting for upstream rack supply.":d.def.stage&&d.st.pwr===1&&e.pwr(d)&&d.def.ready&&!d.def.ready(d,e)?"Device starting – outputs are not ready.":"";
    supply.hidden=!supply.textContent;
    info.textContent = (d.def.info?.(d, e) ?? [e.pwr(d) ? "Powered" : "Off"]).filter(Boolean).join(" · ");
    const connected = d.ports.filter(port => port.cables.length && port.def.dir === "in");
    portInfo.hidden = !(routes || display) || (id === "dcp" && d.st.page === 2);
    portInfo.textContent = connected.length
      ? connected.slice(0, 8).map(port => `${port.def.name} ← ${e.dest(port)?.label ?? "Unpatched"}`).join(" · ") + (connected.length > 8 ? ` · +${connected.length - 8} more` : "")
      : "No inputs patched";
    refreshMeters();
  }
  function refreshMeters() {
    if (!isMeter && id !== "dcp") return;
    const show = e.pwr(d) && (id !== "dcp" || d.st.page === 2);
    const values:{n:string;v:number;gr?:boolean}[] = !show ? [] : d.def.meters?.(d, e) ?? d.ports
      .filter(port => port.def.dir === "in").map(port => ({ n: port.def.name, v: e.lvl(port) }));
    for (const item of meters.values()) item.row.hidden = true;
    for(const {n,v,gr} of values){
      let item = meters.get(n);
      if (!item) {
        const row=document.createElement("label"),level=document.createElement("meter"),value=document.createElement("output");
        row.dataset.channel = "";
        row.textContent = n;
        level.min = -90;
        level.max = 0;
        level.low = -45;
        level.high = -3;
        row.append(level,value);
        readings.append(row);
        item = {row,level,value};
        meters.set(n, item);
      }
      item.row.hidden = false;
      item.level.value=Math.min(0,Math.max(-90,v));
      item.value.textContent=Number.isFinite(v)?(v<-89?"−∞":v.toFixed(1))+(gr?" dB GR":" dBFS"):"—";
    }
  }
  update();
  return { update, readings: refreshMeters };
}
