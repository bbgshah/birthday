// A player already crossing an open door takes priority over a close
// request, regardless of whether that person is local or connected.
export function manualDoorTarget(requested:boolean,localCrossing:boolean,remoteCrossing:boolean,alreadyOpen:boolean){
  return Number(requested||alreadyOpen&&(localCrossing||remoteCrossing));
}
export function cinemaDoorKey(x:number,z:number,floor:number){
  return "door:cinema:"+x+":"+z+":"+floor;
}

// A lazy room remains sealed without changing the user's requested state.
export function readyDoorTarget(goal: number, ready: boolean) {
  return ready ? goal : 0;
}
