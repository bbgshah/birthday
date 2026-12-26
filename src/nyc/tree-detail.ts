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
// Deterministic original bark and leaf-cluster atlases, not photographic or
// species-identification data. The leaf map has straight RGBA, alpha tested
// opaque-depth rendering (no sorting or expensive blended foliage).
const TEX=256;
function physicalTexture(pixels:Uint8Array,repeat=false){
  const t=new THREE.DataTexture(pixels,TEX,TEX,THREE.RGBAFormat);
  t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;t.wrapS=t.wrapT=repeat?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.needsUpdate=true;return t;
}
function textureNoise(x:number,y:number){let n=Math.imul(x+11,374761393)^Math.imul(y+7,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
function foliageAtlas(){
  const data=new Uint8Array(TEX*TEX*4),r=rng(61819);
  for(let i=0;i<data.length;i+=4){data[i]=68;data[i+1]=103;data[i+2]=43;}
  // Small woody twig with alternating leaves. Each leaf has a tapered tip,
  // lightly serrated perimeter, side vein hints and asymmetric lighting.
  const line=(ax:number,ay:number,bx:number,by:number,width:number,c:number[])=>{
    const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy;
    for(let y=Math.max(0,Math.floor(Math.min(ay,by)-width));y<Math.min(TEX,Math.ceil(Math.max(ay,by)+width));y++)for(let x=Math.max(0,Math.floor(Math.min(ax,bx)-width));x<Math.min(TEX,Math.ceil(Math.max(ax,bx)+width));x++){
      const t=Math.min(1,Math.max(0,((x-ax)*dx+(y-ay)*dy)/len)),d=Math.hypot(x-ax-t*dx,y-ay-t*dy);if(d>width)continue;const i=(y*TEX+x)*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=Math.round(Math.min(1,width-d+.4)*255);
    }
  };
  line(31,29,221,219,1.6,[98,83,54]);
  const leaf=(cx:number,cy:number,ax:number,ay:number,l:number,w:number,base:number[])=>{
    const norm=Math.hypot(ax,ay);ax/=norm;ay/=norm;
    for(let py=Math.max(0,Math.floor(cy-l-w));py<Math.min(TEX,Math.ceil(cy+l+w));py++)for(let px=Math.max(0,Math.floor(cx-l-w));px<Math.min(TEX,Math.ceil(cx+l+w));px++){
      const dx=px-cx,dy=py-cy,u=(dx*ax+dy*ay)/l,v=(-dx*ay+dy*ax)/w;if(Math.abs(u)>=1)continue;
      const border=Math.sqrt(1-u*u)*(.94-.19*u)*(1+.045*Math.sin(u*34+v*5));const edge=(border-Math.abs(v))*w;if(edge<=-.45)continue;
      const n=textureNoise(px,py),vein=1-Math.min(1,Math.abs(v)*20),side=1-Math.min(1,Math.abs(Math.sin((u+Math.abs(v)*.65)*21))*7),shade=.83+.18*(1-v)/2+.09*n+.075*vein+.025*side+.05*Math.sin(u*5+v*3);
      const i=(py*TEX+px)*4,a=Math.round(Math.min(1,Math.max(0,edge+.5))*255);if(a<data[i+3])continue;
      data[i]=Math.round(base[0]*shade+18*vein);data[i+1]=Math.round(base[1]*shade+16*vein);data[i+2]=Math.round(base[2]*shade+9*vein);data[i+3]=a;
    }
  };
  for(let k=0;k<12;k++){
    const t=.07+k*.079,s=k%2?1:-1,tx=31+190*t,ty=29+190*t,angle=Math.PI/4+s*(.98+r()*.40),lx=Math.cos(angle),ly=Math.sin(angle),length=17+r()*12,width=8+r()*5;
    const cx=tx+lx*(length+5),cy=ty+ly*(length+5);line(tx,ty,cx-lx*length*.8,cy-ly*length*.8,1,[85,104,46]);
    leaf(cx,cy,lx,ly,length,width,[61+r()*46,97+r()*55,35+r()*30]);
  }
  leaf(224,224,.71,.71,22,10,[99,142,58]);return physicalTexture(data);
}
function barkAtlas(){
  const data=new Uint8Array(TEX*TEX*4);
  for(let y=0;y<TEX;y++)for(let x=0;x<TEX;x++){
    const u=x/TEX*Math.PI*2,v=y/TEX*Math.PI*2,warp=u+.056*Math.sin(v*2+Math.sin(u*3))+.028*Math.sin(v*7+u*4),ridge=Math.pow(Math.abs(Math.sin(warp*17+.9*Math.sin(warp*7))),.45),fine=Math.abs(Math.sin(warp*47+Math.sin(v*3+u*2))),mottling=.8+.17*Math.sin(u*5+v*3)*Math.cos(v*4-u*6)+textureNoise(x,y)*.15,shade=(.43+.43*ridge+.13*fine)*mottling;
    const i=(y*TEX+x)*4;data[i]=Math.round(157*shade);data[i+1]=Math.round(139*shade);data[i+2]=Math.round(116*shade);data[i+3]=255;
  }
  const t=physicalTexture(data,true);t.repeat.set(1,2);return t;
}
export function createTreeDetailMaterials(){
  return {closeFoliage:new THREE.MeshStandardMaterial({map:foliageAtlas(),alphaTest:.38,side:THREE.DoubleSide,depthWrite:true,transparent:false,roughness:.98,metalness:0}),closeBark:new THREE.MeshStandardMaterial({map:barkAtlas(),roughness:1,metalness:0})};
}
export function realisticTreeBudget(mobile:boolean){return {trees:mobile?2:8,radius:35,cards:mobile?54:132,branches:mobile?4:7,twigs:mobile?1:2};}
function buildCloseTrees(group:THREE.Group,trees:Tree[],m:ReturnType<typeof createTreeDetailMaterials>,mobile:boolean){
  if(!trees.length)return;
  const b=realisticTreeBudget(mobile),n=trees.length,wood=new THREE.InstancedMesh(new THREE.CylinderGeometry(.61,1,1,mobile?7:10),m.closeBark,n*(1+b.branches*(1+b.twigs))),leaves=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),m.closeFoliage,n*b.cards);
  const o=new THREE.Object3D(),up=new THREE.Vector3(0,1,0),a=new THREE.Vector3(),end=new THREE.Vector3(),d=new THREE.Vector3(),tint=new THREE.Color();let wi=0,li=0;
  const limb=(x:number,y:number,z:number,xx:number,yy:number,zz:number,r:number,shade:number)=>{a.set(x,y,z);end.set(xx,yy,zz);d.copy(end).sub(a);const length=d.length();o.position.copy(a).add(end).multiplyScalar(.5);o.quaternion.setFromUnitVectors(up,d.normalize());o.scale.set(r,length,r);o.updateMatrix();wood.setMatrixAt(wi,o.matrix);wood.setColorAt(wi++,tint.setScalar(shade));};
  for(const t of trees){
    const r=rng(t.seed^0x67a5c023),theta=r()*Math.PI*2,tr=Math.min(.48,Math.max(.055,t.dbh*.0127)),lean=(r()-.5)*t.r*.20,tx=t.x+Math.cos(theta)*lean,tz=t.z+Math.sin(theta)*lean;
    limb(t.x,t.b,t.z,tx,t.b+t.h*.76,tz,tr,.75+r()*.25);
    const cluster:{x:number;y:number;z:number;ang:number}[]=[];
    for(let k=0;k<b.branches;k++){
      const ang=theta+k*2.399963+(r()-.5)*.36,upper=k%3===0,reach=t.r*(upper?.40+.27*r():.59+.26*r()),x=tx+Math.cos(ang)*reach,z=tz+Math.sin(ang)*reach,y=t.b+t.h*(upper?.82+.13*r():.68+.12*r()),start=t.b+t.h*(upper?.54+.10*r():.35+.15*r());
      limb(tx,start,tz,x,y,z,tr*(.29+.17*r()),.72+r()*.24);cluster.push({x,y,z,ang});
      for(let i=0;i<b.twigs;i++){
        const a=ang+(i?1:-1)*(.32+r()*.5),length=t.r*(.21+r()*.18),xx=x+Math.cos(a)*length,zz=z+Math.sin(a)*length,yy=y+t.h*(.07+r()*.09);limb(x,y,z,xx,yy,zz,tr*(.09+r()*.08),.68+r()*.3);cluster.push({x:xx,y:yy,z:zz,ang:a});
      }
    }
    // Local branch-oriented leaf masses with open gaps and many depth layers.
    // Every card is several leaves on one twig, not a flat billboard tree.
    cluster.push({x:tx,y:t.b+t.h*.93,z:tz,ang:theta});
    for(let i=0;i<b.cards;i++){
      const c=cluster[i%cluster.length],ang=r()*Math.PI*2,yy=(r()-.5)*t.h*.22,spread=t.r*(.12+r()*.26),x=c.x+Math.cos(ang)*spread,z=c.z+Math.sin(ang)*spread;
      o.position.set(x,c.y+yy,z);o.rotation.set((r()-.5)*2.6,ang+(r()-.5)*1.3,(r()-.5)*2.8);
      const width=t.r*(.30+r()*.32);o.scale.set(width,width*(.75+r()*.5),1);o.updateMatrix();leaves.setMatrixAt(li,o.matrix);
      // Different branch positions temper repeated leaf colours without a
      // species claim, oversaturated green, or large spherical crown facets.
      leaves.setColorAt(li++,tint.setRGB(.74+r()*.25,.76+r()*.23,.69+r()*.23));
    }
  }
  for(const mesh of [wood,leaves]){mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();}
  // Names intentionally do not match the city shadow-caster rules: dense
  // cutout leaf cards should not multiply the desktop shadow draw overhead.
  wood.name="Nearby textured woody limbs";leaves.name="Nearby alpha-tested leaf sprays";group.add(wood,leaves);
}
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
export function buildTreeDetail(tile:Tile,m:CityMaterials,mobile:boolean,height:(x:number,z:number)=>number,focus:Focus={x:TILE/2,z:TILE/2},realistic=false){
  const g=new THREE.Group();g.name="Surveyed street trees: approximate organic crown and branch detail";
  const budget=treeDetailBudget(mobile);
  const selected=tile.trees.map((row,index)=>({row,index,d:(row[0]/10-focus.x)**2+(row[1]/10-focus.z)**2})).sort((a,b)=>a.d-b.d||a.index-b.index).slice(0,budget.trees);
  let trees:Tree[]=selected.map(({row:[px,pz,dbh]})=>{
    const x=px/10,z=pz/10,b=height(x,z),d=Number.isFinite(dbh)?Math.max(0,dbh):0;
    return {x,z,b,dbh:d,h:Math.min(12,Math.max(3,2+d*.24)),r:Math.min(5.3,Math.max(1.4,1+d*.12)),seed:seedFor(px,pz,tile.id),detail:false};
  }).filter(t=>Number.isFinite(t.x+t.z+t.b));
  if(!trees.length)return g;
  const dist=(t:Tree)=>(t.x-focus.x)**2+(t.z-focus.z)**2;
  // Explicit high-fidelity quality only: use at most a few closest surveyed
  // trees, leave all other tree positions/medium LOD untouched.
  const cm=m as CityMaterials & ReturnType<typeof createTreeDetailMaterials>;
  if(realistic&&cm.closeFoliage&&cm.closeBark){const b=realisticTreeBudget(mobile),close=trees.filter(t=>dist(t)<=b.radius**2).sort((a,b)=>dist(a)-dist(b)).slice(0,b.trees),ids=new Set(close);buildCloseTrees(g,close,cm,mobile);trees=trees.filter(t=>!ids.has(t));if(!trees.length)return g;}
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
