// Simulate in metres at 240 Hz. At the launch speed a ball travels less
// than a quarter of its diameter per step, even during a slow render frame.
export function clock(step: (dt: number) => void) {
  let accumulated = 0;
  const advance=(dt: number) => {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    accumulated += Math.min(dt,.1)*240;
    while (accumulated >= 1) {
      step(1/240);
      accumulated--;
    }
  };
  return Object.assign(advance,{reset(){accumulated=0;}});
}

type Ball = { mesh: {position: {x:number;z:number}}; vx:number; vz:number };
export function roll(balls: Ball[], x:number, z:number, dt:number) {
  for (const b of balls) {
    const speed = Math.hypot(b.vx,b.vz);
    if (!speed) continue;
    const p = b.mesh.position;
    p.x += b.vx*dt; p.z += b.vz*dt;
    const drag = Math.max(0,1-.31*dt/speed);
    b.vx *= drag; b.vz *= drag;
    if (Math.abs(p.x-x) > .68) {
      const side = Math.sign(p.x-x);
      p.x = x+side*.68; b.vx = -side*Math.abs(b.vx)*.81;
    }
    if (Math.abs(p.z-z) > 1.27) {
      const side = Math.sign(p.z-z);
      p.z = z+side*1.27; b.vz = -side*Math.abs(b.vz)*.81;
    }
  }
  for (let i=0;i<balls.length;i++) for (let j=i+1;j<balls.length;j++) {
    const a=balls[i], b=balls[j], p=a.mesh.position, q=b.mesh.position;
    const dx=q.x-p.x, dz=q.z-p.z, d=Math.hypot(dx,dz);
    if (d>=.07) continue;
    const nx=d ? dx/d : 1, nz=d ? dz/d : 0;
    const overlap=(.07-d)/2;
    p.x-=overlap*nx; p.z-=overlap*nz;
    q.x+=overlap*nx; q.z+=overlap*nz;
    const approach=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
    if (approach<=0) continue;
    const impulse=.975*approach;
    a.vx-=impulse*nx; a.vz-=impulse*nz;
    b.vx+=impulse*nx; b.vz+=impulse*nz;
  }
}

export function serve(p: {x:number;y:number;z:number}, x:number, z:number) {
  const rest = .82;
  let vy = 0, vz = 0;
  function launch() {
    step.reset();
    p.x=x; p.y=rest; p.z=z+1.1;
    vy=2.55; vz=-1.58;
  }
  const step = clock(dt => {
    if (!vz) return;
    vy -= (9.81+.09*vy*Math.abs(vy))*dt;
    p.y+=vy*dt;
    p.z+=vz*dt;
    p.x-=vz*dt*.116;
    if (p.y<=rest && vy<0) {
      p.y=rest;
      vy=-vy*.84;
      vz*=p.z>z ? .89 : .72;
      if (vy<.18) vy=0;
    }
    if (!vy) vz=Math.min(0,vz+dt*1.5);
    if (p.z<=z-1.31) { p.z=z-1.31; vz=vy=0; p.y=rest; }
  });
  return {launch,advance(dt:number){if(vz)step(dt);}};
}
