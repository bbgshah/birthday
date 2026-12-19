// Shared photometric kernel for the volume compiler and lazy instance bakes.
export function fixtureFalloff(distance:number,radius:number){
  if(distance>=radius)return 0;
  return (1-(distance/radius)**4)**2/(distance**2+.46);
}
