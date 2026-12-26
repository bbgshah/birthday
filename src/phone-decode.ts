// Some browser/SVG export paths leave Image.decode() pending forever.
// A local phone frame is disposable; release the capture slot quickly and
// let the privacy-safe native canvas fallback draw the latest screen.
export const PHONE_DECODE_TIMEOUT_MS=800;
export async function boundedPhoneDecode(result:PromiseLike<void>,timeout=PHONE_DECODE_TIMEOUT_MS){
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    await Promise.race([
      Promise.resolve(result),
      new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error("Phone snapshot decode timed out")),timeout);}),
    ]);
  }finally{clearTimeout(timer);}
}
