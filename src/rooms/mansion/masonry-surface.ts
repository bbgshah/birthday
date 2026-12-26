export type MasonryKind="plaster"|"limestone";
export const masonryMapSize=(mobile:boolean)=>mobile?128:256;
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const fract=(v:number)=>v-Math.floor(v);
const smooth=(v:number)=>v*v*(3-2*v);
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
function random(x:number,y:number,seed:number){
  let n=Math.imul(x+seed,374761393)+Math.imul(y,668265263);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(u:number,v:number,grid:number,seed:number){
  const x=fract(u)*grid,y=fract(v)*grid,ix=Math.floor(x),iy=Math.floor(y);
  const at=(a:number,b:number)=>random((a+grid)%grid,(b+grid)%grid,seed);
  return mix(mix(at(ix,iy),at(ix+1,iy),smooth(fract(x))),mix(at(ix,iy+1),at(ix+1,iy+1),smooth(fract(x))),smooth(fract(y)));
}

// A periodic 42cm material sample: fine trowelled plaster and a more
// porous cut limestone. The same pits affect reflectance, height and
// roughness, so a grazing highlight never contradicts the surface color.
export function generateMasonryMaps(size:number,kind:MasonryKind){
  if(!Number.isInteger(size)||size<32)throw Error("Invalid masonry texture size");
  const pixels=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(pixels.length);
  const stone=kind==="limestone",seed=stone?420:717,grid=stone?31:48;
  const centers=new Float32Array(grid*grid*4);
  for(let y=0;y<grid;y++)for(let x=0;x<grid;x++){
    const i=(y*grid+x)*4;
    centers[i]=.15+.7*random(x,y,seed);
    centers[i+1]=.15+.7*random(x,y,seed+17);
    centers[i+2]=random(x,y,seed+31);
    centers[i+3]=.12+.16*random(x,y,seed+71);
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size,v=(y+.5)/size,X=u*grid,Y=v*grid,ix=Math.floor(X),iy=Math.floor(Y);
    let pit=0;
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const cx=ix+k,cy=iy+j,i=(((cy+grid)%grid)*grid+(cx+grid)%grid)*4;
      if(centers[i+2]<(stone ? .36 : .7))continue;
      const dx=(X-cx-centers[i])*(stone ? .82 : 1),dy=Y-cy-centers[i+1],r=centers[i+3];
      pit=Math.max(pit,smooth(clamp(1-Math.hypot(dx,dy)/r)));
    }
    const cloud=noise(u,v,5,seed+93)-.5,grain=noise(u,v,stone?66:81,seed+113)-.5;
    // A softly warped, seamless trowel field, not parallel brush lines.
    const sweep=noise(u+noise(u,v,7,seed+121)*.05,v,17,seed+141)-.5;
    const tint=stone?247+12*cloud+7*sweep+6*grain-27*pit:250+5*cloud+4*sweep+5*grain-12*pit;
    const i=(y*size+x)*4;
    pixels[i]=tint+(stone?1:0);pixels[i+1]=tint;pixels[i+2]=tint-(stone?2:1);pixels[i+3]=255;
    linear[i]=128+(stone?22:13)*sweep+(stone?15:9)*grain-(stone?72:43)*pit;
    linear[i+1]=stone?226-10*grain-6*sweep+20*pit:231-7*grain-5*sweep+15*pit;
    linear[i+2]=128;linear[i+3]=255;
  }
  return {pixels,linear};
}
