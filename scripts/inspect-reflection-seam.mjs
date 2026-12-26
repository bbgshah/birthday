import {readFile} from "node:fs/promises";
import {REFLECTION_ROOMS,DETAILED_REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {validateCubeRow,compactFile,highFile} from "./bake-validation.mjs";
import {inspectReflectionEdge} from "./reflection-quality.mjs";
const [room,tier,edge]=process.argv.slice(2);
if(!["compact","hd"].includes(tier)||![...REFLECTION_ROOMS,...DETAILED_REFLECTION_ROOMS].includes(room)||!edge||(tier==="compact"&&!REFLECTION_ROOMS.includes(room)))
 throw Error("Usage: node scripts/inspect-reflection-seam.mjs ROOM compact|hd EDGE_NAME");
const row=validateCubeRow(await readFile("src/assets/"+(tier==="compact"?compactFile(room):highFile(room))),tier==="compact"?128:256);
const result=inspectReflectionEdge(row,edge);
console.log(JSON.stringify({room,tier,interpretation:"Orientation candidates compare all four edges of each suspect face; a local bright boundary is not sufficient to diagnose rotation or flip. Profiles average top 10% excess samples.",...result},null,2));
