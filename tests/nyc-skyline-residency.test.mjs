import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as THREE from "three";
import {SkylineResidency} from "../src/nyc/skyline.ts";
const skyline=JSON.parse(readFileSync(new URL("../public/nyc-data/manifest.json",import.meta.url))).skyline;
const count=Object.values(skyline).reduce((n,rows)=>n+rows.length,0);
const expected=(loaded)=>{
 const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),count);
 const obj=new THREE.Object3D();let i=0;
 for(const [id,rows] of Object.entries(skyline))for(const [x,z,w,d,h,base] of rows){
  obj.position.set(x/10,(base+h/2)/10,z/10);
  if(loaded.has(id))obj.scale.set(0,0,0);else obj.scale.set(w/10,h/10,d/10);
  obj.updateMatrix();mesh.setMatrixAt(i++,obj.matrix);
 }
 return mesh.instanceMatrix.array;
};
test("skyline residency updates only changed component spans, preserving the full old matrix array",()=>{
 const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),count),keys=Object.keys(skyline),loaded=new Set([keys[3]]),res=new SkylineResidency(mesh,skyline,loaded);
 assert.deepEqual(mesh.instanceMatrix.array,expected(loaded));
 assert.equal(mesh.instanceMatrix.updateRanges.length,0);
 const id=keys[5],id2=keys[12],range=id=>{const idx=keys.indexOf(id);return {start:keys.slice(0,idx).reduce((n,k)=>n+skyline[k].length,0)*16,count:skyline[id].length*16};};
 res.setLoaded(id,true);loaded.add(id);res.setLoaded(id2,true);loaded.add(id2);
 assert.deepEqual(mesh.instanceMatrix.updateRanges,[range(id),range(id2)]);
 assert.deepEqual(mesh.instanceMatrix.array,expected(loaded));
 const version=mesh.instanceMatrix.version;
 res.setLoaded(id2,true);res.setLoaded("unknown",false);assert.equal(mesh.instanceMatrix.version,version);
 mesh.instanceMatrix.clearUpdateRanges(); // simulated backend consumption
 res.setLoaded(id,false);loaded.delete(id);
 assert.deepEqual(mesh.instanceMatrix.updateRanges,[range(id)]);
 assert.deepEqual(mesh.instanceMatrix.array,expected(loaded));
 res.setLoaded(keys[3],false);loaded.delete(keys[3]);
 res.setLoaded(id2,false);loaded.delete(id2);
 assert.deepEqual(mesh.instanceMatrix.array,expected(loaded));
 assert.equal(loaded.size,0);
});
