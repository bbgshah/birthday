// Auto-only pressure control. Ignore hidden-tab time and avoid repeated rebuilds.
export class FramePressure {
  private slow=0;
  private fast=0;
  private next=0;
  reset(now:number, delay=0){
    this.slow=this.fast=0;
    this.next=now+delay;
  }
  sample(now:number,elapsedMs:number,reduced:boolean,active:boolean):boolean{
    if(now<this.next || elapsedMs<=0)return reduced;
    if(!reduced){
      this.slow=elapsedMs>75?this.slow+1:Math.max(0,this.slow-1);
      if(this.slow>=8){this.reset(now,12000);return true}
    }else{
      // Require sustained headroom while walking. Idle callbacks are not evidence.
      this.fast=active && elapsedMs<38?this.fast+1:0;
      if(this.fast>=150){this.reset(now,3000);return false}
    }
    return reduced;
  }
}

export class StartupTimeout extends Error {}
export function deadline<T>(task:Promise<T>,ms:number,retire:(value:T)=>void):Promise<T>{
  return new Promise((resolve,reject)=>{
    let expired=false;
    const timer=setTimeout(()=>{
      expired=true;
      reject(new StartupTimeout("Renderer startup timed out. Retry to reconnect."));
    },ms);
    task.then(value=>{
      clearTimeout(timer);
      if(expired)retire(value);else resolve(value);
    },err=>{clearTimeout(timer);reject(err)});
  });
}
