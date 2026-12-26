import {LIGHT_LAYERS,type LightLayer} from "./light-fixtures.ts";

export type Triple=[number,number,number];
export type ProbeVolume={layer:LightLayer;origin:Triple;size:Triple;step:number;colors:Triple;bytes:number};
const MAX_FIELD_BYTES=32*1024*1024;
const MAX_AXIS=256;
function triple(value:unknown,predicate:(n:number)=>boolean):value is Triple{
 return Array.isArray(value)&&value.length===3&&value.every(n=>typeof n==="number"&&Number.isFinite(n)&&predicate(n));
}
export function parseLightProbeData(buffer:ArrayBuffer){
 if(buffer.byteLength<5||buffer.byteLength>MAX_FIELD_BYTES)throw Error("Invalid mansion probe archive size");
 const length=new DataView(buffer).getUint32(0,true);
 if(!length||length>65536||4+length>buffer.byteLength)throw Error("Invalid mansion probe header");
 const layouts:unknown=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
 if(!Array.isArray(layouts)||layouts.length!==LIGHT_LAYERS.length)throw Error("Incomplete mansion probe layers");
 let offset=4+length;
 const seen=new Set<string>();
 const volumes=layouts.map((candidate:Partial<ProbeVolume>)=>{
  if(!candidate||!candidate.layer||!LIGHT_LAYERS.includes(candidate.layer)||seen.has(candidate.layer)||
   !triple(candidate.origin,n=>Math.abs(n)<1000)||
   !triple(candidate.size,n=>Number.isInteger(n)&&n>0&&n<=MAX_AXIS)||
   typeof candidate.step!=="number"||!Number.isFinite(candidate.step)||candidate.step<=0||candidate.step>10||
   !triple(candidate.colors,n=>n>=0&&n<=1)||
   !Number.isSafeInteger(candidate.bytes)||candidate.bytes!==candidate.size.reduce((a,b)=>a*b,4)||
   offset+candidate.bytes>buffer.byteLength)throw Error("Invalid mansion probe layer");
  const layout=candidate as ProbeVolume;
  seen.add(layout.layer);
  const result={layout,offset};offset+=layout.bytes;return result;
 });
 return {volumes,galleryOffset:offset};
}
