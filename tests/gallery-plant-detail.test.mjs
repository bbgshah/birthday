import test from "node:test";
import assert from "node:assert/strict";
import {Box3,BoxGeometry,CylinderGeometry,Matrix4,Vector3,MeshBasicMaterial,Quaternion} from "three";
import {plantDetail} from "../src/rooms/auditorium/gallery-plant-detail.ts";
import {pumps,plantFloor} from "../src/rooms/auditorium/plant-route.ts";

// Record the same primitives and world transforms as Shell, without a DOM
// or Vite. All authored fragments must fit the existing blocked plant area.
const material=[new MeshBasicMaterial(),new MeshBasicMaterial(),new MeshBasicMaterial()];
function record(small){
  const parts=[];
  const add=(geo,mat,tint,m)=>{
    geo.computeBoundingBox();
    parts.push({bounds:geo.boundingBox.clone().applyMatrix4(m),mat,tint,vertices:geo.attributes.position.count});
  };
  const dispose=(geo,mat,tint,m)=>{add(geo,mat,tint,m);geo.dispose();};
  const box=(mat,tint,x,y,z,w,h,d)=>dispose(new BoxGeometry(w,h,d),mat,tint,new Matrix4().makeTranslation(x,y,z));
  const pin=(mat,tint,x,y,z,axis,r,len,seg=8)=>{
    const m=new Matrix4();if(axis==="x")m.makeRotationZ(Math.PI/2);if(axis==="z")m.makeRotationX(Math.PI/2);m.setPosition(x,y,z);
    dispose(new CylinderGeometry(r,r,len,seg),mat,tint,m);
  };
  const rod=(mat,tint,a,b,r,seg=8)=>{
    const dir=b.clone().sub(a),length=dir.length(),m=new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0,1,0),dir.normalize()));
    m.setPosition(a.clone().lerp(b,.5));dispose(new CylinderGeometry(r,r,length,seg),mat,tint,m);
  };
  const shell={add,box,pin,rod};
  return {parts,detail:plantDetail(shell,...material,small)};
}
function total(parts){return parts.reduce((sum,p)=>sum+p.vertices,0);}

test("pump detail remains inside every existing plant blockage and uses shared bake materials",t=>{
  let full,compact;
  for(const small of [false,true]){
    const {detail,parts}=record(small);
    for(const x of pumps){
      parts.length=0;detail.pump(x);
      const bounds=parts.reduce((b,p)=>b.union(p.bounds),new Box3());
      assert.ok(bounds.min.x>=x-1.3&&bounds.max.x<=x+1.3);
      assert.ok(bounds.min.y>=.20&&bounds.max.y<1.9);
      assert.ok(bounds.min.z>=19.05&&bounds.max.z<=20.5);
      assert.ok(parts.every(p=>material.includes(p.mat)));
      // Four pumps fit the same pre-existing inaccessible area, leaving
      // the complete south passage at z=17.68 walkable.
      assert.equal(plantFloor(x,19.71),undefined);
      assert.equal(plantFloor(x,17.68),0);
      assert.ok(parts.some(p=>p.tint===0x415d56)); // isolator stem; wheel is dynamic
      assert.ok(parts.some(p=>p.tint===0xe5dfcb)); // gauge face
      if(small)compact=total(parts);else full=total(parts);
    }
  }
  assert.ok(full<9000&&compact<full*.7,`full=${full}, compact=${compact}`);
  t.diagnostic(`Per pump: ${full} desktop vertices, ${compact} compact vertices`);
});

test("flange, gland and tray fasteners use bounded physical dimensions",()=>{
  for(const small of [false,true]){
    const {detail,parts}=record(small);
    detail.headerFlange(0,0,0);
    let bounds=parts.reduce((b,p)=>b.union(p.bounds),new Box3());
    assert.ok(bounds.min.x>=-.06&&bounds.max.x<=.06);
    assert.ok(bounds.max.y<=.15&&bounds.max.z<=.15);
    assert.ok(bounds.max.y>.13&&bounds.max.z>.13);
    assert.ok(total(parts)<1900);
    parts.length=0;detail.gland(0,0,0,.051);detail.trayFastener(0,0,0);
    bounds=parts.reduce((b,p)=>b.union(p.bounds),new Box3());
    assert.ok(bounds.min.y>=-.03&&bounds.max.y<=.04);
    assert.ok(bounds.max.x<=.06&&bounds.max.z<=.06);
    assert.ok(total(parts)<400);
  }
});
