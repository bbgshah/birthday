// Native app asynchronous request owner. A stop/hide/reopen cannot make
// a prior promise current again, even if the same app window is reused.
export function createPhoneRequestEpoch(){
 let epoch=0;
 return {next:()=>++epoch,invalidate:()=>{epoch++;},current:(ticket:number)=>ticket===epoch};
}
