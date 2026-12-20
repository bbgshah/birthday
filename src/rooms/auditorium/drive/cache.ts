// Bound the download even when the response is chunked or lacks Content-Length.
export async function cacheTitle(url:string,signal:AbortSignal,progress:(percent:number)=>void,limit=64*1024*1024){
  const response=await fetch(url,{signal});
  const size=Number(response.headers.get("Content-Length"));
  if(response.status!==200||!response.body||size>limit){
    await response.body?.cancel();
    return;
  }
  const reader=response.body.getReader(),parts:Blob[]=[];
  let total=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    total+=value.byteLength;
    if(total>limit){await reader.cancel();return;}
    parts.push(new Blob([new Uint8Array(value)]));
    if(size>0)progress(Math.min(99,Math.floor(total*100/size)));
  }
  if(total&&(!size||size===total))return new Blob(parts,{type:response.headers.get("Content-Type")||""});
}
