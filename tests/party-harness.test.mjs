import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {instrumentPartySource} from "../scripts/party-mesh-adapter.mjs";

test("browser fixture instruments only the external signaling entry points, not packet application",()=>{
 const source=readFileSync(new URL("../src/net.ts",import.meta.url),"utf8");
 const output=instrumentPartySource(source);
 assert.ok(!source.includes("__testParty"));
 assert.ok(output.includes("export const __testParty="));
 assert.ok(output.includes('!import.meta.env.DEV||!location.pathname.startsWith("/__party_mesh_check/client")'));
 const wire=source.slice(source.indexOf("function wire(c:"),source.indexOf("let again ="));
 assert.ok(output.includes(wire),"native transport message path remains byte-identical");
 const sync=source.slice(source.indexOf("function syncShared()"),source.indexOf("let cinemaHooked"));
 assert.ok(output.includes(sync),"native state batching remains byte-identical");
 assert.throws(()=>instrumentPartySource(source.replace("async function connect() {","async function alteredConnect() {")),/anchor changed/);
});
