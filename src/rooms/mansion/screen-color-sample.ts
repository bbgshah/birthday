// Sample the displayed raster in linear light, keeping three independent
// horizontal color zones and its global average. The source is already
// the game's screen canvas (including aspect-correct black bars).
export type RGB=[number,number,number];
export type ScreenColorSample={average:RGB;bands:[RGB,RGB,RGB]};
export const SCREEN_SAMPLE_WIDTH=12,SCREEN_SAMPLE_HEIGHT=4;
export const emptyScreenSample=():ScreenColorSample=>({average:[0,0,0],bands:[[0,0,0],[0,0,0],[0,0,0]]});
const linear=(v:number)=>{
  const s=v/255;
  return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
};
export function screenColorSample(pixels:ArrayLike<number>,width=SCREEN_SAMPLE_WIDTH,height=SCREEN_SAMPLE_HEIGHT):ScreenColorSample{
  const out=emptyScreenSample(),counts=[0,0,0];
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||pixels.length!==width*height*4)return out;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,band=Math.min(2,Math.floor(x*3/width));
    const alpha=pixels[i+3]/255;
    counts[band]++;
    for(let c=0;c<3;c++){
      const value=linear(pixels[i+c])*alpha;
      out.average[c]+=value;out.bands[band][c]+=value;
    }
  }
  for(let c=0;c<3;c++){
    out.average[c]/=width*height;
    for(let band=0;band<3;band++)out.bands[band][c]=counts[band]?out.bands[band][c]/counts[band]:out.average[c];
  }
  return out;
}
const smooth=(a:number,b:number,x:number)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
// Screen feed uses repeat.x=-1 inside the curved panel. Its left image
// therefore lies at the positive world-X side of the cinema.
export function screenSourceU(worldX:number,centreX:number,halfChord:number){
  return Math.max(0,Math.min(1,.5-(worldX-centreX)/(2*halfChord)));
}
export function screenBandWeights(u:number,distance:number){
  const leftCentre=smooth(1/6,.5,u),centreRight=smooth(.5,5/6,u);
  const diffuse=smooth(18,30,distance);
  return {bands:[(1-leftCentre)*(1-centreRight),leftCentre*(1-centreRight),centreRight],diffuse};
}
