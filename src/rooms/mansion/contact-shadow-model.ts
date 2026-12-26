export type ContactProfile="soft"|"base"|"foot";
export const CONTACT_PROFILES=["soft","base","foot"] as const;
const smooth=(a:number,b:number,x:number)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
// A wide, weak room-light occlusion lobe; a close skirt shadow for
// solid bases; and a compact, stronger near-contact foot shadow.
// Neutral attenuation preserves the floor's existing lighting color.
export function contactOpacity(profile:ContactProfile,x:number,y:number) {
  const exponent=profile==="foot"?2:4;
  const radius=(Math.abs(x)**exponent+Math.abs(y)**exponent)**(1/exponent);
  if(profile==="soft")return .26*(1-smooth(.18,1,radius));
  if(profile==="base")return .46*(1-smooth(.55,1,radius));
  return .61*(1-smooth(.12,1,radius))**1.4;
}
export function contactPoint(x:number,z:number,yaw:number,dx:number,dz:number) {
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {x:x+c*dx+s*dz,z:z-s*dx+c*dz};
}
// Batch.add uses YXZ: pitch the stamp flat, then turn it around world Y.
// Keep this rotation convention paired with contactPoint.
export function contactStampRotation(yaw:number):[number,number,number]{
  return [-Math.PI/2,yaw,0];
}
export const CONTACT_TILE=96;
export function contactAtlas(){
  const size=CONTACT_TILE,width=CONTACT_PROFILES.length*size,pixels=new Uint8ClampedArray(width*size*4);
  for(let profile=0;profile<CONTACT_PROFILES.length;profile++)for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=4*(y*width+profile*size+x);
    // Two texels of empty guard band prevent cross-tile filtering.
    const nx=(x+.5-size/2)/(size/2-2),ny=(y+.5-size/2)/(size/2-2);
    pixels[i]=pixels[i+1]=pixels[i+2]=255;
    pixels[i+3]=Math.round(255*contactOpacity(CONTACT_PROFILES[profile],nx,ny));
  }
  return {width,height:size,pixels};
}
