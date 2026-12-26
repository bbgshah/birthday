// Cache directional shadow maps at civil-clock rates. Moving curtains can
// invalidate the static capture, but only a bounded number of times per sec.
export function shadowRefreshGate(minInterval=100,angleStep=.004){
  let lastAngle=NaN,lastRevision=-1,lastVisible=false,lastTime=-Infinity;
  function reset(){lastAngle=NaN;lastRevision=-1;lastVisible=false;lastTime=-Infinity;}
  return {reset,shouldRefresh(visible:boolean,angle:number,revision:number,now:number){
    const newView=visible&&!lastVisible;
    lastVisible=visible;
    if(!visible)return false;
    const changedAngle=!Number.isFinite(lastAngle)||Math.abs(angle-lastAngle)>angleStep;
    const changedCaster=revision!==lastRevision;
    if(!newView&&!changedAngle&&(!changedCaster||now-lastTime<minInterval))return false;
    lastAngle=angle;lastRevision=revision;lastTime=now;return true;
  }};
}
