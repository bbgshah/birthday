// Same-tab navigation continuity, not authorization or an access-control
// mechanism. The existing mansion PIN remains the actual game entry check.
export const CITY_GATE_KEY="birthday-nyc-gate-entry-v1";
type GateStorage=Pick<Storage,"getItem">;
export function allowCityRoute(search:string,storage:GateStorage|null){
  if(new URLSearchParams(search).get("from")!=="estate")return false;
  // Browsers that prohibit session storage must still allow the in-game
  // navigation. A bare direct city URL always returns to the landing page.
  if(!storage)return true;
  try{return storage.getItem(CITY_GATE_KEY)==="entered"}catch{return true}
}
export function markCityGate(){try{sessionStorage.setItem(CITY_GATE_KEY,"entered")}catch{/* storage-disabled browser */}}
export function clearCityGate(){try{sessionStorage.removeItem(CITY_GATE_KEY)}catch{/* storage-disabled browser */}}
export function canOpenCityRoute(search:string){try{return allowCityRoute(search,sessionStorage)}catch{return allowCityRoute(search,null)}}
