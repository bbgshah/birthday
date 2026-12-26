// Periodic pebbled upholstery grain. Raised leather cells, compressed
// creases and small pores drive matched reflectance, relief and roughness.
export const leatherMapSize=(mobile:boolean)=>mobile?128:256;
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const smooth=(a:number,b:number,v:number)=>{
  const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);
};
function hash(x:number,y:number,seed:number){
  let n=Math.imul(x+seed,374761393)^Math.imul(y-seed,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
const wrap=(v:number,n:number)=>((v%n)+n)%n;

export function generateLeatherMaps(size:number){
  const cells=size>=256?42:29;
  const pixels=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(size*size*4);
  // Jittered grain centres repeat exactly across the tile boundary.
  const seeds=Array.from({length:cells*cells},(_,i)=>{
    const x=i%cells,y=Math.floor(i/cells);
    return {x:.17+.66*hash(x,y,73),y:.17+.66*hash(x,y,151),variation:hash(x,y,37)};
  });
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const s=(x+.5)/size,t=(y+.5)/size;
    // Subtle periodic domain warp breaks the mechanical hex-grid look.
    const u=s*cells+.20*Math.sin(t*6*Math.PI+.9*Math.sin(s*4*Math.PI));
    const v=t*cells+.19*Math.cos(s*8*Math.PI+.8*Math.sin(t*4*Math.PI));
    const ix=Math.floor(u),iy=Math.floor(v);
    let first=Infinity,second=Infinity,variation=.5;
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      const a=ix+dx,b=iy+dy,seed=seeds[wrap(a,cells)+wrap(b,cells)*cells];
      const distance=(u-a-seed.x)**2+(v-b-seed.y)**2;
      if(distance<first){second=first;first=distance;variation=seed.variation;}
      else if(distance<second)second=distance;
    }
    // F2-F1 is small at a grain boundary. Its softened width produces
    // depressions rather than unnaturally sharp painted circular marks.
    const relief=smooth(.025,.41,Math.sqrt(second)-Math.sqrt(first));
    const fine=hash(x,y,97),pore=smooth(.92,1,fine)*.12;
    const height=clamp(82+93*relief+12*(variation-.5)+8*(fine-.5)-pore*73,55,196);
    const grain=clamp(217+25*relief+7*(variation-.5)-pore*30,201,249);
    const rough=clamp(235-23*relief+10*(fine-.5)+pore*35,199,248);
    const i=(x+y*size)*4;
    pixels[i]=grain;pixels[i+1]=grain;pixels[i+2]=grain;pixels[i+3]=255;
    linear[i]=height;linear[i+1]=rough;linear[i+2]=128;linear[i+3]=255;
  }
  return {pixels,linear};
}
