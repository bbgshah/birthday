import atlasUrl from "../src/assets/mansion-reflections.png?url";
import {REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
export async function checkCompactRows(){
 const image=new Image();image.src=atlasUrl;await image.decode();
 const atlas=document.createElement("canvas");atlas.width=image.naturalWidth;atlas.height=image.naturalHeight;
 const context=atlas.getContext("2d")!;context.drawImage(image,0,0);
 for(const room of REFLECTION_ROOMS)bakedReflection(room);
 await whenBakedReflectionsReady();
 let compared=0;
 for(const [row,room] of REFLECTION_ROOMS.entries()){
  const map=bakedReflection(room);
  if(map.userData.reflectionResolution!==128)throw Error("Missing compact row "+room);
  for(let face=0;face<6;face++){
   const source=map.images[face] as HTMLCanvasElement;
   const a=source.getContext("2d")!.getImageData(0,0,128,128).data,b=context.getImageData(face*128,row*128,128,128).data;
   for(let i=0;i<a.length;i++)if(a[i]!==b[i])throw Error("Compact row changed baked pixels "+room+" face "+face+" byte "+i);
   compared+=a.length/4;
  }
 }
 return {rooms:REFLECTION_ROOMS.length,faces:REFLECTION_ROOMS.length*6,pixels:compared,exact:true};
}
