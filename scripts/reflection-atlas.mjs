import {decodeReflectionPng,encodeReflectionPng} from "./png-optimize.mjs";

// Compose exact compact cube rows in registry order. No canvas resampling
// or color conversion, so a selective capture cannot silently alter the
// unaffected neighboring room faces.
export function assembleReflectionAtlas(rows,face=128){
 if(!Array.isArray(rows)||!rows.length||!Number.isInteger(face)||face<1||face>512)throw Error("Invalid atlas inputs");
 const width=face*6,height=face*rows.length,rgba=Buffer.alloc(width*height*4);
 let metadata;
 for(const [i,row] of rows.entries()){
  const img=decodeReflectionPng(row);
  if(img.width!==width||img.height!==face)throw Error("Reflection row dimensions mismatch at "+i);
  if(!metadata)metadata=img.metadata;
  // All canvas rows use the same sRGB encoding. Reject rather than combine
  // distinct color profile metadata (not needed for native current assets).
  if(JSON.stringify(metadata)!==JSON.stringify(img.metadata))throw Error("Reflection row color profile mismatch at "+i);
  img.rgba.copy(rgba,width*face*4*i);
 }
 return encodeReflectionPng({width,height,rgba,metadata});
}
