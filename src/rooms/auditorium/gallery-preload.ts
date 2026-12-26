import { AUDITORIUM } from "./layout.ts";
import type { Point } from "./layout.ts";

// Preload while approaching the piano/service bay, ahead of the
// collision gate. This must not depend on a successful GPU frame.
export function shouldPreloadGallery(zone:string,player:Point,access:number){
  if(zone==="speaker-gallery")return true;
  return zone==="auditorium"&&player.y>-.2&&player.y<3.5&&player.z<AUDITORIUM.z1+6&&Math.abs(player.x-access)<6;
}
export class GalleryLoadGate {
  private pending=false;
  private complete=false;
  private retryAt=0;
  begin(now:number){
    if(this.pending||this.complete||now<this.retryAt)return false;
    this.pending=true;return true;
  }
  finish(success:boolean,now:number){
    this.pending=false;
    if(success)this.complete=true;
    else this.retryAt=now+5000;
  }
}
