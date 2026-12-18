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

// One instance per mechanism. On reversal, brake briefly along the old path
// before accelerating back. Limit the braking distance to the remaining stroke.
export function createMotion(initial: number, duration: number, closing = duration) {
  let position = initial, target = initial, from = initial, velocity = 0;
  let elapsed = 0, length = 0, brake = 0, speed = 0;
  return (goal: number, dt: number) => {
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
}
