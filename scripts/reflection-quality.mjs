// CPU diagnostics for static sRGB cubemap rows. Orientation comes from
// the actual offline positive-FOV capture cameras, not a guessed atlas.
// This is a reference angular/energy analysis, not a Three PMREM test.
import {Vector3} from "three";
import {staticCubemapCameras} from "./bake-cube-camera.ts";
const root=staticCubemapCameras(.1,100);root.updateMatrixWorld(true);
const axis=v=>v.toArray().map(Math.round);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=a=>{const d=Math.hypot(...a);return a.map(x=>x/d);};
const label=a=>{const i=a.findIndex(x=>x!==0);return (a[i]<0?"-":"+")+"XYZ"[i];};
export const cubeFaces=root.children.map(camera=>{
 const forward=axis(camera.getWorldDirection(new Vector3()));
 const right=axis(new Vector3().setFromMatrixColumn(camera.matrixWorld,0));
 const up=axis(new Vector3().setFromMatrixColumn(camera.matrixWorld,1));
 if([forward,right,up].some(v=>dot(v,v)!==1)||dot(forward,right)||dot(forward,up)||dot(right,up))throw Error("Non-axis-aligned capture basis");
 return {name:label(forward),forward,right,up};
});
root.clear();
const edges=["left","right","top","bottom"];
const cache=new Map(),angleCache=new Map(),kernelCache=new Map();
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const LUT=Float64Array.from({length:256},(_,i)=>{const v=i/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
const L=[.2126,.7152,.0722],luma=c=>dot(c,L);
const mean=a=>a.reduce((s,v)=>s+v,0)/Math.max(1,a.length);
function stats(values){
 const sorted=[...values].sort((a,b)=>a-b);
 return {mean:mean(sorted),p95:sorted[Math.min(sorted.length-1,Math.ceil(sorted.length*.95)-1)]??0,max:sorted.at(-1)??0};
}
export function cubeDirection(face,u,v){
 const {forward:f,right:r,up:t}=cubeFaces[face];
 return norm(f.map((x,i)=>x+r[i]*u+t[i]*v));
}
export function pixelDirection(face,x,y,size){return cubeDirection(face,2*(x+.5)/size-1,1-2*(y+.5)/size);}
function project(face,d){
 const {forward,right,up}=cubeFaces[face],den=dot(forward,d);
 return [dot(right,d)/den,dot(up,d)/den];
}
const pixel=(u,v,n)=>[clamp(Math.floor((u+1)*n/2),0,n-1),clamp(Math.floor((1-v)*n/2),0,n-1)];
const boundary=(edge,i,n)=>{
 const t=2*(i+.5)/n-1;
 return edge==="left"?[-1,-t]:edge==="right"?[1,-t]:edge==="top"?[t,1]:[t,-1];
};
const edgeName=(u,v)=>Math.abs(u)>Math.abs(v)?u<0?"left":"right":v>0?"top":"bottom";
const edgePixel=(edge,i,n)=>edge==="left"?[0,i]:edge==="right"?[n-1,i]:edge==="top"?[i,0]:[i,n-1];
const inner=(edge,[x,y],n)=>edge==="left"?[1,y]:edge==="right"?[n-2,y]:edge==="top"?[x,1]:[x,n-2];
const along=(edge,[x,y],n)=>edge==="left"||edge==="right"?[x,clamp(y===n-1?y-1:y+1,0,n-1)]:[clamp(x===n-1?x-1:x+1,0,n-1),y];
/** All 12 unordered adjacencies, with matching texels derived by projecting
 * a shared exact edge direction into the neighbor camera's image plane. */
export function cubeEdgePairs(n){
 if(!Number.isInteger(n)||n<2||n>512)throw Error("Invalid cube face size");
 if(cache.has(n))return cache.get(n);
 const result=[];
 for(let face=0;face<6;face++)for(const edge of edges){
  const basis=cubeFaces[face];
  const toward=(edge==="left"||edge==="right"?basis.right:basis.up).map(x=>x*(edge==="left"||edge==="bottom"?-1:1));
  const other=cubeFaces.findIndex(f=>dot(f.forward,toward)>.9999);
  if(other<0)throw Error("Missing cubemap adjacency");
  if(face>other)continue;
  const d=cubeDirection(face,...boundary(edge,Math.floor(n/2),n));
  const neighborEdge=edgeName(...project(other,d));
  const samples=[];
  for(let i=0;i<n;i++){
   const a=edgePixel(edge,i,n),direction=cubeDirection(face,...boundary(edge,i,n));
   const b=pixel(...project(other,direction),n);
   samples.push({a,b,innerA:inner(edge,a,n),innerB:inner(neighborEdge,b,n),alongA:along(edge,a,n),alongB:along(neighborEdge,b,n)});
  }
  result.push({face,edge,other,neighborEdge,name:cubeFaces[face].name+":"+edge+"/"+cubeFaces[other].name+":"+neighborEdge,samples});
 }
 if(result.length!==12)throw Error("Expected 12 cube edges");
 cache.set(n,result);return result;
}
function solidAngles(n){
 if(angleCache.has(n))return angleCache.get(n);
 const f=(x,y)=>Math.atan2(x*y,Math.sqrt(x*x+y*y+1)),weights=new Float64Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=2*x/n-1,b=2*(x+1)/n-1,c=2*y/n-1,d=2*(y+1)/n-1;
  weights[y*n+x]=f(b,d)-f(a,d)-f(b,c)+f(a,c);
 }
 const sphere=6*weights.reduce((s,v)=>s+v,0);
 if(Math.abs(sphere-4*Math.PI)>1e-8||weights.some(v=>!(v>0)))throw Error("Invalid cube solid angles");
 angleCache.set(n,weights);return weights;
}
export const cubeSolidAngle=n=>6*solidAngles(n).reduce((s,v)=>s+v,0);
function checked(cube){
 const n=cube.height;
 if(!Number.isInteger(n)||n<2||n>512||cube.width!==6*n||cube.rgba.length!==6*n*n*4)throw Error("Invalid cubemap row");
 return n;
}
function offset(n,face,[x,y]){return 4*(face*n+x+y*6*n);}
function rgbDistance(c,n,fa,a,fb,b){
 const i=offset(n,fa,a),j=offset(n,fb,b);
 let v=0;for(let k=0;k<3;k++)v+=(LUT[c.rgba[i+k]]-LUT[c.rgba[j+k]])**2;
 return Math.sqrt(v/3);
}
function seamMetrics(c,n){
 const jumpAll=[],gradientAll=[],excessAll=[],pairs=[];
 for(const edge of cubeEdgePairs(n)){
  const jumps=[],gradients=[],excess=[];
  for(const p of edge.samples){
   const j=rgbDistance(c,n,edge.face,p.a,edge.other,p.b);
   // Compare equal-size neighboring texel steps within both faces.
   // Along-edge gradients prevent a legitimate sharp oblique feature
   // from being mislabelled just because it crosses the edge.
   const g=Math.max(rgbDistance(c,n,edge.face,p.a,edge.face,p.innerA),
    rgbDistance(c,n,edge.other,p.b,edge.other,p.innerB),
    rgbDistance(c,n,edge.face,p.a,edge.face,p.alongA),
    rgbDistance(c,n,edge.other,p.b,edge.other,p.alongB));
   jumps.push(j);gradients.push(g);excess.push(Math.max(0,j-g));
  }
  jumpAll.push(...jumps);gradientAll.push(...gradients);excessAll.push(...excess);
  pairs.push({edge:edge.name,jump:stats(jumps),localGradient:stats(gradients),excess:stats(excess)});
 }
 const corners=[];
 for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
  const ray=[x,y,z],faces=cubeFaces.map((f,i)=>[i,dot(f.forward,ray)]).filter(([,v])=>v>0).map(([i])=>i);
  const ps=faces.map(f=>pixel(...project(f,ray),n));
  let d=0;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)d=Math.max(d,rgbDistance(c,n,faces[i],ps[i],faces[j],ps[j]));
  corners.push(d);
 }
 pairs.sort((a,b)=>b.excess.mean-a.excess.mean);
 return {jump:stats(jumpAll),localGradient:stats(gradientAll),excess:stats(excessAll),cornerJump:stats(corners),worstEdge:pairs[0].edge,edges:pairs};
}
function kernel(grid){
 if(kernelCache.has(grid))return kernelCache.get(grid);
 const dir=[],weights=solidAngles(grid),all=[];
 for(let f=0;f<6;f++)for(let y=0;y<grid;y++)for(let x=0;x<grid;x++){
  dir.push(pixelDirection(f,x,y,grid));all.push(weights[y*grid+x]);
 }
 const size=dir.length,matrix=new Float64Array(size*size);
 // Normalized nonnegative cosine hemisphere: an intentionally simple
 // reference low-pass, not the production GGX PMREM convolution.
 for(let i=0;i<size;i++){
  let sum=0;for(let j=0;j<size;j++){const w=Math.max(0,dot(dir[i],dir[j]))*all[j];matrix[i*size+j]=w;sum+=w;}
  for(let j=0;j<size;j++)matrix[i*size+j]/=sum;
 }
 const result={matrix,weights:all,size};kernelCache.set(grid,result);return result;
}
function energyMetrics(c,n){
 const weights=solidAngles(n),sum=[0,0,0],faceLuma=[];
 let min=Infinity,max=0,saturated=0,transparent=0;
 // Exact angular mean of each aligned coarse cell before filtering.
 let grid=Math.min(8,n);while(n%grid!==0)grid--;
 const work=new Float64Array(6*grid*grid*3),binWeights=new Float64Array(6*grid*grid),step=n/grid;
 for(let f=0;f<6;f++){
  let faceEnergy=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=offset(n,f,[x,y]),w=weights[y*n+x],rgb=[LUT[c.rgba[i]],LUT[c.rgba[i+1]],LUT[c.rgba[i+2]]],lum=luma(rgb);
   min=Math.min(min,lum);max=Math.max(max,lum);faceEnergy+=lum*w;
   if(c.rgba[i]===255||c.rgba[i+1]===255||c.rgba[i+2]===255)saturated++;
   if(c.rgba[i+3]!==255)transparent++;
   const bin=f*grid*grid+Math.floor(y/step)*grid+Math.floor(x/step);
   binWeights[bin]+=w;
   for(let k=0;k<3;k++){sum[k]+=rgb[k]*w;work[3*bin+k]+=rgb[k]*w;}
  }
  faceLuma.push(faceEnergy/(4*Math.PI/6));
 }
 const {matrix,weights:coarseWeight,size}=kernel(grid);
 const boundsMin=[Infinity,Infinity,Infinity],boundsMax=[0,0,0];
 for(let i=0;i<size;i++){
  if(Math.abs(binWeights[i]-coarseWeight[i])>1e-9)throw Error("Inconsistent coarse solid angles");
  for(let k=0;k<3;k++){
   const v=work[3*i+k]/binWeights[i];work[3*i+k]=v;boundsMin[k]=Math.min(boundsMin[k],v);boundsMax[k]=Math.max(boundsMax[k],v);
  }
 }
 const inputMean=sum.map(x=>x/(4*Math.PI)),outputSum=[0,0,0],filtered=new Float64Array(size);
 let rangeOverrun=0;
 for(let i=0;i<size;i++){
  const rgb=[0,0,0];
  for(let j=0;j<size;j++)for(let k=0;k<3;k++)rgb[k]+=matrix[i*size+j]*work[3*j+k];
  for(let k=0;k<3;k++){
   if(!Number.isFinite(rgb[k]))throw Error("Non-finite reference convolution");
   rangeOverrun=Math.max(rangeOverrun,boundsMin[k]-rgb[k],rgb[k]-boundsMax[k]);
   outputSum[k]+=rgb[k]*coarseWeight[i];
  }
  filtered[i]=luma(rgb);
 }
 if(rangeOverrun>1e-9)throw Error("Positive normalized reference filter exceeded source channel bounds");
 const outputMean=outputSum.map(x=>x/(4*Math.PI)),before=luma(inputMean),after=luma(outputMean);
 let varianceBefore=0,varianceAfter=0;
 for(let i=0;i<size;i++){
  const lum=work[3*i]*L[0]+work[3*i+1]*L[1]+work[3*i+2]*L[2];
  varianceBefore+=(lum-before)**2*coarseWeight[i];
  varianceAfter+=(filtered[i]-after)**2*coarseWeight[i];
 }
 return {solidAngle:cubeSolidAngle(n),integratedRGB:sum,meanRGB:inputMean,meanLuminance:before,minLuminance:min,maxLuminance:max,
  perFaceMeanLuminance:faceLuma,saturatedFraction:saturated/(6*n*n),nonOpaqueFraction:transparent/(6*n*n),
  convolution:{grid,meanRGB:outputMean,meanLuminance:after,relativeLuminanceDrift:before>1e-12?(after-before)/before:null,
   luminanceContrastRatio:varianceBefore>1e-14?Math.sqrt(varianceAfter/varianceBefore):null,rangeOverrun}};
}
export function measureReflectionCube(cube){
 const n=checked(cube);
 return {faceSize:n,seams:seamMetrics(cube,n),energy:energyMetrics(cube,n)};
}
/** Compare actual 128 row against a linear solid-angle-weighted 2x2
 * reduction of its 256 mate. Native canvas resampling may differ around
 * sharp features (and sRGB/linear averaging); report, never hard-fail. */
