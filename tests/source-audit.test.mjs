import test from "node:test";
import assert from "node:assert/strict";
import {literalDependencies,unsafeTextureUpdates,documentEntries} from "../scripts/source-audit.mjs";

test("source dependency scanner preserves static and lazy literal edges, ignores comments and strings",()=>{
 const source=`
 // import "./fake"
 import type { A } from "./types.ts"
 import { B,
 C } from "./thing"
 export { B } from "./other";
 export * from "./more";
 const x=import("./lazy");
 const y=import(path);
 const literal="import('./not-real')";
 const template=\`import("./ignored") \${import("./inside-template")} tail\`;
 const url=import.meta.url;
 `;
 assert.deepEqual(literalDependencies(source),{edges:[
  {specifier:"./types.ts",kind:"static"},{specifier:"./thing",kind:"static"},{specifier:"./other",kind:"static"},
  {specifier:"./more",kind:"static"},{specifier:"./lazy",kind:"dynamic-or-type"},{specifier:"./inside-template",kind:"dynamic-or-type"}
 ],computed:1});
});
test("texture audit catches direct pending loader updates, not decoded callbacks or explicit async load",()=>{
 const unsafe=`const finish=new THREE.TextureLoader().load(url);\nfinish.anisotropy=4;\nfinish.needsUpdate=true;`;
 assert.equal(unsafeTextureUpdates(unsafe)[0].line,3);
 assert.equal(unsafeTextureUpdates("const loader = new TextureLoader(); const t=loader.load(url);t.needsUpdate=true").length,1);
 assert.equal(unsafeTextureUpdates("new TextureLoader().load(url).needsUpdate=true").length,1);
 assert.equal(unsafeTextureUpdates("const finish=new TextureLoader().load(url,t=>{t.needsUpdate=true;}); setTextureAnisotropy(finish,4)").length,0);
 assert.equal(unsafeTextureUpdates("const loader=new TextureLoader(); const t=await loader.loadAsync(url);t.needsUpdate=true").length,0);
 assert.equal(unsafeTextureUpdates(unsafe+" // texture-readiness-reviewed").length,0);
});

test("production graph starts at actual HTML module scripts, not an assumed main.ts",()=>{
 assert.deepEqual(documentEntries('<script src="/src/setup.ts" type="module"></script><script type="module" src="https://external/a.js"></script>'),["src/setup.ts"]);
});
