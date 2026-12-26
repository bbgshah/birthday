import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import {summarizeBuild,sizeRegressions} from "../scripts/build-size-report.mjs";

test("build report scans nested chunks, ignores assets, detects relative baseline regressions",t=>{
 const folder=mkdtempSync(join(tmpdir(),"birthday-chunks-"));
 t.after(()=>rmSync(folder,{recursive:true,force:true}));
 mkdirSync(join(folder,"assets"));
 writeFileSync(join(folder,"assets","main-abcd1234.js"),"console.log(1);");
 writeFileSync(join(folder,"assets","style-bcde2345.css"),"body{color:red}");
 writeFileSync(join(folder,"assets","reflection.png"),Buffer.alloc(10000));
 const before=summarizeBuild(folder);
 assert.equal(before.totals.js.count,1);assert.equal(before.totals.css.count,1);assert.equal(before.files.length,2);
 writeFileSync(join(folder,"assets","lazy-cdef3456.js"),Array.from({length:2000},(_,i)=>`export const x${i}=${i*i};\n`).join(""));
 const after=summarizeBuild(folder);
 assert.equal(after.totals.js.count,2);
 assert.ok(sizeRegressions(after,before,.1,0).some(f=>f.kind==="js"&&f.metric==="gzip"));
 assert.deepEqual(sizeRegressions(after,after),[]);
});
