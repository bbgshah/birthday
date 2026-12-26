import {deflateSync,inflateSync} from "node:zlib";
const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
const COLOR_CHUNKS=new Set(["sRGB","gAMA","cHRM","iCCP","cICP","pHYs"]);
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
function crc32(buffer){let c=0xffffffff;for(const b of buffer)c=(c>>>8)^crcTable[(c^b)&255];return (c^0xffffffff)>>>0;}
function chunk(type,data){
 const out=Buffer.allocUnsafe(12+data.length);out.writeUInt32BE(data.length,0);out.write(type,4,4,"ascii");data.copy(out,8);
 out.writeUInt32BE(crc32(out.subarray(4,8+data.length)),8+data.length);return out;
}
function paeth(a,b,c){
 const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);
 return pa<=pb&&pa<=pc?a:pb<=pc?b:c;
}
// Generated Chromium canvas PNGs are ordinary non-interlaced 8-bit RGB
// or RGBA. Preserve unknown formats as-is rather than risking conversion.
export function decodeReflectionPng(bytes){
 if(!Buffer.isBuffer(bytes)||!bytes.subarray(0,8).equals(SIGNATURE))throw Error("Invalid PNG signature");
 let width=0,height=0,channels=0,at=8,ended=false,seenData=false;const idat=[],metadata=[];
 while(at+12<=bytes.length){
  const length=bytes.readUInt32BE(at),end=at+12+length;
  if(end>bytes.length)throw Error("Truncated PNG");
  const type=bytes.toString("ascii",at+4,at+8),payload=bytes.subarray(at+8,at+8+length);
  if(crc32(bytes.subarray(at+4,at+8+length))!==bytes.readUInt32BE(at+8+length))throw Error("PNG checksum mismatch");
  if(type==="IHDR"){
   if(at!==8||length!==13)throw Error("Invalid PNG header");
   width=payload.readUInt32BE(0);height=payload.readUInt32BE(4);
   channels=payload[9]===6?4:payload[9]===2?3:0;
   if(payload[8]!==8||!channels||payload[10]!==0||payload[11]!==0||payload[12]!==0||!width||!height||width*height>16000000)throw Error("Unsupported reflection PNG format");
  }else if(type==="IDAT"){if(!channels)throw Error("Missing PNG header");seenData=true;idat.push(payload); }
  else if(type==="tRNS")throw Error("Preserve color-key transparency");
  else if(type==="IEND"){if(length!==0||end!==bytes.length)throw Error("Invalid PNG ending");ended=true;break;}
  else if(!seenData&&COLOR_CHUNKS.has(type))metadata.push({type,data:Buffer.from(payload)});
  else throw Error("Preserve unsupported PNG chunk "+type);
  at=end;
 }
 if(!ended||!channels||!idat.length)throw Error("Incomplete PNG");
 const stride=width*channels,filtered=inflateSync(Buffer.concat(idat),{maxOutputLength:height*(stride+1)});
 if(filtered.length!==height*(stride+1))throw Error("Invalid PNG scanline length");
 const decoded=Buffer.allocUnsafe(stride*height);
 for(let y=0;y<height;y++){
  const f=filtered[y*(stride+1)],src=y*(stride+1)+1,dst=y*stride;
  if(f>4)throw Error("Unsupported PNG filter");
  for(let x=0;x<stride;x++){
   const a=x>=channels?decoded[dst+x-channels]:0,b=y?decoded[dst+x-stride]:0,c=y&&x>=channels?decoded[dst+x-stride-channels]:0;
   const predictor=f===0?0:f===1?a:f===2?b:f===3?(a+b)>>>1:paeth(a,b,c);
   decoded[dst+x]=(filtered[src+x]+predictor)&255;
  }
 }
 const rgba=Buffer.allocUnsafe(width*height*4);
 if(channels===4)decoded.copy(rgba);
 else for(let i=0,j=0;i<decoded.length;i+=3,j+=4){rgba[j]=decoded[i];rgba[j+1]=decoded[i+1];rgba[j+2]=decoded[i+2];rgba[j+3]=255;}
 return {width,height,rgba,metadata};
}
export function encodeReflectionPng({width,height,rgba,metadata=[]}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||width*height>16000000||rgba.length!==width*height*4)throw Error("Invalid RGBA field");
 let opaque=true;for(let i=3;i<rgba.length;i+=4)if(rgba[i]!==255){opaque=false;break;}
 const channels=opaque?3:4,stride=width*channels,filtered=Buffer.allocUnsafe(height*(stride+1));
 let previous=Buffer.alloc(stride);
 const row=Buffer.allocUnsafe(stride),trials=Array.from({length:5},()=>Buffer.allocUnsafe(stride)),scores=new Float64Array(5);
 for(let y=0;y<height;y++){
  const base=y*width*4;
  if(channels===4)rgba.copy(row,0,base,base+stride);
  else for(let x=0;x<width;x++){const i=base+x*4,d=x*3;row[d]=rgba[i];row[d+1]=rgba[i+1];row[d+2]=rgba[i+2];}
  scores.fill(0);
  for(let x=0;x<stride;x++){
   const a=x>=channels?row[x-channels]:0,b=previous[x],c=x>=channels?previous[x-channels]:0,v=row[x];
   const p0=v,p1=(v-a)&255,p2=(v-b)&255,p3=(v-((a+b)>>>1))&255,p4=(v-paeth(a,b,c))&255;
   trials[0][x]=p0;trials[1][x]=p1;trials[2][x]=p2;trials[3][x]=p3;trials[4][x]=p4;
   scores[0]+=Math.min(p0,256-p0);scores[1]+=Math.min(p1,256-p1);scores[2]+=Math.min(p2,256-p2);scores[3]+=Math.min(p3,256-p3);scores[4]+=Math.min(p4,256-p4);
  }
  let best=0;for(let f=1;f<5;f++)if(scores[f]<scores[best])best=f;
  const dst=y*(stride+1);filtered[dst]=best;trials[best].copy(filtered,dst+1);row.copy(previous);
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=opaque?2:6;
 return Buffer.concat([SIGNATURE,chunk("IHDR",header),...metadata.filter(m=>COLOR_CHUNKS.has(m.type)).map(m=>chunk(m.type,m.data)),chunk("IDAT",deflateSync(filtered,{level:9})),chunk("IEND",Buffer.alloc(0))]);
}
export function optimizeReflectionPng(bytes){
 try{
  const result=encodeReflectionPng(decodeReflectionPng(bytes));
  return result.length<bytes.length?result:bytes;
 }catch{return bytes;}
}
