import {canOpenCityRoute} from "./gate-route.ts";
// Check the lightweight navigation route before loading the 3D city.
if(canOpenCityRoute(location.search))void import("./main.ts");
else location.replace(import.meta.env.BASE_URL);
