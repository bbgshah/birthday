// Parallel offsets of a rectilinear tray centreline. All lanes share each
// arc centre, so the clearance through a turn equals the straight pitch.
type Point=[number,number];
export const feeder:Point[]=[[-37,-5.23],[2.68,-5.23],[2.68,16.23],[-32.79,16.23],[-32.79,18.8],[-37,18.8]];
export const returnTray:Point[]=[[-38.04,-6.19],[-37.15,-6.19],[-37.15,6.22],[-38.04,6.22]];
export const returnLevels=[5.94,8.79,11.96];

export function lane(path:Point[],offset:number,radius:number,steps:number){
  const points:Point[]=[];
  for(let i=0;i<path.length-1;i++){
    const [x,z]=path[i],[u,v]=path[i+1];
    const dx=Math.sign(u-x),dz=Math.sign(v-z);
    if(!i)points.push([x-dz*offset,z+dx*offset]);
    if(i===path.length-2){
      points.push([u-dz*offset,v+dx*offset]);
      break;
    }
    const [a,b]=path[i+2],nx=Math.sign(a-u),nz=Math.sign(b-v);
    const turn=dx*nz-dz*nx;
    const cx=u+(nx-dx)*radius,cz=v+(nz-dz)*radius;
    const r=radius-turn*offset;
    for(let k=0;k<=steps;k++){
      const angle=k*Math.PI/(2*steps);
      points.push([cx+r*(dx*Math.sin(angle)-nx*Math.cos(angle)),
                   cz+r*(dz*Math.sin(angle)-nz*Math.cos(angle))]);
    }
  }
  return points;
}
