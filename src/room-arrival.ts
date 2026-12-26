// Local-only arrival detection. A null sample means gameplay is obstructed
// or not ready; the next visible sample establishes a new silent baseline.
export const ROOM_ARRIVAL_MS=2800;
export function createRoomArrival(){
 let stable:string|null=null,pending:string|null=null,active:string|null=null,until=0;
 function reset(){stable=pending=active=null;until=0;}
 function sample(label:string|null,now:number){
  if(!label){reset();return null;}
  if(stable===null){stable=label;return null;}
  if(label===stable)pending=null;
  else if(pending!==label)pending=label;
  else{
   stable=active=label;pending=null;until=now+ROOM_ARRIVAL_MS;
  }
  if(now>=until)active=null;
  return active===null?null:{label:active,until};
 }
 return {sample,reset};
}
