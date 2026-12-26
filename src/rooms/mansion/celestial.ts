// A stylised civil-clock sky, with a mean synodic month instead of a
// location-specific ephemeris. The reference new moon is January 2000.
const SYNODIC_DAYS = 29.53059;
const REFERENCE_MOON = Date.UTC(2000,0,6,18,14);
const TAU = Math.PI*2;
type Vec3 = [number,number,number];
const wrap = (v:number) => ((v%1)+1)%1;
const smooth = (a:number,b:number,x:number) => {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
const unit = (a:Vec3):Vec3 => {
  const n=Math.hypot(...a);
  return [a[0]/n,a[1]/n,a[2]/n];
};
const cross = (a:Vec3,b:Vec3):Vec3 => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export function celestialSample(date:Date,solarHour?:number) {
  const hour=solarHour??(date.getHours()+date.getMinutes()/60+date.getSeconds()/3600);
  const phase=wrap((date.getTime()-REFERENCE_MOON)/(86400000*SYNODIC_DAYS));
  // New moon transits near noon; first quarter in the evening; full
  // moon near midnight. Keeping a southward component avoids a singular
  // tangent frame at the zenith and preserves the existing world's axes.
  const hourAngle=TAU*(hour/24-.5-phase);
  const transit=Math.cos(hourAngle);
  const direction=unit([-Math.sin(hourAngle),.89*transit,.46*transit]);
  const right=unit([-direction[2],0,direction[0]]);
  const up=unit(cross(right,direction));
  const light:Vec3=[Math.sin(phase*TAU),0,-Math.cos(phase*TAU)];
  const illuminated=(1+light[2])*.5;
  return {
    phase, illuminated, direction, right, up, light,
    moonVisible:smooth(-.015,.075,direction[1])*smooth(.008,.07,illuminated),
    sunVisible:smooth(5.45,6.25,hour)*(1-smooth(18.65,19.6,hour)),
  };
}

function hash(x:number,y:number,seed:number) {
  let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(seed,1013904223);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function valueNoise(x:number,y:number,seed:number) {
  const ix=Math.floor(x),iy=Math.floor(y),a=smooth(0,1,x-ix),b=smooth(0,1,y-iy);
  const top=hash(ix,iy,seed)*(1-a)+hash(ix+1,iy,seed)*a;
  const bottom=hash(ix,iy+1,seed)*(1-a)+hash(ix+1,iy+1,seed)*a;
  return top*(1-b)+bottom*b;
}

// Original, deterministic lunar regolith albedo: broad darker maria,
// fine granular highlands and crater floors with illuminated rims. This
// is a compact texture with no external image or extra scene render.
export function moonAlbedo(size=128) {
  const field=new Float32Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size;
    const broad=valueNoise(u*4.6,v*4.6,23)*.72+valueNoise(u*11,v*11,61)*.28;
    const maria=smooth(.35,.63,broad);
    field[y*size+x]=.35+.28*maria+.08*valueNoise(u*24,v*24,7)+.075*hash(x,y,53);
  }
  for(let i=0;i<48;i++){
    const cx=(.035+.93*hash(i,1,47))*size,cy=(.035+.93*hash(i,2,47))*size;
    const radius=(.013+.062*hash(i,3,47)**2)*size;
    const depth=.055+.085*hash(i,4,47);
    const reach=radius*1.3;
    for(let y=Math.max(0,Math.floor(cy-reach));y<Math.min(size,Math.ceil(cy+reach));y++){
      for(let x=Math.max(0,Math.floor(cx-reach));x<Math.min(size,Math.ceil(cx+reach));x++){
        const r=Math.hypot(x-cx,y-cy)/radius;
        if(r>=1.3)continue;
        const rim=Math.exp(-(((r-.88)*5)**2))*.08;
        const floor=(1-smooth(.55,.86,r))*depth;
        field[y*size+x]+=rim-floor;
      }
    }
  }
  const pixels=new Uint8Array(size*size*4);
  for(let i=0;i<field.length;i++){
    const grey=Math.round(255*Math.max(.12,Math.min(.88,field[i])));
    pixels.set([grey,grey,grey,255],i*4);
  }
  return pixels;
}
