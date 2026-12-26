// Outdoor half-court on the unused west-front lawn, between the existing
// conservatory and the perimeter trees. No mansion walls move.
export const COURT_ROOM="court" as const;
export const COURT={x1:-17,x2:-5,z1:15.8,z2:25.8,x:-11,z:20.8,height:4.75} as const;
export const COURT_ENTRY={x:COURT.x2,z:COURT.z,width:2.5} as const;
export const COURT_PATH={x:-.5,z:COURT.z,width:9,depth:2.5} as const;
export const HOOP={x:-15.35,y:3.05,z:COURT.z,radius:.225} as const;
export const SHOT={x:-9.15,y:1.55,z:COURT.z} as const;
export const BALL_RADIUS=.12;
export const COURT_LIGHTS=[-16.2,-5.9].flatMap(x=>[16.35,25.25].map(z=>({x,y:4.38,z})));
