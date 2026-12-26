// Canvas uploads are expensive on mobile GPUs. Count actual texture
// changes, not merely scanned off-screen panels, and preserve fairness
// even when a shared state update invalidates the entire rack.
export function rackUploadBudget(mobile:boolean,otherUploads=0){
  return Math.max(0,(mobile?3:6)-Math.max(0,Math.floor(otherUploads)));
}
export function mobileRackUploadBudget(otherUploads=0){return rackUploadBudget(true,otherUploads);}

export class RoundRobinRefresh {
  private cursor=0;
  run(count:number,budget:number,paint:(index:number)=>boolean){
    if(count<1||budget<1)return 0;
    const start=this.cursor%count;
    let visited=0,used=0;
    while(visited<count&&used<budget){
      const index=(start+visited)%count;
      visited++;
      if(paint(index))used++;
    }
    this.cursor=(start+visited)%count;
    return used;
  }
}
