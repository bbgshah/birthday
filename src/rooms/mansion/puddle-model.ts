// Metre-scale, seamless micro-depressions in paving. A coarse basin
// field with smaller jagged edges avoids a tiled array of identical circles.
export const PUDDLE={scale:.105,start:.30,full:.82,high:.71,low:.49,feather:.07,roughness:.052,shade:.12,normalFlatten:.86} as const;
const clamp=(t:number)=>Math.max(0,Math.min(1,t));
const smooth=(a:number,b:number,v:number)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const wrap=(x:number,n:number)=>((x%n)+n)%n;
function hash(x:number,y:number,seed:number){
 let n=Math.imul(x+seed,374761393)^Math.imul(y+seed,668265263);
 n=Math.imul(n^(n>>>13),1274126177);
 return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(u:number,v:number,n:number,seed:number){
 const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y),a=smooth(0,1,x-i),b=smooth(0,1,y-j);
 const at=(x:number,y:number)=>hash(wrap(x,n),wrap(y,n),seed);
 return mix(mix(at(i,j),at(i+1,j),a),mix(at(i,j+1),at(i+1,j+1),a),b);
}
export function puddleDepth(u:number,v:number){
 const dx=.055*(noise(u,v,4,119)-.5),dy=.055*(noise(u,v,4,157)-.5);
 return .57*noise(u+dx,v+dy,5,31)+.30*noise(u+dx,v+dy,13,71)+.13*noise(u,v,31,89);
}
export function puddleField(size:number){
 const pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const value=Math.round(255*puddleDepth(x/size,y/size));
  pixels.set([value,value,value,255],4*(x+y*size));
 }
 return pixels;
}
export function pooledWeight(depth:number,wetness:number,upward:number){
 const t=clamp(wetness),threshold=mix(PUDDLE.high,PUDDLE.low,t);
 return smooth(threshold-PUDDLE.feather,threshold+PUDDLE.feather,depth)*
  smooth(PUDDLE.start,PUDDLE.full,t)*smooth(.7,.96,upward);
}
