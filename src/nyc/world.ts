import * as THREE from "three";
import {SkylineResidency} from "./skyline.ts";
import { getManifest,getTile,evictTile } from "./data.ts";
import { buildTileGeometry,disposeGroup } from "./mesh.ts";
import {buildFacadeDetail} from "./facade-detail.ts";
import {buildNearFacade} from "./near-facade.ts";
import {CityDetailSidecars,type TileDetail} from "./detail-sidecars.ts";
import {buildTreeDetail} from "./tree-detail.ts";
import {buildStreetDetail} from "./street-detail.ts";
import { createCityMaterials,disposeMaterials,prepareRealismMaterials } from "./materials.ts";
import { createPropertyGround } from "./property.ts";
import { CITY_SITE } from "./site.ts";
import { TILE,tileHeight,buildingBounds,insideMansionShell,intersectsBuilding,nearbyTiles,nearestStreet,surfaceAt,tileID,tileOrigin,type Manifest,type Tile,type BuildingCollision } from "./model.ts";
type Entry={tile:Tile;mesh:THREE.Group;collision:Map<string,BuildingCollision[]>;detail?:THREE.Group;detailKey?:string;sidecar?:TileDetail;sidecarState?:"pending"|"ready"|"failed"};
const COLLISION_CELL=24;
function collisionGrid(tile:Tile){
  const map=new Map<string,BuildingCollision[]>();
  for(const b of tile.b){
    const poly=b[5],bounds=buildingBounds(poly),v={poly,bounds};
    for(let x=Math.floor((bounds.x1-.5)/COLLISION_CELL);x<=Math.floor((bounds.x2+.5)/COLLISION_CELL);x++)
      for(let z=Math.floor((bounds.z1-.5)/COLLISION_CELL);z<=Math.floor((bounds.z2+.5)/COLLISION_CELL);z++){
        const k=x+","+z,a=map.get(k)??[];a.push(v);map.set(k,a);
      }
  }
  return map;
}
const nextFrame=()=>new Promise<void>(r=>requestAnimationFrame(()=>r()));
export class CityWorld {
  readonly root=new THREE.Group();
  readonly materials=createCityMaterials();
  manifest:Manifest|null=null;
  readonly entries=new Map<string,Entry>();
  readonly tiles=new Map<string,Tile>();
  private wanted=new Set<string>();
  private pending=new Set<string>();
  private failed=new Map<string,number>();
  private position:{x:number;z:number}={x:CITY_SITE.x,z:CITY_SITE.z};
  private lastUpdate=0;
  private disposed=false;
  private lowDetail=false;
  private realismDetail=false;
  private nearDetailsEnabled=true;
  private readonly sidecars=new CityDetailSidecars();
  private readonly sidecarPending=new Set<Entry>();
  private detailWanted=new Set<string>();
  private skyline:THREE.InstancedMesh|null=null;
  private skylineResidency:SkylineResidency|null=null;
  readonly property;
  private water:THREE.Mesh|null=null;
  error="";
  constructor(parent:THREE.Object3D,readonly mobile:boolean){
    parent.add(this.root);this.root.name="Manhattan geographic scene";
    this.property=createPropertyGround(this.materials);this.root.add(this.property);
  }
  async initialize(){
    const m=await getManifest();
    if(this.disposed)return m;
    this.manifest=m;
    const [x1,z1,x2,z2]=m.bounds;
    const sea=new THREE.Mesh(new THREE.PlaneGeometry(x2-x1+9000,z2-z1+9000),this.materials.water);
    sea.position.set((x1+x2)/2,-.14,(z1+z2)/2);sea.rotation.x=-Math.PI/2;sea.name="Water around the mapped Manhattan coastline";this.root.add(sea);this.water=sea;
    this.buildSkyline(m);this.update(this.position.x,this.position.z,true);return m;
  }
  private buildSkyline(m:Manifest){
    const count=Object.values(m.skyline).reduce((n,a)=>n+a.length,0);
    if(!count)return;
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),this.materials.far,count);
    mesh.name="Long-range actual-height skyline (coarse extent LOD)";
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.frustumCulled=false;
    const colors=[0xa1a9a5,0x91999b,0xa8a29a,0x718795,0xc6c0b3];let i=0;
    for(const rows of Object.values(m.skyline))for(let j=0;j<rows.length;j++){
      mesh.setColorAt(i++,new THREE.Color(colors[i%colors.length]));
    }
    this.skyline=mesh;this.root.add(mesh);
    this.skylineResidency=new SkylineResidency(mesh,m.skyline,new Set(this.entries.keys()));
  }
  private remove(id:string){
    const e=this.entries.get(id);if(!e)return;
    disposeGroup(e.mesh);this.entries.delete(id);this.tiles.delete(id);evictTile(id);this.skylineResidency?.setLoaded(id,false)
  }
  private baseTrees(e:Entry,visible:boolean){
    for(const child of e.mesh.children)if(child.name==="Surveyed street tree trunks"||child.name==="Original approximated tree crowns")child.visible=visible;
  }
  private removeDetail(e:Entry){
    if(e.detail){disposeGroup(e.detail);e.detail=undefined;e.detailKey=undefined;this.baseTrees(e,true);e.mesh.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh){mesh.castShadow=false;mesh.receiveShadow=false}})}
  }
  private requestSidecar(id:string,e:Entry){
    const base=this.manifest;
    if(!base||this.disposed||!this.realismDetail||e.sidecarState||this.sidecarPending.size>=(this.mobile?1:2))return;
    e.sidecarState="pending";this.sidecarPending.add(e);
    void this.sidecars.load(base,e.tile).then(detail=>{
      if(this.disposed||this.entries.get(id)!==e)return;
      if(!this.realismDetail||!this.detailWanted.has(id)){e.sidecarState=undefined;return}
      e.sidecar=detail;e.sidecarState="ready";
      // Leave the previous complete group mounted until the next ordinary
      // bounded streaming update rebuilds it once from accepted inputs.
      e.detailKey=undefined;
    }).catch(()=>{
      if(!this.disposed&&this.entries.get(id)===e)e.sidecarState="failed";
    }).finally(()=>this.sidecarPending.delete(e));
  }
  private updateDetails(x:number,z:number){
    // Relief and clustered crowns are built only for the current blocks.
    // Far skyline/other loaded blocks retain coarse batched materials.
    const active=[...this.entries.entries()].map(([id,e])=>{
      const o=tileOrigin(id),fx=x-o.x,fz=z-o.z;
      const d=Math.hypot(Math.max(0,-fx,fx-TILE),Math.max(0,-fz,fz-TILE));
      return {id,e,focus:{x:fx,z:fz},d};
    }).sort((a,b)=>a.d-b.d);
    const wanted=this.lowDetail||!this.nearDetailsEnabled?[]:active.filter(v=>v.d<85).slice(0,this.mobile?1:2);
    this.detailWanted=new Set(wanted.map(v=>v.id));
    for(const {id,e} of active){
      if(!this.detailWanted.has(id))this.removeDetail(e);
      if((!this.detailWanted.has(id)||!this.realismDetail)&&e.sidecarState==="ready"){e.sidecar=undefined;e.sidecarState=undefined}
    }
    for(const {id,e,focus} of wanted){
      if(e.detail)this.requestSidecar(id,e);
      const grid=this.realismDetail?26:64,key=Math.floor(focus.x/grid)+","+Math.floor(focus.z/grid)+","+this.realismDetail+","+(this.realismDetail&&!!e.sidecar);
      if(e.detail&&e.detailKey===key)continue;
      this.removeDetail(e);
      const detail=new THREE.Group();detail.name="Bounded detailed street geometry";
      const height=(u:number,v:number)=>tileHeight(e.tile,u,v);
      const facade=this.realismDetail?buildNearFacade(e.tile,this.materials,this.mobile,focus,e.sidecar):buildFacadeDetail(e.tile,this.materials,this.mobile,focus);
      detail.add(facade,buildTreeDetail(e.tile,this.materials,this.mobile,height,focus,this.realismDetail),buildStreetDetail(e.tile,this.materials,this.mobile,height,focus));
      e.mesh.add(detail);
      // Narrow shadow receivers and casters; only the detailed nearby tile is
      // considered when a desktop user explicitly enables Detail shadows.
      e.mesh.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh){mesh.receiveShadow=true;mesh.castShadow=/facade|massing|trim|crown|branches|street props|foliage|leaf|bark/i.test(mesh.name)}});
      e.detail=detail;e.detailKey=key;this.baseTrees(e,false);this.requestSidecar(id,e);
      break; // At most one new near-detail group per streaming update.
    }
  }
  update(x:number,z:number,force=false){
    this.position={x,z};if(!this.manifest||this.disposed)return;
    const t=performance.now();if(!force&&t-this.lastUpdate<180)return;this.lastUpdate=t;
    const max=this.lowDetail?(this.mobile?5:7):this.mobile?9:16,r=this.lowDetail||this.mobile?1:2;
    const ids=nearbyTiles(this.manifest,x,z,r,max);
    this.wanted=new Set(ids);
    // Stable small residency, no unbounded GPU or network cache.
    for(const id of this.entries.keys())if(!this.wanted.has(id))this.remove(id);
    this.updateDetails(x,z);
    const loadLimit=this.entries.size===0?1:this.mobile?1:2;
    for(const id of ids){
      if(this.pending.size>=loadLimit)break;
      if(this.entries.has(id)||this.pending.has(id)||(this.failed.get(id)??0)>t)continue;
      this.load(id);
    }
  }
  setDetailPolicy(low:boolean,realism:boolean,near=true){
    const detailed=realism&&!low&&near;
    if(this.lowDetail===low&&this.realismDetail===detailed&&this.nearDetailsEnabled===near)return;
    this.lowDetail=low;this.realismDetail=detailed;this.nearDetailsEnabled=near;
    if(detailed)prepareRealismMaterials(this.materials);
    this.update(this.position.x,this.position.z,true);
  }
  private async load(id:string){
    const m=this.manifest;if(!m)return;this.pending.add(id);
    try{
      const tile=await getTile(m,id);
      if(this.disposed||!this.wanted.has(id)){evictTile(id);return}
      await nextFrame();
      if(this.disposed||!this.wanted.has(id)){evictTile(id);return}
      const mesh=buildTileGeometry(tile,this.materials,this.mobile);
      const o=tileOrigin(id);mesh.position.set(o.x,0,o.z);
      this.root.add(mesh);this.entries.set(id,{tile,mesh,collision:collisionGrid(tile)});this.tiles.set(id,tile);
      this.skylineResidency?.setLoaded(id,true);this.failed.delete(id);this.error="";
    }catch(e){
      this.error=e instanceof Error?e.message:"Could not prepare city chunk.";
      this.failed.set(id,performance.now()+3500);evictTile(id);
    }finally{this.pending.delete(id);if(!this.disposed)this.update(this.position.x,this.position.z,true)}
  }
  async waitAt(x:number,z:number,timeout=25000){
    if(!this.manifest)await this.initialize();
    this.update(x,z,true);
    const id=tileID(x,z),start=performance.now();
    while(!this.entries.has(id)&&!this.disposed){
      if(performance.now()-start>timeout)throw Error(this.error||"Map chunk did not load.");
      await new Promise(r=>setTimeout(r,60));
      this.update(x,z,true);
    }
    return this.entries.has(id);
  }
  height(x:number,z:number){return surfaceAt(this.tiles,x,z)}
  walkable(x:number,z:number){
    if(this.height(x,z)===null||insideMansionShell(x,z))return false;
    for(const [id,e] of this.entries){
      const o=tileOrigin(id),lx=x-o.x,lz=z-o.z;
      const bucket=e.collision.get(Math.floor(lx/COLLISION_CELL)+","+Math.floor(lz/COLLISION_CELL));
      if(bucket?.some(b=>intersectsBuilding(b,lx,lz)))return false;
    }
    return true;
  }
  street(x:number,z:number){return nearestStreet(this.tiles.values(),x,z)}
  status(){const entries=[...this.entries.values()];const close=entries.filter(e=>e.detail);return {sidecarReady:close.filter(e=>e.sidecarState==="ready").length,sidecarTiles:close.filter(e=>!!e.sidecar).length,sidecarPending:this.sidecarPending.size,sidecarFailed:close.filter(e=>e.sidecarState==="failed").length,sidecarFallbacks:close.reduce((n,e)=>n+(e.sidecar?.fallbacks??0),0),sidecarRecipeEdges:close.reduce((n,e)=>n+Number(e.detail?.children[0]?.userData.sidecarRecipeEdges??0),0),sidecarQualifiedEdges:close.reduce((n,e)=>n+Number(e.detail?.children[0]?.userData.sidecarQualifiedEdges??0),0),...this.sidecars.stats(),loaded:this.entries.size,closePBR:[this.materials.closeBrick,this.materials.closeBrick2].filter(m=>!!m.userData.cc0Source).length,realism:this.realismDetail,facadeCells:[...this.entries.values()].reduce((n,e)=>n+Number(e.detail?.children[0]?.userData.cells??0),0),detailTiles:[...this.entries.values()].filter(e=>e.detail).length,pending:this.pending.size,total:Object.keys(this.manifest?.tiles??{}).length}}
  animate(seconds:number){if(this.materials.water.map){this.materials.water.map.offset.x=(seconds*.002)%1;this.materials.water.map.offset.y=(seconds*.0008)%1}}
  dispose(){
    if(this.disposed)return;this.disposed=true;this.sidecars.dispose();this.detailWanted.clear();
    for(const id of this.entries.keys())this.remove(id);
    if(this.skyline)this.skyline.geometry.dispose();if(this.water)this.water.geometry.dispose();
    this.property.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh)m.geometry.dispose()});
    this.root.removeFromParent();disposeMaterials(this.materials);
  }
}
