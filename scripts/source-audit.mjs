// Lightweight source inventory. The pinned TypeScript scanner ignores
// comments and string bodies; this is deliberately not a data-flow proof.
// Literal type imports are kept as potential edges so no module is deleted
// just because a lazy or type-only reference was missed.
import { createScanner, SyntaxKind } from "typescript/unstable/ast";
import {readFileSync,readdirSync,statSync,writeFileSync} from "node:fs";
import {dirname,extname,join,relative,resolve} from "node:path";
import {fileURLToPath} from "node:url";

function tokens(source){
  const scanner=createScanner(true,undefined,source),out=[],templates=[];
  let kind;
  while((kind=scanner.scan())!==SyntaxKind.EndOfFile){
    if(kind===SyntaxKind.OpenBraceToken&&templates.length)templates[templates.length-1]++;
    if(kind===SyntaxKind.CloseBraceToken&&templates.length){
      if(templates.at(-1)===0){
        kind=scanner.reScanTemplateToken(false);
        if(kind===SyntaxKind.TemplateTail)templates.pop();
      }else templates[templates.length-1]--;
    }
    // Regex literals at expression-start positions must not be interpreted
    // as import/loader syntax. Ambiguous divisions remain conservative.
    if(kind===SyntaxKind.SlashToken&&(!out.length||["(","[","=",":",",","return","=>","!","?"].includes(out.at(-1).text))){
      kind=scanner.reScanSlashToken();
    }
    if(kind===SyntaxKind.TemplateHead)templates.push(0);
    out.push({kind,text:scanner.getTokenText(),value:kind===SyntaxKind.StringLiteral?scanner.getTokenValue():undefined,start:scanner.getTokenStart()});
  }
  return out;
}
function closeParen(list,at){
  if(list[at]?.text!=="(")return -1;
  let depth=0;
  for(let i=at;i<list.length;i++){
    if(list[i].text==="(")depth++;
    else if(list[i].text===")"&&--depth===0)return i;
  }
  return -1;
}
export function literalDependencies(source){
  const list=tokens(source),edges=[],computed=[];
  for(let i=0;i<list.length;i++){
    const t=list[i],next=list[i+1];
    if(t.kind!==SyntaxKind.ImportKeyword&&t.kind!==SyntaxKind.ExportKeyword)continue;
    if(t.kind===SyntaxKind.ImportKeyword){
      if(next?.text===".")continue; // import.meta
      if(next?.text==="("){
        if(list[i+2]?.kind===SyntaxKind.StringLiteral)edges.push({specifier:list[i+2].value,kind:"dynamic-or-type"});
        else computed.push(t.start);
        continue;
      }
      if(next?.kind===SyntaxKind.StringLiteral){edges.push({specifier:next.value,kind:"static"});continue;}
    }else{
      if(!["*","{"].includes(next?.text)&&!(next?.text==="type"&&["*","{"].includes(list[i+2]?.text)))continue;
    }
    // Named imports/reexports can span multiple lines; stop at a new
    // statement, rather than matching an unrelated later string.
    for(let j=i+1;j<list.length;j++){
      if(list[j].text===";"||list[j].kind===SyntaxKind.ImportKeyword||list[j].kind===SyntaxKind.ExportKeyword)break;
      if(list[j].text==="from"&&list[j+1]?.kind===SyntaxKind.StringLiteral){edges.push({specifier:list[j+1].value,kind:"static"});break;}
    }
  }
  return {edges,computed:computed.length};
}

