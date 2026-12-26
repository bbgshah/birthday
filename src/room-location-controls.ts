import {phoneInput,savePhoneInput} from "./phone-input.ts";
// Kept separate from the existing on/off toggle so previously enabled users
// retain persistent labels and can change presentation without enabling a HUD.
export function roomLocationControls(container:HTMLElement){
 const label=document.createElement("label");label.textContent="Room location display ";
 const select=document.createElement("select");select.setAttribute("aria-label","Room location display");
 select.add(new Option("Persistent badge","persistent"));
 select.add(new Option("On arrival only","arrival"));
 label.append(select);container.append(label);
 const refresh=()=>{select.value=phoneInput().locationArrivalOnly?"arrival":"persistent";};
 select.onchange=()=>{
  savePhoneInput({...phoneInput(),locationArrivalOnly:select.value==="arrival"});
  window.dispatchEvent(new Event("phone:preferences"));
 };
 select.addEventListener("focus",refresh);refresh();
 return refresh;
}
