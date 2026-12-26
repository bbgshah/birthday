import {phoneInput,savePhoneInput} from "./phone-input.ts";
import {gentlePhoneHaptics,phoneVibrationSupported,requestPhoneHaptic,cancelPhoneHaptic} from "./phone-haptics.ts";
import type {PhoneHapticMode} from "./phone-haptic-model.ts";
export function phoneHapticControls(container:HTMLElement){
 const section=document.createElement("section");section.className="phone-input-options phone-haptics-options";section.dataset.noShare="";
 section.innerHTML='<h2>Game phone feedback</h2><label>Vibration <select aria-label="Phone vibration"><option value="off">Off</option><option value="subtle">Subtle</option><option value="standard">Standard</option></select></label><p class="phone-haptics-description"></p><button type="button" class="phone-haptics-preview">Preview feedback</button><p class="phone-haptics-status" role="status"></p>';
 const select=section.querySelector<HTMLSelectElement>("select")!,button=section.querySelector<HTMLButtonElement>("button")!,description=section.querySelector<HTMLElement>(".phone-haptics-description")!,status=section.querySelector<HTMLElement>(".phone-haptics-status")!;
 function refresh(){
  const p=phoneInput(),supported=phoneVibrationSupported(),globalOff=(window as unknown as {AV?:{hap?:number}}).AV?.hap===0;
  select.value=p.haptics;button.disabled=!supported||p.haptics==="off"||globalOff;
  description.textContent=!supported?"This browser does not expose programmable touch vibration. Existing supported iPhone room feedback is unchanged.":globalOff?"Game haptic feedback is turned off in the device audio settings.":gentlePhoneHaptics()?"Reduced motion is active. Meaningful actions use a single gentle pulse.":p.haptics==="off"?"Phone vibration is off.":p.haptics==="subtle"?"Short feedback for unlocking, app switching and Home gestures.":"Short feedback for unlocking, app switching, Home gestures and accepted control taps.";
 }
 select.onchange=()=>{
  const haptics=select.value as PhoneHapticMode;savePhoneInput({...phoneInput(),haptics});
  if(haptics==="off")cancelPhoneHaptic();
  window.dispatchEvent(new Event("phone:preferences"));refresh();status.textContent=phoneInput().haptics===haptics?"Applied on this device.":"This browser did not retain the preference.";
 };
 button.onclick=e=>{
  const accepted=requestPhoneHaptic("preview",e.isTrusted);
  status.textContent=accepted?"Preview requested. Actual vibration depends on your device.":"No vibration was accepted; tap again or check the browser/device settings.";
 };
 section.addEventListener("focusin",refresh);refresh();container.append(section);return {refresh};
}