export function unsafeTextureUpdates(source){
  const list=tokens(source),loaders=new Set(),findings=[];
  const lineAt=pos=>source.slice(0,pos).split("\n").length;
  const add=(pos,message)=>{
    const line=lineAt(pos),lines=source.split("\n");
    // Intentional exceptions require a review marker at that exact update.
    if((lines[line-1]||"").includes("texture-readiness-reviewed")||(lines[line-2]||"").includes("texture-readiness-reviewed"))return;
    findings.push({line,message});
  };
  const pending=[];
  for(let i=0;i<list.length;i++){
    if(list[i].text!=="TextureLoader"||list[i+1]?.text!=="(")continue;
    const close=closeParen(list,i+1);
    if(close<0)continue;
    let equals=i-1;
    while(equals>=Math.max(0,i-6)&&list[equals].text!=="=")equals--;
    const variable=list[equals]?.text==="="&&list[equals-1]?.kind===SyntaxKind.Identifier?list[equals-1].text:undefined;
    if(list[close+1]?.text==="."&&list[close+2]?.text==="load"&&list[close+3]?.text==="("){
      const end=closeParen(list,close+3);
      if(end>=0)pending.push({variable,end});
    }else if(variable)loaders.add(variable);
  }
  for(let i=2;i<list.length;i++){
    if(!loaders.has(list[i].text)||list[i+1]?.text!=="."||list[i+2]?.text!=="load"||list[i+3]?.text!=="(")continue;
    if(list[i-1]?.text!=="="||list[i-2]?.kind!==SyntaxKind.Identifier)continue;
    const end=closeParen(list,i+3);
    if(end>=0)pending.push({variable:list[i-2].text,end});
  }
  const seen=new Set();
  for(const {variable,end} of pending){
    if(list[end+1]?.text==="."&&list[end+2]?.text==="needsUpdate"&&list[end+3]?.text==="="&&list[end+4]?.text==="true"){
      add(list[end+2].start,"TextureLoader.load() returns before image decode; do not force its upload.");
    }
    if(!variable)continue;
    for(let i=end+1;i<list.length-4;i++){
      if(list[i].text===variable&&list[i+1].text==="."&&list[i+2].text==="needsUpdate"&&
        list[i+3].text==="="&&list[i+4].text==="true"&&!seen.has(list[i].start)){
        seen.add(list[i].start);
        add(list[i].start,`Potential early upload of pending TextureLoader result ${variable}; use its decode/onLoad path or the ready-image sampler helper.`);
      }
    }
  }
  return findings;
}
const exists=file=>{try{return statSync(file).isFile()}catch{return false}};
function sources(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?sources(join(dir,entry.name)):
  /\.(?:ts|tsx|js|mjs)$/.test(entry.name)&&!entry.name.endsWith(".d.ts")?[join(dir,entry.name)]:[]);
}
function resolveLiteral(from,specifier,root){
  const clean=specifier.split("?")[0];
  if(!clean.startsWith("."))return {kind:"external"};
  const file=resolve(dirname(from),clean);
  const variants=[file,file+".ts",file+".tsx",file+".js",join(file,"index.ts"),join(file,"index.js")];
  if(extname(file)===".js")variants.push(file.slice(0,-3)+".ts");
  const resolved=variants.find(exists);
  if(!resolved)return {kind:"unresolved"};
  return {kind:"local",path:relative(root,resolved).replaceAll("\\","/")};
}
export function documentEntries(html){
 const result=[];
 for(const match of html.matchAll(/<script\b[^>]*>/gi)){
  const tag=match[0];
  if(!/\btype\s*=\s*['"]module['"]/i.test(tag))continue;
  const src=tag.match(/\bsrc\s*=\s*['"]([^'"]+)['"]/i)?.[1];
  if(src&&(/^(?:\.?\/)?src\//.test(src)))result.push(src.replace(/^\.?\//,""));
 }
 return [...new Set(result)];
}
export function inspectSources(root=process.cwd()){
 const modules=[],findings=[];
 for(const file of sources(join(root,"src")).sort()){
    const path=relative(root,file).replaceAll("\\","/"),source=readFileSync(file,"utf8");
    let scan;
    try{
      scan=literalDependencies(source);
      findings.push(...unsafeTextureUpdates(source).map(finding=>({path,...finding})));
    }catch{
      // Fail open as a report rather than accidentally declaring an
      // unparsable module unused.
      modules.push({path,edges:[],computed:0,incomplete:true});continue;
    }
    modules.push({path,computed:scan.computed,edges:scan.edges.map(edge=>({...edge,resolution:resolveLiteral(file,edge.specifier,root)}))});
 }
 const index=new Map(modules.map(module=>[module.path,module]));
 const entries=documentEntries(readFileSync(join(root,"index.html"),"utf8"));
 function reachableFrom(roots){
   const reached=new Set(),todo=[...roots];
   while(todo.length){
     const path=todo.pop();
     if(reached.has(path)||!index.has(path))continue;
     reached.add(path);
     for(const edge of index.get(path).edges)if(edge.resolution.kind==="local")todo.push(edge.resolution.path);
   }
   return reached;
 }
 const reachable=reachableFrom(entries.length?entries:["src/main.ts"]),toolRoots=[];
 for(const area of ["scripts","tests"]){
   for(const file of sources(join(root,area))){
     try{
       for(const edge of literalDependencies(readFileSync(file,"utf8")).edges){
         const target=resolveLiteral(file,edge.specifier,root);
         if(target.kind==="local"&&index.has(target.path))toolRoots.push(target.path);
       }
     }catch{/* advisory scan */}
   }
 }
 const toolReachable=reachableFrom(toolRoots);
 return {schema:1,entries,modules,textureFindings:findings,
  unresolved:modules.flatMap(module=>module.edges.filter(edge=>edge.resolution.kind==="unresolved").map(edge=>({path:module.path,specifier:edge.specifier}))),
  notReachedByLiteralImports:modules.filter(module=>!reachable.has(module.path)).map(module=>({path:module.path,referencedByTools:toolReachable.has(module.path)})),
  note:"Advisory only: computed imports, workers, Vite transformations and other entry points can retain modules. Tool-only modules are not dead code."};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1])){
 const report=inspectSources(),outIndex=process.argv.indexOf("--graph");
 if(outIndex>=0){
   if(!process.argv[outIndex+1])throw Error("--graph requires an output path");
   writeFileSync(process.argv[outIndex+1],JSON.stringify(report,null,2)+"\n");
 }
 console.log(JSON.stringify({modules:report.modules.length,computedImports:report.modules.reduce((n,m)=>n+m.computed,0),
   unresolved:report.unresolved,textureFindings:report.textureFindings,incomplete:report.modules.filter(m=>m.incomplete).map(m=>m.path)},null,2));
 if(process.argv.includes("--assert-safe-textures")&&report.textureFindings.length)process.exitCode=1;
}