export function compareReflectionTiers(compact,high){
 const n=checked(compact),N=checked(high);if(N!==2*n)throw Error("Expected 2:1 reflection tier sizes");
 const weights=solidAngles(N),errors=[];
 for(let f=0;f<6;f++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const avg=[0,0,0],i=offset(n,f,[x,y]);let wsum=0;
  for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
   const X=2*x+dx,Y=2*y+dy,w=weights[Y*N+X],j=offset(N,f,[X,Y]);
   wsum+=w;for(let k=0;k<3;k++)avg[k]+=LUT[high.rgba[j+k]]*w;
  }
  let d=0;for(let k=0;k<3;k++)d+=(LUT[compact.rgba[i+k]]-avg[k]/wsum)**2;
  errors.push(Math.sqrt(d/3));
 }
 return {linearReductionError:stats(errors)};
}

const faceTransforms={
 identity:(x,y,n)=>[x,y],rotate90:(x,y,n)=>[y,n-1-x],
 rotate180:(x,y,n)=>[n-1-x,n-1-y],rotate270:(x,y,n)=>[n-1-y,x],
 flipX:(x,y,n)=>[n-1-x,y],flipY:(x,y,n)=>[x,n-1-y],
 transpose:(x,y,n)=>[y,x],antiTranspose:(x,y,n)=>[n-1-y,n-1-x],
};
/** Diagnostic only: would rotating/flipping a suspect whole face improve
 * its four adjacent edges? A locally bright edge is not an orientation
 * error if the other edge correspondences support the authored basis. */
