import type {Building,Manifest,Tile} from "./model.ts";

export const DETAIL_MANIFEST_SHA="76fd3739187d1e20114ce0b4b3e5c3acb3f68cb592e674b22ba2673ba3654781";
const TEMPLATE_SHA="52bd19ad5db7489b60a32cef0925d1aa0b256ab5fdf475c2d9857fa860c064c5";
const BASE_MANIFEST_GIT="356b74e0b7354d2ed1a96736c9e6e8c1c09afce2";
const MAX_PACK=650000,MAX_COMPRESSED=131072,MAX_DECODED=4_000_000;
const CACHE_BYTES=4*1024*1024;
const PROFILES=["neutral","residential","walkup","elevator","mixed","commercial","industrial","civic","utility","plain"] as const;
type Profile=typeof PROFILES[number];
const FIELDS=["partIndex","bin","tupleSha256","doittId","bbl","class","landUse","confidence","metadataReason","dimensions","footprintEditedYear","footprintAreaM2","geometryReason","facadeRecipe","roofPolicy"];
type Ref={pack:string;offset:number;length:number;compressedSha256:string;decodedSha256:string;counts:{parts:number}};
type Pack={bytes:number;sha256:string};
type Index={schema:1;tileSizeM:512;tileCount:number;partCount:number;fields:string[];baseGitPins:Record<string,string>;packs:Record<string,Pack>;tiles:Record<string,Ref>;templates:{file:string;bytes:number;sha256:string}};
type WindowShape={left:number;bottom:number;right:number;top:number};
export type DetailRecipe={profile:Profile;bands:number;bays:readonly number[];floorHint:number|null;window:WindowShape;qualified:true};
export type TileDetail={recipes:ReadonlyMap<Building,DetailRecipe>;parts:number;fallbacks:number};
type Assets={manifest:string;templates:string;packs:Readonly<Record<string,string>>};
const packName=(s:unknown):s is string=>typeof s==="string"&&/^detail-row-[+-][0-9]+-[0-9]+\.bin$/.test(s);
const shaFormat=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
const uint=(x:unknown):x is number=>Number.isSafeInteger(x)&&Number(x)>=0;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
function requireDetail(p:unknown,msg:string):asserts p{if(!p)throw new Error("Building detail "+msg)}
async function sha(bytes:Uint8Array){
  requireDetail(typeof crypto!=="undefined"&&!!crypto.subtle,"integrity unavailable.");
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes.slice().buffer))].map(n=>n.toString(16).padStart(2,"0")).join("");
}
function parse(bytes:Uint8Array):unknown{return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes))}
async function readBounded(res:Response,limit:number){
  const declared=res.headers.get("content-length");
  if(declared!==null)requireDetail(/^\d+$/.test(declared)&&Number(declared)<=limit,"response too large.");
  if(!res.body)throw new Error("Building detail missing response.");
  const reader=res.body.getReader(),chunks:Uint8Array[]=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;requireDetail(size<=limit,"response too large.");chunks.push(value)}}
  finally{try{await reader.cancel()}catch{/* already closed */}}
  const out=new Uint8Array(size);let at=0;for(const chunk of chunks){out.set(chunk,at);at+=chunk.length}return out;
}
async function checked(bytes:Uint8Array,expected:string){requireDetail(await sha(bytes)===expected,"hash mismatch.")}
function edgeLengths(b:Building){
  const lengths:number[]=[];
  for(const r of b[5]){
    let n=r.length;requireDetail(n>=6&&n%2===0&&r.every(Number.isSafeInteger),"invalid footprint tuple.");
    if(n>=8&&r[0]===r[n-2]&&r[1]===r[n-1])n-=2;
    requireDetail(n>=6,"invalid ring.");
    for(let k=0;k<n;k+=2){const j=(k+2)%n;lengths.push(Math.hypot(r[j]-r[k],r[j+1]-r[k+1])/10)}
  }
  return lengths;
}
const USE_PROFILES:Record<string,Profile>={"00":"neutral","01":"residential","02":"walkup","03":"elevator","04":"mixed","05":"commercial","06":"industrial","07":"utility","08":"civic","09":"plain","10":"plain","11":"plain"};
export function validateIndex(raw:unknown,base:Manifest):Index{
  requireDetail(record(raw),"manifest shape.");
  const m=raw as unknown as Index;
  requireDetail(m.schema===1&&m.tileSizeM===512&&m.tileCount===334&&m.partCount===45168&&JSON.stringify(m.fields)===JSON.stringify(FIELDS)&&m.baseGitPins?.["manifest.json"]===BASE_MANIFEST_GIT,"manifest identity.");
  requireDetail(record(m.tiles)&&record(m.packs)&&Object.keys(m.tiles).length===334&&Object.keys(m.packs).length===15&&Object.keys(base.tiles).length===334,"manifest inventory.");
  requireDetail(m.templates?.file==="facade-templates.json"&&m.templates.bytes===15173&&m.templates.sha256===TEMPLATE_SHA,"template pin.");
  const ranges=new Map<string,[number,number][]>();let parts=0;
  for(const [name,p] of Object.entries(m.packs)){requireDetail(packName(name)&&uint(p.bytes)&&p.bytes>0&&p.bytes<=MAX_PACK&&shaFormat(p.sha256),"pack identity.");ranges.set(name,[])}
  for(const [id,r] of Object.entries(m.tiles)){
    const baseRef=base.tiles[id],p=m.packs[r.pack];
    requireDetail(!!baseRef&&packName(r.pack)&&!!p&&r.pack==="detail-"+baseRef[0]&&uint(r.offset)&&uint(r.length)&&r.length>0&&r.length<=MAX_COMPRESSED&&r.offset+r.length<=p.bytes&&shaFormat(r.compressedSha256)&&shaFormat(r.decodedSha256)&&r.counts?.parts===baseRef[3],"tile identity/range.");
    ranges.get(r.pack)!.push([r.offset,r.offset+r.length]);parts+=r.counts.parts;
  }
  for(const [name,rs] of ranges){rs.sort((a,b)=>a[0]-b[0]);requireDetail(rs.length>0&&rs[0][0]===0&&rs.at(-1)![1]===m.packs[name].bytes&&rs.every((r,i)=>!i||r[0]===rs[i-1][1]),"pack partition.")}
  requireDetail(parts===m.partCount,"part total.");return m;
}
export function validateTemplates(raw:unknown):ReadonlyMap<Profile,WindowShape>{
  requireDetail(record(raw)&&raw.schema===1&&record(raw.templates),"template schema.");
  const out=new Map<Profile,WindowShape>(),templates=(raw as {templates:Record<string,unknown>}).templates;
  for(const profile of PROFILES){
    const entry=templates[profile];requireDetail(record(entry),"profile template.");
    const t=(entry as Record<string,unknown>)["0"];requireDetail(record(t),"template LOD.");
    const {verticesUv:v,triangles:f,materialSlots:s}=t as Record<string,unknown>;
    requireDetail(Array.isArray(v)&&v.length<=44&&v.length>=4&&v.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=1))&&Array.isArray(f)&&f.length<=22&&Array.isArray(s)&&s.length===f.length,"template arrays.");
    const vertices=v as number[][],faces=f as number[][],slots=s as string[];
    const glass:number[][]=[];
    faces.forEach((tri,i)=>{
      requireDetail(Array.isArray(tri)&&tri.length===3&&tri.every(k=>uint(k)&&k<vertices.length)&&["wall","trim","glazing"].includes(slots[i]),"template index.");
      if(slots[i]==="glazing")for(const k of tri)glass.push(vertices[k]);
    });
    if(profile==="plain"){requireDetail(glass.length===0,"plain template.");continue}
    requireDetail(glass.length>0,"glazing template.");
    const left=Math.min(...glass.map(p=>p[0])),right=Math.max(...glass.map(p=>p[0])),bottom=Math.min(...glass.map(p=>p[1])),top=Math.max(...glass.map(p=>p[1]));
    requireDetail(left>=.1&&right<=.9&&bottom>=.1&&top<=.9&&right-left>=.25&&top-bottom>=.25,"glazing bounds.");
    out.set(profile,{left,right,bottom,top});
  }
  return out;
}
export async function validateTileDetail(raw:unknown,tile:Tile,templates:ReadonlyMap<Profile,WindowShape>):Promise<TileDetail>{
  requireDetail(record(raw)&&raw.schema===1&&raw.tileId===tile.id&&raw.partCount===tile.b.length&&Array.isArray(raw.parts)&&raw.parts.length===tile.b.length,"tile parts.");
  const rows=(raw as {parts:unknown[][]}).parts,recipes=new Map<Building,DetailRecipe>();let fallbacks=0;
  for(let start=0;start<rows.length;start+=32){
    await Promise.all(rows.slice(start,start+32).map(async(r,j)=>{
      const i=start+j,b=tile.b[i];
      requireDetail(Array.isArray(r)&&r.length===FIELDS.length&&r[0]===i&&r[1]===b[3]&&shaFormat(r[2]),"part identity.");
      requireDetail(await sha(new TextEncoder().encode(JSON.stringify(b)))===r[2],"tuple fingerprint.");
      const use=r[6],confidence=r[7],dimensions=r[9],roof=r[14],recipe=r[13];
      requireDetail(typeof use==="string"&&Object.hasOwn(USE_PROFILES,use)&&["unknown","unique_single_building_lot"].includes(String(confidence))&&["original_flat_cap","prior_historic_patch","unchanged_original_fallback"].includes(String(roof))&&record(recipe),"part fields.");
      const mode=recipe.mode;
      requireDetail(["original_fallback","plain_cap_and_wall","procedural_partition"].includes(String(mode)),"recipe mode.");
      // Unknown administrative use, invalid/parcel/estimated/plain records
      // preserve the existing original runtime detail; no reconstructed roof.
      if(mode!=="procedural_partition"){fallbacks++;return}
      const lengths=edgeLengths(b),profile=recipe.profile,bands=recipe.bands,bays=recipe.bays,floorHint=recipe.floorHint;
      requireDetail(typeof profile==="string"&&profile===USE_PROFILES[use]&&PROFILES.includes(profile as Profile)&&uint(bands)&&bands>=1&&bands<=40&&Array.isArray(bays)&&bays.length===lengths.length&&bays.every((v,k)=>uint(v)&&v<=16&&(!v||(lengths[k]>=1.4&&lengths[k]/v>=.7)))&&bays.reduce((n,v)=>n+v,0)*bands<=256,"recipe bounds.");
      requireDetail(floorHint===null||uint(floorHint)&&floorHint>0&&b[0]/10/floorHint>=2.1&&b[0]/10/floorHint<=6,"floor hint.");
      if(confidence!=="unique_single_building_lot"||dimensions!=="official_match"||use==="00"||b[4]||!templates.has(profile as Profile)){fallbacks++;return}
      recipes.set(b,{profile:profile as Profile,bands:bands as number,bays:(bays as number[]).slice(),floorHint:floorHint as number|null,window:templates.get(profile as Profile)!,qualified:true});
    }));
  }
  return {recipes,parts:rows.length,fallbacks};
}
function browserAssets():Assets{
  // Vite emits the original offline packs by their content-hashed URLs.
  // No duplicate checked-in assets and no source metadata, Python or M1
  // downloads. Calling this function does not fetch any file.
  const files=import.meta.glob("../../offline/nyc-building-detail/{coverage-manifest.json,facade-templates.json,detail-row-*.bin}",{eager:true,query:"?url",import:"default"}) as Record<string,string>;
  const packs:Record<string,string>={};let manifest="",templates="";
  for(const [path,url] of Object.entries(files)){const name=path.slice(path.lastIndexOf("/")+1);if(name==="coverage-manifest.json")manifest=url;else if(name==="facade-templates.json")templates=url;else if(packName(name))packs[name]=url}
  return {manifest,templates,packs};
}
export class CityDetailSidecars{
  private manifest?:Promise<{index:Index;templates:ReadonlyMap<Profile,WindowShape>}>;
  private cache=new Map<string,Uint8Array>();private bytes=0;
  private inflight=new Map<string,Promise<void>>();
  private disposed=false;
  private resolved?:Assets;
  private controllers=new Set<AbortController>();
  private readonly assets?:Assets;private readonly request:typeof fetch;
  constructor(assets?:Assets,request:typeof fetch=(input,init)=>fetch(input,init)){this.assets=assets;this.request=request}
  private config(){return this.resolved??=(this.assets??browserAssets())}
  private async fetchBytes(url:string,limit:number,headers?:HeadersInit){
    requireDetail(!this.disposed,"loader disposed.");
    const ctrl=new AbortController();this.controllers.add(ctrl);
    const timer=setTimeout(()=>ctrl.abort(),10000);
    try{
      const res=await this.request(url,{headers,cache:"force-cache",signal:ctrl.signal});
      requireDetail(res.status===200||res.status===206,"asset unavailable.");
      const bytes=await readBounded(res,limit);
      return {status:res.status,headers:res.headers,bytes};
    }finally{clearTimeout(timer);this.controllers.delete(ctrl)}
  }
  private async init(base:Manifest){
    const a=this.config();
    requireDetail(!!a.manifest&&!!a.templates,"asset URLs missing.");
    const [mr,tr]=await Promise.all([this.fetchBytes(a.manifest,300000),this.fetchBytes(a.templates,20000)]);
    requireDetail(mr.status===200&&tr.status===200,"manifest unavailable.");
    const mb=mr.bytes,tb=tr.bytes;
    await Promise.all([checked(mb,DETAIL_MANIFEST_SHA),checked(tb,TEMPLATE_SHA)]);
    return {index:validateIndex(parse(mb),base),templates:validateTemplates(parse(tb))};
  }
  private async member(index:Index,ref:Ref):Promise<Uint8Array>{
    requireDetail(!this.disposed,"loader disposed.");
    const name=ref.pack,pack=index.packs[name],url=this.config().packs[name];
    requireDetail(!!url,"pack URL missing.");
    const existing=this.inflight.get(name);if(existing)await existing;
    const cached=this.cache.get(name);
    if(cached){this.cache.delete(name);this.cache.set(name,cached);return cached.slice(ref.offset,ref.offset+ref.length)}
    let done!:()=>void;const busy=new Promise<void>(r=>{done=r});this.inflight.set(name,busy);
    try{
      const res=await this.fetchBytes(url,pack.bytes,{Range:"bytes="+ref.offset+"-"+(ref.offset+ref.length-1)});
      requireDetail(!this.disposed,"loader disposed.");
      if(res.status===206){
        requireDetail(res.headers.get("content-range")===`bytes ${ref.offset}-${ref.offset+ref.length-1}/${pack.bytes}`,"range response.");
        const b=res.bytes;requireDetail(b.length===ref.length,"range length.");return b;
      }
      requireDetail(res.status===200,"pack unavailable.");
      const b=res.bytes;requireDetail(b.length===pack.bytes,"pack length.");await checked(b,pack.sha256);
      requireDetail(!this.disposed,"loader disposed.");
      while(this.bytes+b.length>CACHE_BYTES&&this.cache.size){const k=this.cache.keys().next().value!;this.bytes-=this.cache.get(k)!.length;this.cache.delete(k)}
      this.cache.set(name,b);this.bytes+=b.length;return b.slice(ref.offset,ref.offset+ref.length);
    }finally{this.inflight.delete(name);done()}
  }
  async load(base:Manifest,tile:Tile):Promise<TileDetail>{
    requireDetail(!this.disposed,"loader disposed.");
    const {index,templates}=await (this.manifest??=this.init(base));
    const ref=index.tiles[tile.id];requireDetail(!!ref&&ref.counts.parts===tile.b.length,"tile mismatch.");
    const bytes=await this.member(index,ref);await checked(bytes,ref.compressedSha256);
    requireDetail(typeof DecompressionStream==="function"&&!this.disposed,"gzip unavailable.");
    const stream=new Blob([bytes.slice().buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
    const raw=await readBounded(new Response(stream),MAX_DECODED);await checked(raw,ref.decodedSha256);
    requireDetail(!this.disposed,"loader disposed.");return validateTileDetail(parse(raw),tile,templates);
  }
  stats(){return {sidecarPackBytes:this.bytes}}
  dispose(){this.disposed=true;for(const c of this.controllers)c.abort();this.controllers.clear();this.cache.clear();this.bytes=0}
}
