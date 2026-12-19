import { AUDITORIUM, BACKDROP, CENTER } from "./layout.ts";

// Four alternating 17-riser flights. Coordinates are shared by the treads,
// collision ramps, return landings and the openings in the guard rails.
export const west = -38.15, edge = -35, turn = 10.5, entry = 15.26, landing = 1.44;
export const topDeck = AUDITORIUM.height + .14;
export const level = topDeck / 4;
export const flightsBack = Array.from({length:4},(_,i)=>({
  x: i%2 ? -35.65 : -36.95, from: i%2 ? turn : entry, to: i%2 ? entry : turn,
  high: (4-i)*level, low:(3-i)*level, steps:17
}));
export const returns = Array.from({length:5},(_,i)=>({
  y:(4-i)*level, l:-37.6, r:i===0?-33:i===4?-33.88:edge,
  t:i%2?turn-landing:entry, b:i%2?turn:entry+landing
}));
export const platforms = [0,level,level*3];
export const halfSpan=9, strips=48;
export const rim=(z:number)=>CENTER.x-Math.sqrt((BACKDROP.radius+1.07)**2-(z-CENTER.z)**2);

export function backstageFloor(x:number,z:number,h:number){
  if(x< -37.6 || x>rim(CENTER.z+halfSpan))return;
  for(const f of flightsBack){
    if(Math.abs(x-f.x)>.58 || z<turn || z>entry)continue;
    const height=f.high-level*(z-f.from)/(f.to-f.from);
    if(Math.abs(height-h)<.55)return height;
  }
  for(const p of returns)if(x>=p.l&&x<=p.r&&z>=p.t&&z<=p.b&&Math.abs(h-p.y)<.55)return p.y;
  if(x<edge)return;
  if(Math.abs(h)<.55 && x<= -33.88 && z>=CENTER.z+halfSpan && z<=entry)return 0;
  if(Math.abs(z-CENTER.z)>halfSpan || x>rim(z))return;
  return platforms.find(y=>Math.abs(h-y)<.55);
}
