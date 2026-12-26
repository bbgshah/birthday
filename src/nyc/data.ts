import type { Manifest, Tile } from "./model.ts";
import { GRID,TILE } from "./model.ts";
import {prepareRoofPatches} from "./roof-patches.ts";
const BASE=()=>import.meta.env.BASE_URL+"nyc-data/";
export async function decompressData(bytes:ArrayBuffer):Promise<unknown>{
  if(typeof DecompressionStream!=="function")throw new Error("This browser needs built-in gzip decoding.");
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(stream).text());
}
let manifestPromise:Promise<Manifest>|undefined;
export function getManifest():Promise<Manifest>{
  if(!manifestPromise)manifestPromise=fetch(BASE()+"manifest.json",{cache:"force-cache"}).then(async r=>{
    if(!r.ok)throw Error("Map inventory unavailable.");
    const m=await r.json() as Manifest;
    if(m.version!==1||m.tileSize!==TILE||m.gridStep!==GRID||!m.tiles||!m.packSizes||!Array.isArray(m.bounds))throw Error("Map inventory incompatible.");
    return m;
  }).catch(e=>{manifestPromise=undefined;throw e});
  return manifestPromise;
}
const wholePacks=new Map<string,ArrayBuffer>();let wholeBytes=0;
const PACK_LIMIT=8*1024*1024;
async function bytesFor(m:Manifest,id:string):Promise<ArrayBuffer>{
  const [name,offset,length]=m.tiles[id]??[];
  if(typeof name!=="string"||!/^row-[+-][0-9]+-[0-9]+[.]bin$/.test(name)||!Number.isInteger(offset)||!Number.isInteger(length)||length<1||offset<0||offset+length>m.packSizes[name])throw Error("Unknown city chunk.");
  const full=wholePacks.get(name);if(full)return full.slice(offset,offset+length);
  const res=await fetch(BASE()+name,{headers:{Range:"bytes="+offset+"-"+(offset+length-1)},cache:"force-cache"});
  if(!(res.ok||res.status===206))throw Error("City chunk unavailable.");
  const b=await res.arrayBuffer();
  if(res.status===206){if(b.byteLength!==length)throw Error("Incomplete city chunk.");return b}
  if(b.byteLength!==m.packSizes[name])throw Error("Invalid city pack.");
  if(b.byteLength<=PACK_LIMIT){
    while(wholeBytes+b.byteLength>PACK_LIMIT&&wholePacks.size){
      const k=wholePacks.keys().next().value as string;wholeBytes-=wholePacks.get(k)!.byteLength;wholePacks.delete(k)
    }
    wholePacks.set(name,b);wholeBytes+=b.byteLength;
  }
  return b.slice(offset,offset+length);
}
const tilePromises=new Map<string,Promise<Tile>>();
export function getTile(m:Manifest,id:string):Promise<Tile>{
  let p=tilePromises.get(id);
  if(!p){
    p=bytesFor(m,id).then(async bytes=>{
      const t=await decompressData(bytes) as Tile;
      if(t.v!==1||t.id!==id||t.grid.length!==(TILE/GRID+1)**2||!Array.isArray(t.b)||!Array.isArray(t.coast)||!Array.isArray(t.roads))throw Error("Invalid city chunk.");
      await prepareRoofPatches(t,bytes,m);
      return t
    }).catch(e=>{tilePromises.delete(id);throw e});
    tilePromises.set(id,p)
  }
  return p;
}
export function evictTile(id:string){tilePromises.delete(id)}
export type MapOverview={land:number[][][];roads:[number,number,number[]][]};
let mapPromise:Promise<MapOverview>|undefined;
export function getOverview(){
  return mapPromise??=fetch(BASE()+"map.json.gz",{cache:"force-cache"}).then(async r=>{if(!r.ok)throw Error("Map overview unavailable.");return await decompressData(await r.arrayBuffer()) as MapOverview}).catch(e=>{mapPromise=undefined;throw e});
}
