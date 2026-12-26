import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {allowCityRoute,CITY_GATE_KEY} from "../src/nyc/gate-route.ts";
test("root has no public standalone Manhattan shortcut",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 assert.doesNotMatch(html,/nyc-entry-link|Explore Manhattan|nyc\.html/i);
});
test("the in-game route requires same-tab gate continuity when storage is available",()=>{
 const entered={getItem:key=>key===CITY_GATE_KEY?"entered":null},empty={getItem:()=>null};
 assert.equal(allowCityRoute("",entered),false);assert.equal(allowCityRoute("?from=nyc",entered),false);
 assert.equal(allowCityRoute("?from=estate",empty),false);assert.equal(allowCityRoute("?from=estate",entered),true);
 assert.equal(allowCityRoute("?from=estate",null),true);assert.equal(allowCityRoute("",null),false);
});
test("city bootstrap checks the route before lazy-loading the engine",()=>{
 const html=readFileSync(new URL("../nyc.html",import.meta.url),"utf8");
 const entry=readFileSync(new URL("../src/nyc/entry.ts",import.meta.url),"utf8");
 assert.match(html,/src\/nyc\/entry\.ts/);assert.match(entry,/if\(canOpenCityRoute\(location\.search\)\)void import\("\.\/main\.ts"\)/);
 assert.match(entry,/location\.replace\(import\.meta\.env\.BASE_URL\)/);
});
