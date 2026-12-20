// Ground slab rectangles exclude the door landing, which already has its own finish.
export const slabs = [
  [-33,-8,-9.7,-4.2],[-6,3.8,-9.7,-4.2],
  [-.35,3.8,-4.2,15.2],[-33,3.8,15.2,20.7],
  [-38,-33,-9.7,-4.2],[-38,-35,-4.2,8.95],[-35,-33,-4.2,-3.5],
  [-33.88,-33,15.2,16.7],[-38,-33,16.7,20.7]
];
export const rearRacks=[-8,-5.6,-3.2,-.8,1.6,4,6.4,18.8];
export const board = {x:-3.35,z:-4.77};
export const bays = Array.from({length:22},(_,i)=>({
  x:-30+2*(i%11), z:i<11?-4.93:15.93, face:i<11?-1:1
}));
export const returns = [-29,-25,-21,-17];
export const pumps = [-28,-22,-16,-10];
export function plantFloor(x:number,z:number){
  if(!slabs.some(([l,r,t,b])=>x>=l&&x<=r&&z>=t&&z<=b))return;
  if((z< -8.9||z>19.9)&&x>=-7.67&&x<=3.07)return;
  if(x>=2.2&&x<=2.56&&Math.abs(Math.abs(z-5.5)-12.78)<.31)return;
  if(x>=-14 && x<=-8 && z<=-7.65)return;
  if(x< -36.68&&rearRacks.some(a=>Math.abs(z-a)<1.06))return;
  if(x>=-2.49&&x<=.68&&z>=-5.78&&z< -4.2)return;
  if(x>=-31.68&&x<=-30.91&&(Math.abs(z+5.85)<.25||Math.abs(z-16.85)<.25))return;
  if(z<-8.47 && returns.some(r=>Math.abs(x-r)<1.56))return;
  if(x>=-3.4&&x<=-2.56&&z>=-5.44&&z<0)return;
  if(x>=-5.94 && x<=-2.56 && z>=-5 && z<0)return;
  if(bays.some(b=>Math.abs(x-b.x)<=.86&&Math.abs(z-b.z)<=.65))return;
  if(z>=19.05&&x>=-30&&x<=-8)return;
  return 0;
}
