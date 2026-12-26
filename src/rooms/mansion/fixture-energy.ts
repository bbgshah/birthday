// Shared photometric kernel for the volume compiler and lazy instance bakes.
export function fixtureFalloff(distance:number,radius:number){
  if(distance>=radius)return 0;
  return (1-(distance/radius)**4)**2/(distance**2+.46);
}

// Three-point Gaussian integration of a uniformly emitting linear aperture.
// It keeps the point-source behavior for existing fixtures while spreading
// a long diffuser's finite luminous flux without adding any live lights.
export function linearEmitterSamples(length:number){
 if(!Number.isFinite(length)||length<=0)return [{offset:0,weight:1}];
 const span=length*Math.sqrt(3/5)/2;
 return [{offset:-span,weight:5/18},{offset:0,weight:4/9},{offset:span,weight:5/18}];
}
export function spotAngularFalloff(cosine:number,outer:number,inner:number){
 const cone=Math.max(0,Math.min(1,(cosine-outer)/Math.max(.001,inner-outer)));
 return cone**2*(3-2*cone);
}

// A bounded secondary diffuse term never receives energy from another
// independently powered room, even if the two probe cells are adjacent.
export function ownedBounceEnergy(energy:ArrayLike<number>,owners:ArrayLike<number>,receiver:number,source:number){
 const own=owners[receiver];
 return own>0&&own===owners[source]?Math.max(0,Math.min(5,energy[source]??0)):0;
}
