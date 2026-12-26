import test from "node:test";
import assert from "node:assert/strict";
import {generateCarpetMaps,carpetMapSize,carpetUV,CARPET_TILE_METRES} from "../src/rooms/auditorium/carpet-surface.ts";
test("wool broadloom uses correlated tuft relief, color and roughness with smaller phone maps",()=>{
 assert.equal(carpetMapSize(false),512);assert.equal(carpetMapSize(true),256);
 const a=generateCarpetMaps(256),b=generateCarpetMaps(256);assert.deepEqual(a,b);
 let sumA=0,sumB=0,sumAB=0,sumAA=0,sumBB=0,n=0,min=255,max=0;
 for(let i=0;i<a.color.length;i+=4){const c=a.color[i],h=a.linear[i];sumA+=c;sumB+=h;sumAB+=c*h;sumAA+=c*c;sumBB+=h*h;n++;
  min=Math.min(min,h);max=Math.max(max,h);assert.ok(a.linear[i+1]>=225&&a.linear[i+1]<=255);assert.equal(a.color[i+3],255);assert.equal(a.linear[i+3],255);}
 const corr=(sumAB-sumA*sumB/n)/Math.sqrt((sumAA-sumA*sumA/n)*(sumBB-sumB*sumB/n));
 assert.ok(corr>.8&&max-min>70&&sumA/n>190&&sumA/n<220,{corr,mean:sumA/n,min,max});
});
test("metric carpet UVs are continuous across differently sized slabs, risers and rugs",()=>{
 const p=carpetUV(3.2,0,-5.1,0,1,0),same=carpetUV(3.2,3,-5.1,0,1,0);
 assert.deepEqual(p,same);
 const x=carpetUV(3.2+CARPET_TILE_METRES,0,-5.1,0,1,0);
 assert.ok(Math.abs(x[0]-p[0]-1)<1e-12);
 assert.equal(x[1],p[1]);
 const z=carpetUV(3.2,0,-5.1+CARPET_TILE_METRES,0,1,0);
 assert.ok(Math.abs(z[1]-p[1]-1)<1e-12);
 assert.deepEqual(carpetUV(3.2,1.15,-5.1,1,0,0),[-5.1/CARPET_TILE_METRES,1]);
});
