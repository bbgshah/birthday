// A repeating 60cm tile of tiny spherical caps and elongated gravity runnels.
// RGB encodes the surface normal of the water film; A is its coverage.
export const GLASS_RAIN={tile:.6,start:.12,full:.68,opacity:.17,roughness:.19} as const;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const wrap=(v:number,n:number)=>((v%n)+n)%n;
export function rainGlassUV(u:number,v:number,width:number,height:number,seed:number){
  const phase=(n:number)=>wrap(n,1);
  return [u*width/GLASS_RAIN.tile+phase(seed*.61803398875),v*height/GLASS_RAIN.tile+phase(seed*.41421356237)] as const;
}
export function glassRainWeight(wetness:number){
  const t=clamp((wetness-GLASS_RAIN.start)/(GLASS_RAIN.full-GLASS_RAIN.start));
  return t*t*(3-2*t);
}
export function glassRainField(size:number){
  const depth=new Float32Array(size*size),coverage=new Float32Array(size*size);
  let state=193901;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const pitch=GLASS_RAIN.tile/size;
  function cap(cx:number,cy:number,rx:number,ry:number,height:number,opacity:number){
    for(let y=Math.floor(cy-ry-1);y<=Math.ceil(cy+ry+1);y++)for(let x=Math.floor(cx-rx-1);x<=Math.ceil(cx+rx+1);x++){
      const dx=(x+.5-cx)/rx,dy=(y+.5-cy)/ry,r=dx*dx+dy*dy;
      if(r>=1)continue;
      const i=wrap(x,size)+wrap(y,size)*size,h=(1-r)**.8;
      depth[i]=Math.max(depth[i],height*h);
      coverage[i]=Math.max(coverage[i],opacity*clamp((1-r)*4));
    }
  }
  for(let i=0;i<118;i++){
    const x=random()*size,y=random()*size,r=.002+random()*.0055,elongation=.85+random()*.55;
    cap(x,y,r/pitch,r*elongation/pitch,r*(.35+.14*random()),.64+.36*random());
    if(i%8===0){
      // A fading film trails above larger descending droplets.
      const length=.026+random()*.09,n=Math.ceil(length/pitch);
      const bend=(random()-.5)*.004;
      for(let k=0;k<n;k++){
        const t=k/n,w=r*(.30+.20*(1-t)),a=(1-t)*.44;
        cap(x+Math.sin(t*4.5)*bend/pitch,y+k,w/pitch,1.7,.0006*(1-t),a);
      }
    }
  }
  const rgba=new Uint8Array(size*size*4),at=(x:number,y:number)=>depth[wrap(x,size)+wrap(y,size)*size];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(at(x+1,y)-at(x-1,y))/(2*pitch),dy=(at(x,y+1)-at(x,y-1))/(2*pitch);
    const l=Math.hypot(dx,dy,1),i=(x+y*size)*4;
    rgba.set([Math.round(127.5*(1-dx/l)),Math.round(127.5*(1-dy/l)),Math.round(127.5*(1+1/l)),Math.round(255*coverage[x+y*size])],i);
  }
  return rgba;
}
