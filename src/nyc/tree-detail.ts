import * as THREE from "three";
import type {CityMaterials} from "./materials.ts";
import {TILE,type Tile} from "./model.ts";

// Surveyed NYC 2015 street-tree census coordinates and DBH are unchanged. Crown architecture,
// branch angles and evergreen-like colour variation are original approximations,
// not claims about photographed species, condition, or exact heights.
type Focus={x:number;z:number};
type Tree={x:number;z:number;b:number;dbh:number;h:number;r:number;seed:number;detail:boolean};
function seedFor(x:number,z:number,id:string){let s=Math.imul(x|0,73856093)^Math.imul(z|0,19349663);for(const c of id)s=Math.imul(s^c.charCodeAt(0),16777619);return s>>>0;}
function rng(seed:number){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function lobeGeometry(detail:boolean){
  const g=new THREE.IcosahedronGeometry(1,detail?1:0),p=g.getAttribute("position"),n=g.getAttribute("normal");
  // Radial normals smooth the crown instead of exposing every flat triangle.
  // Coherent radial displacement preserves shared edges; no random cracks.
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.10*Math.sin(8*x+4*y-5*z)+.05*Math.sin(12*z-4*x);
    p.setXYZ(i,x*k,y*k,z*k);n.setXYZ(i,x,y,z);
  }
  p.needsUpdate=true;n.needsUpdate=true;g.computeBoundingSphere();return g;
}
function leafSprayGeometry(){
  // Small double-sided, opaque irregular leaf silhouettes on the overlapping
  // crown perimeter. No alpha-blended cards, shader overrides, or texture fetch.
  const r=rng(73351),p:number[]=[];
  const p0=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),d=new THREE.Vector3(),u=new THREE.Vector3(),v=new THREE.Vector3();
  const tri=(aa:THREE.Vector3,bb:THREE.Vector3,cc:THREE.Vector3)=>p.push(...aa.toArray(),...bb.toArray(),...cc.toArray());
  for(let i=0;i<38;i++){
    const angle=i*2.399963+r()*.34,y=-.65+r()*1.46,rad=(.82+r()*.25)*Math.sqrt(1-y*y*.55);
    p0.set(Math.cos(angle)*rad,y,Math.sin(angle)*rad);u.set(Math.cos(angle+.55),.2+r()*.7,Math.sin(angle+.55)).normalize().multiplyScalar(.07+r()*.07);v.set(-Math.sin(angle),.2-r()*.5,Math.cos(angle)).normalize().multiplyScalar(.035+r()*.04);
    a.copy(p0).sub(u);b.copy(p0).add(v);c.copy(p0).add(u);d.copy(p0).sub(v);tri(a,b,c);tri(a,c,d);tri(c,b,a);tri(d,c,a);
  }
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
}
export function treeDetailBudget(mobile:boolean){return {trees:mobile?180:320,nearTrees:mobile?8:24,farLobes:mobile?4:5,nearLobes:mobile?7:9,farBranches:mobile?1:2,nearBranches:mobile?3:4,nearRadius:65};}
export function buildTreeDetail(tile:Tile,m:CityMaterials,mobile:boolean,height:(x:number,z:number)=>number,focus:Focus={x:TILE/2,z:TILE/2}){
  const g=new THREE.Group();g.name="Surveyed street trees: approximate organic crown and branch detail";
  const budget=treeDetailBudget(mobile);
  const selected=tile.trees.map((row,index)=>({row,index,d:(row[0]/10-focus.x)**2+(row[1]/10-focus.z)**2})).sort((a,b)=>a.d-b.d||a.index-b.index).slice(0,budget.trees);
  const trees:Tree[]=selected.map(({row:[px,pz,dbh]})=>{
    const x=px/10,z=pz/10,b=height(x,z),d=Number.isFinite(dbh)?Math.max(0,dbh):0;
    return {x,z,b,dbh:d,h:Math.min(12,Math.max(3,2+d*.24)),r:Math.min(5.3,Math.max(1.4,1+d*.12)),seed:seedFor(px,pz,tile.id),detail:false};
  }).filter(t=>Number.isFinite(t.x+t.z+t.b));
  if(!trees.length)return g;
  const dist=(t:Tree)=>(t.x-focus.x)**2+(t.z-focus.z)**2;
  // Bound expensive detail by both proximity and a strict per-tile count.
  const near=trees.filter(t=>dist(t)<=budget.nearRadius**2).sort((a,b)=>dist(a)-dist(b)).slice(0,budget.nearTrees);for(const t of near)t.detail=true;
  const far=trees.length-near.length;
  const woodyCount=trees.length+far*budget.farBranches+near.length*budget.nearBranches;
  const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.60,1,1,mobile?5:7),m.trunk,woodyCount);
  const base=far*budget.farLobes,hi=near.length*budget.nearLobes;
  const crowns=base?new THREE.InstancedMesh(lobeGeometry(false),m.foliage,base):null;
  const nearCrowns=hi?new THREE.InstancedMesh(lobeGeometry(true),m.foliage,hi):null;
  const leafSprays=!mobile&&near.length?new THREE.InstancedMesh(leafSprayGeometry(),m.foliage,near.length):null;
  const o=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),a=new THREE.Vector3(),b=new THREE.Vector3(),dir=new THREE.Vector3();const tint=new THREE.Color();let wi=0,ci=0,ni=0,li=0;
  const woody=(x1:number,y1:number,z1:number,x2:number,y2:number,z2:number,r:number,shade:number)=>{
    a.set(x1,y1,z1);b.set(x2,y2,z2);dir.copy(b).sub(a);const length=dir.length();o.position.copy(a).add(b).multiplyScalar(.5);o.quaternion.setFromUnitVectors(up,dir.normalize());o.scale.set(r,length,r);o.updateMatrix();trunks.setMatrixAt(wi,o.matrix);trunks.setColorAt(wi++,tint.setScalar(shade));
  };
  for(const t of trees){
    const r=rng(t.seed),theta=r()*Math.PI*2,lean=(r()-.5)*t.r*.16,tx=t.x+Math.cos(theta)*lean,tz=t.z+Math.sin(theta)*lean;
    // NYC survey DBH is in inches. For rendering only, clamp a plausible
    // radius (not a measurement of actual bark thickness or taper).
    const trunkRadius=Math.min(.48,Math.max(.055,t.dbh*.0127));
    woody(t.x,t.b,t.z,tx,t.b+t.h*.68,tz,trunkRadius,.78+r()*.25);
    const branches=t.detail?budget.nearBranches:budget.farBranches;
    for(let i=0;i<branches;i++){
      const a=theta+i*Math.PI*2/branches+(r()-.5)*.5,reach=t.r*(.60+r()*.22),start=t.h*(.36+r()*.14);
      woody(tx,t.b+start,tz,tx+Math.cos(a)*reach,t.b+t.h*(.69+r()*.16),tz+Math.sin(a)*reach,trunkRadius*(.31+r()*.17),.67+r()*.24);
    }
    const count=t.detail?budget.nearLobes:budget.farLobes,mesh=t.detail?nearCrowns!:crowns!;
    const hue=.225+r()*.063,sat=.33+r()*.17,lum=.25+r()*.13;
    const put=(x:number,y:number,z:number,sx:number,sy:number,sz:number,spin:number,shade:number)=>{
      o.position.set(x,y,z);o.rotation.set((r()-.5)*.22,spin,(r()-.5)*.24);o.scale.set(sx,sy,sz);o.updateMatrix();const i=t.detail?ni++:ci++;mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,tint.setHSL(hue+(r()-.5)*.022,sat,Math.max(.16,Math.min(.49,lum+shade))));
    };
    // Full central mass gives depth behind smaller perimeter clusters; the
    // canopy remains irregular and supported by branches, never a lone sphere.
    put(tx,t.b+t.h*.79,tz,t.r*.65,t.h*.27,t.r*.62,theta,.025);
    for(let i=1;i<count;i++){
      const ang=theta+i*2.399963+(r()-.5)*.30,upper=i%3===0;
      const reach=t.r*(upper?.31+.18*r():.48+.24*r()),scale=.45+.14*r();
      put(tx+Math.cos(ang)*reach,t.b+t.h*(upper?.89+.07*r():.69+.12*r()),tz+Math.sin(ang)*reach,t.r*scale,t.h*(.17+.06*r()),t.r*scale*(.84+.26*r()),ang,(upper?.04:-.02)+(r()-.5)*.07);
    }
    if(t.detail&&leafSprays){o.position.set(tx,t.b+t.h*.79,tz);o.rotation.set(0,theta,0);o.scale.set(t.r*1.15,t.h*.31,t.r*1.15);o.updateMatrix();leafSprays.setMatrixAt(li,o.matrix);leafSprays.setColorAt(li++,tint.setHSL(hue,sat,lum+.04));}
  }
  for(const [mesh,name] of [[trunks,"Surveyed trunks and tapered branches"],[crowns,"Clustered canopy (bounded coarse detail)"],[nearCrowns,"Nearby irregular canopy clusters"],[leafSprays,"Nearby original geometric leaf silhouettes"]] as const){
    if(!mesh)continue;mesh.name=name;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();g.add(mesh);
  }
  return g;
}
