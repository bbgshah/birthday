// Analyze an EXISTING production output; never start a build or download
// dependencies. Compares aggregate compressed bytes rather than arbitrary
// per-chunk caps or fragile hashed filenames.
import {readdirSync,readFileSync,writeFileSync} from "node:fs";
import {join,relative,resolve} from "node:path";
import {gzipSync} from "node:zlib";
import {fileURLToPath} from "node:url";

function walk(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(join(dir,entry.name)):[join(dir,entry.name)]);
}
export function summarizeBuild(directory){
 const files=walk(directory).filter(path=>/\.(?:js|css)$/.test(path)).map(path=>{
   const data=readFileSync(path);
   return {path:relative(directory,path).replaceAll("\\","/"),kind:path.endsWith(".js")?"js":"css",bytes:data.length,gzip:gzipSync(data,{level:9}).length};
 }).sort((a,b)=>b.gzip-a.gzip||a.path.localeCompare(b.path));
 if(!files.some(file=>file.kind==="js"))throw Error("No built JavaScript found. Run a production build first.");
 const totals={};
 for(const kind of ["js","css"]){
   const group=files.filter(file=>file.kind===kind);
   totals[kind]={count:group.length,bytes:group.reduce((sum,file)=>sum+file.bytes,0),gzip:group.reduce((sum,file)=>sum+file.gzip,0),largestGzip:group[0]?.gzip??0};
 }
 return {schema:1,totals,files};
}
export function sizeRegressions(current,baseline,tolerance=.15,slack=16*1024){
 if(current.schema!==1||baseline.schema!==1)throw Error("Incompatible build size baseline.");
 const findings=[];
 for(const kind of ["js","css"])for(const metric of ["gzip","largestGzip"]){
   const before=baseline.totals[kind]?.[metric],after=current.totals[kind]?.[metric];
   if(!Number.isFinite(before)||!Number.isFinite(after)||before<0||after<0)throw Error("Invalid build size metric.");
   if(after>before*(1+tolerance)+slack)findings.push({kind,metric,before,after,limit:Math.round(before*(1+tolerance)+slack)});
 }
 return findings;
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 const value=(flag,fallback)=>{const i=process.argv.indexOf(flag);return i<0?fallback:process.argv[i+1]};
 const report=summarizeBuild(value("--dist","dist")),baseline=value("--baseline");
 if(baseline){
   const tolerance=Number(value("--tolerance",".15"));
   if(!Number.isFinite(tolerance)||tolerance<0)throw Error("Invalid tolerance.");
   report.regressions=sizeRegressions(report,JSON.parse(readFileSync(baseline,"utf8")),tolerance);
 }
 const out=value("--out");
 if(out)writeFileSync(out,JSON.stringify(report,null,2)+"\n");
 console.log(JSON.stringify({totals:report.totals,largest:report.files.slice(0,8),regressions:report.regressions??[]},null,2));
 if(process.argv.includes("--fail")&&report.regressions?.length)process.exitCode=1;
}
