import type { Dev, Engine } from "../engine";

export function drawEquipmentControls(e: Engine, d: Dev, grid: HTMLElement) {
  grid.replaceChildren();
  const switches = d.def.stage ? [{ k: "toggle" as const, id: "pwr", name: "Power", grp: "" }] : [];
  for (const control of [...switches, ...d.def.ctls]) {
    const label = document.createElement("label");
    const name = [control.grp, control.name].filter(Boolean).join(" · ");
    label.textContent = name;
    if (control.k === "knob") {
      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = String(control.min);
      slider.max = String(control.max);
      slider.step = String(control.step ?? .01);
      slider.value = String(d.st[control.id]);
      const value = document.createElement("output");
      const update = () => value.textContent = slider.value + " " + (control.unit ?? "");
      update();
      slider.oninput = () => { e.set(d, control.id, slider.valueAsNumber); update(); };
      label.append(slider, value);
    } else if (control.k === "select") {
      const choices = document.createElement("select");
      control.opts.forEach(opt => choices.add(new Option(opt)));
      choices.selectedIndex = d.st[control.id];
      choices.onchange = () => e.set(d, control.id, choices.selectedIndex);
      label.append(choices);
    } else {
      const button = document.createElement("button");
      button.textContent = control.k === "button" ? name : d.st[control.id] ? "On" : "Off";
      button.onclick = () => {
        if (control.k === "button") e.act(d, control.id);
        else e.set(d, control.id, d.st[control.id] ? 0 : 1);
        drawEquipmentControls(e, d, grid);
      };
      label.append(button);
    }
    grid.append(label);
  }
}
