import {bakedReflection,requestHighReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {bakedSkyColor} from "../src/rooms/mansion/baked-sky";
import {skyField} from "../src/rooms/mansion/sky-scattering";

export async function checkBakedSky(){
 bakedReflection("garden");await whenBakedReflectionsReady();
 const field=skyField();
 const encode=(c:number)=>{const v=Math.max(0,Math.min(1,c));return Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));};
 function match(){
  const map=bakedReflection("garden"),face=map.images[2] as HTMLCanvasElement,n=face.width;
  const pixels=face.getContext("2d")!.getImageData(0,0,n,n).data;
  let sum=0,max=0,count=0;
  // The unobstructed central part of the +Y garden face uses the static
  // camera's [-X,+Y,+Z] pixel convention. Compare against the directional
  // CPU sky, not just image non-emptiness or arbitrary pixel variation.
  for(let j=0;j<12;j++)for(let i=0;i<12;i++){
   const x=Math.floor(n*(.15+.7*i/11)),y=Math.floor(n*(.15+.7*j/11));
   const dir=[-(2*(x+.5)/n-1),1,-(1-2*(y+.5)/n)] as const;
   const expected=bakedSkyColor(dir,field).map(encode),at=4*(x+y*n);
   const error=expected.reduce((s,v,c)=>s+Math.abs(v-pixels[at+c]),0)/3;
   sum+=error;max=Math.max(max,error);count++;
  }
  if(sum/count>4||max>15)throw Error("Sky capture does not match shared directional field "+JSON.stringify({n,mean:sum/count,max}));
  return {resolution:n,samples:count,meanError:sum/count,maxError:max};
 }
 const compact=match();
 if(compact.resolution!==128)throw Error("Expected compact sky capture");
 requestHighReflection("garden");
 const expires=performance.now()+25000;
 while(bakedReflection("garden").userData.reflectionResolution!==256&&performance.now()<expires)await new Promise(r=>setTimeout(r,50));
 const high=match();
 if(high.resolution!==256)throw Error("Expected HD sky capture");
 return {compact,high};
}
