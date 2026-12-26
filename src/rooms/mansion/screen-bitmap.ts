// Some browser/driver combinations leave createImageBitmap pending rather
// than rejecting. Bound the async export so the existing tiny direct-canvas
// fallback can keep ambient screen lighting responsive. A late successful
// export must be released even when the caller has moved on.
export const SCREEN_BITMAP_DEADLINE=900;
type Closeable={close():void};
export async function boundedScreenBitmap<T extends Closeable>(pending:Promise<T>,timeout=SCREEN_BITMAP_DEADLINE):Promise<T>{
 let timer:ReturnType<typeof setTimeout>|undefined,expired=false;
 const deadline=new Promise<never>((_,reject)=>{
  timer=setTimeout(()=>{expired=true;reject(new Error("Screen bitmap sample timed out"));},Math.max(1,timeout));
 });
 try{return await Promise.race([pending,deadline]);}
 finally{
  clearTimeout(timer);
  if(expired)void pending.then(bitmap=>{try{bitmap.close();}catch{/* A device reset may already have released it. */}},()=>{});
 }
}
