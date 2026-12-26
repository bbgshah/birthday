// Exact offline preparation sidecar; Vite bundles the one existing source.
// No remote survey requests, extra texture, cache, or runtime asset fetch.
import sidecar from "../../scripts/nyc-roof-study/roof-runtime-patch-preview.json" with {type:"json"};
import type {Building,Manifest,Tile} from "./model.ts";

type Point=[number,number,number];
type Triangle=[number,number,number];
type RoofMesh={vertices:Point[];triangles:Triangle[]};
export type RoofPatch={bin:number;doittId:number;tupleSha256:string;baseDm:number;heightDm:number;year:number;approx:number;measured:RoofMesh;fallback:RoofMesh;areaM2:{footprint:number;measured:number;fallback:number}};
const tileID="7,4",pack="row-+01-00.bin",offset=16757,length=28997;
const compressedSHA="20ab9d9840bb7c92f3ab39b1aa4575b212bfc50a7c23922262e0497a0302a4a8";
const expected=new Map<number,{sha:string;measured:number;fallback:number}>([
  [1011753,{sha:"47d8ed5a446c3cdddd0c0674ff1a62430f8ffded8b4312acc371b86e9b92180e",measured:84,fallback:44}],
  [1011855,{sha:"3cc2adc7bf3fc4138e2e44244ea923d65cf9b42608cf56f79a619a94a301fe06",measured:74,fallback:36}],
  [1011862,{sha:"3cd511e6ec72baa7b039a3b7dad0d1ac0c7748a951f36283fb5c5869447fa478",measured:218,fallback:61}],
]);
type Prepared={patch:RoofPatch;tuple:string};
const prepared=new WeakMap<Tile,Map<Building,Prepared>>();
async function sha256(bytes:ArrayBuffer):Promise<string>{
  if(!globalThis.crypto?.subtle)throw new Error("SHA-256 unavailable");
  const hash=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,"0")).join("");
}
// The offline exporter proves exact polygon difference/overlap and source
// provenance. Runtime performs cheap structural/cap checks plus exact pack
// and building tuple fingerprints; it never attempts to repair geometry.
function meshArea(mesh:RoofMesh,top:number,flat:boolean,count:number):number|null{
  if(!Array.isArray(mesh.vertices)||!Array.isArray(mesh.triangles)||mesh.triangles.length!==count||
    mesh.vertices.length>160||!mesh.vertices.every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&
      v[0]>=0&&v[0]<=512&&v[2]>=0&&v[2]<=512&&(flat?v[1]===top:Math.abs(v[1]-top)<=1.5)))return null;
  let area=0;
  for(const t of mesh.triangles){
    if(!Array.isArray(t)||t.length!==3||new Set(t).size!==3||
      !t.every(i=>Number.isInteger(i)&&i>=0&&i<mesh.vertices.length))return null;
    const [a,b,c]=t.map(i=>mesh.vertices[i]);
    const up=((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]))/2;
    if(!Number.isFinite(up)||up<=1e-8)return null;
    area+=up;
  }
  return area;
}
function validPatch(p:RoofPatch,b:Building):boolean{
  const [h,base,year,id,approx]=b,exp=expected.get(id);
  if(!exp||p.bin!==id||p.tupleSha256!==exp.sha||p.heightDm!==h||p.baseDm!==base||p.year!==year||
    p.approx!==approx||approx!==0||year>=2017)return false;
  const top=(h+base)/10,measured=meshArea(p.measured,top,false,exp.measured),fallback=meshArea(p.fallback,top,true,exp.fallback);
  if(measured===null||fallback===null||!Object.values(p.areaM2).every(Number.isFinite))return false;
  const eps=Math.max(1e-5,p.areaM2.footprint*1e-7);
  return Math.abs(measured-p.areaM2.measured)<=eps&&Math.abs(fallback-p.areaM2.fallback)<=eps&&
         Math.abs(measured+fallback-p.areaM2.footprint)<=eps;
}
/** Validate only the targeted existing gzip member, using bytes already fetched
 * by getTile. Missing crypto, stale source/tuple, or any invalid patch leaves
 * every original roof cap untouched. No extra network or collision changes. */
export async function prepareRoofPatches(tile:Tile,compressed:ArrayBuffer,manifest:Manifest):Promise<void>{
  if(tile.id!==tileID)return;
  prepared.delete(tile);
  try{
    const ref=manifest.tiles[tileID];
    if(!ref||ref[0]!==pack||ref[1]!==offset||ref[2]!==length||compressed.byteLength!==length||
      sidecar.schema!==1||sidecar.tileId!==tileID||sidecar.tileOriginM[0]!==3584||sidecar.tileOriginM[1]!==2048||
      sidecar.source.pack!==pack||sidecar.source.offset!==offset||sidecar.source.length!==length||
      sidecar.source.compressedSha256!==compressedSHA||sidecar.source.surveyYear!==2017||
      sidecar.buildings.length!==expected.size||await sha256(compressed)!==compressedSHA)return;
    const verified=new Map<Building,Prepared>();
    const unique=new Set<number>();
    for(const raw of sidecar.buildings){
      const p=raw as unknown as RoofPatch;
      if(unique.has(p.bin)||!expected.has(p.bin))return;unique.add(p.bin);
      const matches=tile.b.filter(b=>b[3]===p.bin);
      if(matches.length!==1)return;
      const b=matches[0],tuple=JSON.stringify(b);
      if(!validPatch(p,b)||await sha256(new TextEncoder().encode(tuple).buffer as ArrayBuffer)!==p.tupleSha256)return;
      verified.set(b,{patch:p,tuple});
    }
    if(verified.size===expected.size)prepared.set(tile,verified);
  }catch{/* never fail the normal mapped tile because an optional roof is unavailable */}
}
export function roofPatchFor(tile:Tile,building:Building):RoofPatch|undefined{
  const entry=tile.id===tileID?prepared.get(tile)?.get(building):undefined;
  return entry&&entry.tuple===JSON.stringify(building)?entry.patch:undefined;
}