export function faceOrientationScores(cube,face){
 const n=checked(cube);if(!Number.isInteger(face)||face<0||face>=6)throw Error("Invalid cube face");
 const related=cubeEdgePairs(n).filter(e=>e.face===face||e.other===face);
 return Object.entries(faceTransforms).map(([transform,fn])=>{
  const perEdge=[];
  for(const edge of related){
   const jumps=[],excess=[];
   const pA=p=>edge.face===face?fn(...p,n):p,pB=p=>edge.other===face?fn(...p,n):p;
   for(const p of edge.samples){
    const j=rgbDistance(cube,n,edge.face,pA(p.a),edge.other,pB(p.b));
    const g=Math.max(rgbDistance(cube,n,edge.face,pA(p.a),edge.face,pA(p.innerA)),
     rgbDistance(cube,n,edge.other,pB(p.b),edge.other,pB(p.innerB)),
     rgbDistance(cube,n,edge.face,pA(p.a),edge.face,pA(p.alongA)),
     rgbDistance(cube,n,edge.other,pB(p.b),edge.other,pB(p.alongB)));
    jumps.push(j);excess.push(Math.max(0,j-g));
   }
   perEdge.push({edge:edge.name,jumpMean:mean(jumps),excessMean:mean(excess)});
  }
  return {transform,jumpMean:mean(perEdge.map(e=>e.jumpMean)),excessMean:mean(perEdge.map(e=>e.excessMean)),edges:perEdge};
 }).sort((a,b)=>a.jumpMean-b.jumpMean);
}
function luminancePixel(c,n,face,p){const i=offset(n,face,p);return luma([LUT[c.rgba[i]],LUT[c.rgba[i+1]],LUT[c.rgba[i+2]]]);}
function inward(edge,p,k,n){
 const [x,y]=p;
 return edge==="left"?[clamp(x+k,0,n-1),y]:edge==="right"?[clamp(x-k,0,n-1),y]:
  edge==="top"?[x,clamp(y+k,0,n-1)]:[x,clamp(y-k,0,n-1)];
}
/** Report the top 10% excess samples, their shared boundary direction
 * and inward profiles. Long, thin bright features may align with an
 * edge and do not imply a corrupt orientation or bad convolution. */
