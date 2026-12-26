// Integrate a smooth velocity ramp at both ends, with a constant-speed middle.
// Position, velocity and acceleration all join continuously at the boundaries.
export function travel(t: number, ramp = .3) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  const u = Math.min(t, 1-t);
  const k = u/ramp;
  const distance = (u < ramp ? ramp*k*k*k*(1-.5*k) : u-ramp/2)/(1-ramp);
  return t < .5 ? distance : 1-distance;
}

export type MotionPhase={position:number;target:number;from:number;velocity:number;elapsed:number;length:number;brake:number;speed:number};
const unit=(n:number)=>Number.isFinite(n)&&n>=0&&n<=1;
export function validMotionPhase(value:unknown):value is MotionPhase {
  if(!value||typeof value!=="object")return false;
  const v=value as MotionPhase;
  return [v.position,v.target,v.from].every(unit)&&[v.velocity,v.speed].every(n=>Number.isFinite(n)&&Math.abs(n)<=10)&&
    Number.isFinite(v.length)&&v.length>=0&&v.length<=10&&Number.isFinite(v.brake)&&v.brake>=0&&v.brake<=.14&&
    Number.isFinite(v.elapsed)&&v.elapsed>=0&&v.elapsed<=v.length+v.brake+.051;
}

// One instance per mechanism. On reversal, brake briefly along the old path
// before accelerating back. Limit the braking distance to the remaining stroke.
export function createMotion(initial: number, duration: number, closing = duration) {
  let position = initial, target = initial, from = initial, velocity = 0;
  let elapsed = 0, length = 0, brake = 0, speed = 0;
  const move=(goal: number, dt: number) => {
    if (!(dt > 0) || !Number.isFinite(dt)) return position;
    if (goal !== target) {
      speed = velocity;
      brake = speed ? Math.min(.14, 2*Math.abs(((speed > 0 ? 1 : 0)-position)/speed)) : 0;
      from = position + speed*brake/2;
      target = goal;
      length = (goal > from ? duration : closing) * Math.sqrt(Math.abs(goal-from));
      elapsed = 0;
    }
    if (position === target && !velocity) return position;
    elapsed += Math.min(dt,.05);
    if (elapsed < brake) {
      const left = brake-elapsed;
      velocity = speed * left/brake;
      return position = from - velocity*left/2;
    }
    if (elapsed >= brake+length) {
      velocity = 0;
      return position = target;
    }
    const t = (elapsed-brake)/length;
    const k = Math.min(1, t/.3, (1-t)/.3);
    velocity = (target-from) * k*k*(3-2*k) / (.7*length);
    return position = from + (target-from)*travel(t);
  };
  // Share normalized phase rather than absolute device time. Small arrival
  // differences keep local smooth interpolation; a late join or divergent
  // phase resumes at the same velocity/profile as the authority.
  return Object.assign(move,{
    phase:():MotionPhase=>({position,target,from,velocity,elapsed,length,brake,speed}),
    sync(value:unknown,force=false){
      if(!validMotionPhase(value))return false;
      const v=value;
      const settled=v.position===v.target&&v.velocity===0;
      if(!force&&target===v.target&&Math.abs(position-v.position)<.11&&!(settled&&position!==v.position))return false;
      ({position,target,from,velocity,elapsed,length,brake,speed}=v);
      return true;
    },
  });
}

// The same physical curtain travel speed on short and long tracks.
// A short mechanism still has enough time to ease into and out of motion.
export function curtainDuration(strokeMetres:number){
  if(!Number.isFinite(strokeMetres)||strokeMetres<0)return 1.35;
  return Math.max(.55,strokeMetres/1.8);
}
