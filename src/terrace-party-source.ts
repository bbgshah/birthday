// Capability-scoped picture of an already authorized native party video.
// It exposes only timing/dimensions and an origin-checked canvas copy path,
// never the media element, its URL/title, or transport controls.
export type TerraceFrame={readonly width:number;readonly height:number;readonly time:number;readonly paused:boolean};
export type TerracePicture={
 readonly token:object;
 read():TerraceFrame|undefined;
 copy(ctx:CanvasRenderingContext2D,x:number,y:number,w:number,h:number):boolean;
};
export type TerraceSourceState={
 readonly video:HTMLVideoElement|undefined;
 readonly stream:object|undefined;
 readonly connection:object|undefined;
 readonly generation:number;
 readonly connected:boolean;
 readonly active:boolean;
 readonly transmitting:boolean;
 readonly authoritative:boolean;
 readonly picture:boolean;
};
type Session={stream:object;connection:object;generation:number;video:HTMLVideoElement;picture:TerracePicture};
export function terracePartySource(read:()=>TerraceSourceState){
 let active:Session|undefined;
 function current():Session|undefined{
  const s=read();
  if(!s.video||!s.stream||!s.connection||!s.connected||!s.active||!s.transmitting||!s.authoritative||!s.picture){
   active=undefined;return undefined;
  }
  if(!active||active.stream!==s.stream||active.connection!==s.connection||active.generation!==s.generation||active.video!==s.video){
   const token={},video=s.video;
   const picture:TerracePicture={token,
    read(){
     if(current()?.picture.token!==token||video.error||video.seeking||video.readyState<2||!video.videoWidth||!video.videoHeight)return;
     return {width:video.videoWidth,height:video.videoHeight,time:video.currentTime,paused:video.paused};
    },
    copy(ctx,x,y,w,h){
     if(current()?.picture.token!==token||video.error||video.seeking||video.readyState<2)return false;
     ctx.drawImage(video,x,y,w,h);return true;
    }};
   active={stream:s.stream,connection:s.connection,generation:s.generation,video,picture};
  }
  return active;
 }
 return ()=>current()?.picture;
}
declare global {
 interface Window {partyTerracePicture?:()=>TerracePicture|undefined}
}
// Observe authority edges on packet publication/receipt, not only rendering.
// Stop/start of the same item between frames still requires fresh opt-in.
export function terraceAuthorityEpoch(){
 let key:string|undefined,epoch=0;
 return {observe(id:string|undefined){if(key!==id){key=id;epoch++;}},invalidate(){epoch++;},get epoch(){return epoch;}};
}
