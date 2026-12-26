import {canOpenCityRoute} from "./gate-route.ts";
// Check the lightweight navigation route before loading the 3D city.
if(canOpenCityRoute(location.search))void import("./main.ts").catch(()=>{
  const retry=document.getElementById("reload-city");
  if(retry){retry.hidden=false;retry.onclick=()=>location.reload()}
  const status=document.getElementById("city-status");
  if(status)status.textContent="Could not load city code. Check your connection and retry.";
});
else location.replace(import.meta.env.BASE_URL);
