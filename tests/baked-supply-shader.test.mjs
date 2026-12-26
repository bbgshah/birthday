import test from "node:test";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {fileURLToPath} from "node:url";
import {isAbsolute,dirname,resolve} from "node:path";
import {WebGPURenderer,MeshBasicNodeMaterial} from "three/webgpu";
import {vec3} from "three/tsl";
import {Mesh,BoxGeometry,PerspectiveCamera,Scene} from "three";

// Shipping browser modules use Vite's extensionless .ts imports. Resolve
// only local project source modules in this isolated Node codegen test;
// no edits to the dependency, runtime resolver, or browser globals.
const sourceRoot=fileURLToPath(new URL("../src/",import.meta.url));
const hook=registerHooks({resolve(specifier,ctx,next){
 try{return next(specifier,ctx);}catch(error){
  if(error.code==="ERR_MODULE_NOT_FOUND"&&specifier.startsWith(".")&&ctx.parentURL?.startsWith("file:")){
   const path=resolve(dirname(fileURLToPath(ctx.parentURL)),specifier);
   if(isAbsolute(path)&&path.startsWith(sourceRoot)&&!(/\.[a-z0-9]+$/i.test(path)))return next(specifier+".ts",ctx);
  }
  throw error;
 }
}});
let bakedSupply;
try{({bakedSupply}=await import("../src/rooms/mansion/power.ts"));}finally{hook.deregister();}

// Real Three code generation, no GPU adapter or actual canvas. The
// renderer's binding manager normally exists only after init; returning
// the already-generated binding group is sufficient for this shader-only
// fixture. No driver/compiler or actual rendered image is claimed.
function compile(forceWebGL){
 const renderer=new WebGPURenderer({canvas:{width:1,height:1,style:{},addEventListener(){},removeEventListener(){}},forceWebGL});
 renderer._bindings={getSharedBindGroup:group=>group};
 const geometry=new BoxGeometry(1,1,1),material=new MeshBasicNodeMaterial();
 material.colorNode=vec3(bakedSupply);
 const builder=renderer.backend.createNodeBuilder(new Mesh(geometry,material),renderer);
 builder.camera=new PerspectiveCamera();builder.scene=new Scene();
 const warnings=[],original=console.warn;
 try{
  // Observe warnings rather than suppress globally. This is restored before
  // leaving the single synchronous shader compile in this test process.
  console.warn=(...args)=>{warnings.push(args.map(String).join(" "));original(...args);};
  builder.build();
  return {shader:builder.fragmentShader,warnings};
 }finally{console.warn=original;geometry.dispose();material.dispose();}
}
test("Actual house baked-supply TSL graph has valid statement-only hall dimmer branch in GLSL and WGSL",()=>{
 for(const forceWebGL of [true,false]){
  const {shader,warnings}=compile(forceWebGL);
  assert.ok(shader.includes("housePowerSupply"));
  assert.doesNotMatch(shader,/\/\/\s*return\s+nodeVar\d+/);
  assert.ok(!warnings.some(s=>s.includes("Return statement used in an inline")));
  // Both branches must still assign the same auditorium uniform: preserve
  // the real hall dimmer while retaining all independent-region guards.
  const assignment=shader.match(/if\s*\(\s*\(\s*(?:render\.)?(nodeUniform\d+)\s*<\s*1\.0\s*\)\s*\)\s*\{([\s\S]*?)housePowerSupply\s*=/);
  assert.ok(assignment,"No generated auditorium dimmer path");
  const body=assignment[2];
  assert.match(body,new RegExp("nodeVar\\d+\\s*=\\s*(?:render\\.)?"+assignment[1]+"\\s*;"));
  assert.ok(body.includes("!"),"Independent supply exclusion missing");
  assert.ok(body.includes("v_positionWorld"),"Hall dimmer must remain spatially bounded");
 }
});
