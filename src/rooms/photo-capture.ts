// Call immediately after the actual game draw, not from a later UI click
// or a second WebGL/WebGPU context. A null/late/tainted canvas export is
// rejected explicitly; ordinary rendering remains available.
type ExportCanvas=Pick<HTMLCanvasElement,"width"|"height"|"toBlob">;
export function capturePhoto(canvas:ExportCanvas,timeout=15000):Promise<{blob:Blob;width:number;height:number}>{
 const {width,height}=canvas;
 if(!width||!height||width<1||height<1)return Promise.reject(Error("No image to capture"));
 return new Promise((resolve,reject)=>{
  let done=false;
  const finish=(blob:Blob|null)=>{
   if(done)return;done=true;clearTimeout(timer);
   if(!blob||blob.type!=="image/png"||blob.size<=0)reject(Error("Canvas photo unavailable"));
   else resolve({blob,width,height});
  };
  const timer=setTimeout(()=>finish(null),timeout);
  try{canvas.toBlob(finish,"image/png");}
  catch{finish(null);}
 });
}

// Freeze the submitted frame synchronously. WebGL's default drawing buffer
// is discarded after compositing and WebGPU owns the swap-chain texture.
// Encoding a detached sRGB canvas instead of the presentation surface keeps
// the capture independent of subsequent draws. Allocation only on shutter.
export function snapshotPhotoCanvas(canvas:HTMLCanvasElement){
 const copy=document.createElement("canvas");
 copy.width=canvas.width;copy.height=canvas.height;
 try{
  const context=copy.getContext("2d",{alpha:false,colorSpace:"srgb"})??copy.getContext("2d",{alpha:false});
  if(!context)throw Error("Photo canvas unavailable");
  context.drawImage(canvas,0,0);
  return copy;
 }catch(error){copy.width=copy.height=1;throw error;}
}
