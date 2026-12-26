export type CityQuality="Auto"|"Detail"|"Performance";

// Startup only: keep base geometry and collision usable, then enable the
// requested close detail after the renderer has submitted two frames and its
// queue/fence is ready. Quality selections are never queued or overwritten.
export class CityStartupDetail {
  private released=false;
  tryRelease(drawSerial:number,backendReady:()=>boolean){
    if(this.released||drawSerial<2||!backendReady())return false;
    this.released=true;return true;
  }
  policy(quality:CityQuality,low:boolean){
    return {low,realism:this.released&&!low&&quality!=="Performance",near:this.released};
  }
}
