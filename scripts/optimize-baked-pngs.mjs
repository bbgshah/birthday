import { readdir, readFile, writeFile } from "node:fs/promises";
import { optimizeReflectionPng } from "./png-optimize.mjs";

const assets = new URL("../src/assets/", import.meta.url);
const names = (await readdir(assets)).filter(name =>
  /^mansion-reflections(?:-[a-z0-9-]+)?\.png$/.test(name) || name === "gallery-reflection.png"
).sort();
let before = 0, after = 0, changed = 0;
for (const name of names) {
  const file = new URL(name,assets);
  const original = await readFile(file);
  const result = optimizeReflectionPng(original);
  before += original.length; after += result.length;
  if (result !== original) {
    await writeFile(file,result);
    changed++;
    console.log(`${name}: ${original.length} → ${result.length} bytes`);
  }
}
console.log(`${changed}/${names.length} images optimized: ${before} → ${after} bytes (${((1-after/before)*100).toFixed(1)}% saved)`);
