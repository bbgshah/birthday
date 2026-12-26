import {sharedPanel} from "./party-state.ts";
import {validCountdown} from "./party-countdown-model.ts";
export const COUNTDOWN_KEY="tap:party-birthday-countdown";
let deadline=0;
export function getPartyCountdown(){return deadline;}
export function setPartyCountdown(value:unknown){
 if(!validCountdown(value,Date.now()))return false;deadline=value as number;return true;
}
// Uses the existing shared persistent-panel path, including late-join
// snapshots. No media, local timezone or private input is transmitted.
export function installPartyCountdown(){
 sharedPanel(COUNTDOWN_KEY,()=>({deadline}),value=>{setPartyCountdown(value?.deadline);});
}
