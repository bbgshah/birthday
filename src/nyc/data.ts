import type { Manifest, Tile } from "./model.ts";
import { GRID,TILE } from "./model.ts";
import {prepareRoofPatches} from "./roof-patches.ts";
import {download, PackCache, readLimited} from "./pack-cache.ts";
const BASE=()=>import.meta.env.BASE_URL+"nyc-data/";
export async function decompressData(bytes:ArrayBuffer):Promise<unknown>{
  if(typeof DecompressionStream!=="function")throw new Error("This browser needs built-in gzip decoding.");
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await readLimited(new Response(stream),1_000_000)));
}
let manifestPromise:Promise<Manifest>|undefined;
export function getManifest():Promise<Manifest>{
  if(!manifestPromise)manifestPromise=download(BASE()+"manifest.json",500000).then(({bytes})=>{
    const m=JSON.parse(new TextDecoder().decode(bytes)) as Manifest;
    if(m.version!==1||m.tileSize!==TILE||m.gridStep!==GRID||!m.tiles||!m.packSizes||!Array.isArray(m.bounds))throw Error("Map inventory incompatible.");
    return m;
  }).catch(e=>{manifestPromise=undefined;throw e});
  return manifestPromise;
}
const packs=new PackCache();
export function mapCacheStats(){return packs.stats()}
async function bytesFor(m:Manifest,id:string){
  const [name,offset,length]=m.tiles[id]??[];
  if(typeof name!=="string"||!/^row-[+-][0-9]+-[0-9]+[.]bin$/.test(name))throw Error("Unknown city chunk.");
  return packs.member(BASE()+name,m.packSizes[name],offset,length);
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
    }).catch(e=>{
      if(tilePromises.get(id)===p){
        tilePromises.delete(id);
        const ref=m.tiles[id];
        if(ref)packs.invalidate(BASE()+ref[0],ref[1]);
      }
      throw e;
    });
    tilePromises.set(id,p)
  }
  return p;
}
export function evictTile(id:string){tilePromises.delete(id)}
export type MapOverview={land:number[][][];roads:[number,number,number[]][]};
let mapPromise:Promise<MapOverview>|undefined;
export function getOverview(){
  return mapPromise??=download(BASE()+"map.json.gz",500000)
    .then(({bytes})=>decompressData(bytes) as Promise<MapOverview>)
    .catch(e=>{mapPromise=undefined;throw e});
}