export function inspectReflectionEdge(cube,name){
 const n=checked(cube),edge=cubeEdgePairs(n).find(p=>p.name===name);
 if(!edge)throw Error("Unknown edge; choose from "+cubeEdgePairs(n).map(p=>p.name).join(", "));
 const samples=edge.samples.map((p,i)=>{
  const j=rgbDistance(cube,n,edge.face,p.a,edge.other,p.b),g=Math.max(
   rgbDistance(cube,n,edge.face,p.a,edge.face,p.innerA),rgbDistance(cube,n,edge.other,p.b,edge.other,p.innerB),
   rgbDistance(cube,n,edge.face,p.a,edge.face,p.alongA),rgbDistance(cube,n,edge.other,p.b,edge.other,p.alongB));
  return {...p,i,jump:j,excess:Math.max(0,j-g)};
 }).sort((a,b)=>b.excess-a.excess);
 const top=samples.slice(0,Math.max(1,Math.ceil(n*.1))),peak=top[0];
 const runs=[];for(const i of top.map(p=>p.i).sort((a,b)=>a-b)){
  const last=runs.at(-1);if(last&&i===last[1]+1)last[1]=i;else runs.push([i,i]);
 }
 const depths=[0,1,2,4,8,16].filter(k=>k<n);
 return {edge:name,faceSize:n,peak:{edgeIndex:peak.i,pixelA:peak.a,pixelB:peak.b,direction:cubeDirection(edge.face,...boundary(edge.edge,peak.i,n)),jump:peak.jump,excess:peak.excess},
  topExcessRuns:runs,profile:depths.map(pixelsInward=>({pixelsInward,
   aMeanLuminance:mean(top.map(p=>luminancePixel(cube,n,edge.face,inward(edge.edge,p.a,pixelsInward,n)))),
   bMeanLuminance:mean(top.map(p=>luminancePixel(cube,n,edge.other,inward(edge.neighborEdge,p.b,pixelsInward,n))))})),
  faceAOrientation:faceOrientationScores(cube,edge.face),faceBOrientation:faceOrientationScores(cube,edge.other)};
}
