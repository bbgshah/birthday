// Render loops may call begin every frame. A probe has at most one
// outstanding request and backs off after each failure, without timers
// or background requests for rooms the player has left.
export class ReflectionRetry {
  private pending=false;
  private loaded=false;
  private failures=0;
  private next=0;

  begin(now:number) {
    if(this.pending||this.loaded||now<this.next)return false;
    this.pending=true;
    return true;
  }

  finish(success:boolean,now:number) {
    if(!this.pending)return;
    this.pending=false;
    if(success){this.loaded=true;return;}
    this.failures=Math.min(this.failures+1,6);
    this.next=now+Math.min(60000,2000*2**(this.failures-1));
  }
}
