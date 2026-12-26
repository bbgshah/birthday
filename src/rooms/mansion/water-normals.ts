// The normal field is the gradient of one periodic wave-height function,
// not unrelated red/green noise. Integer modes tile cleanly in both axes.
const TAU=Math.PI*2;
const waves=[
  [1,3,.012,0],[-4,2,.004,.83],[7,1,.002,1.84],[3,-6,.0028,2.45],[11,9,.001,.38],
] as const;
export function waterNormal(u:number,v:number) {
  let dx=0,dy=0;
  for(const [kx,ky,amplitude,phase] of waves){
    const slope=TAU*amplitude*Math.cos(TAU*(kx*u+ky*v)+phase);
    dx+=kx*slope;dy+=ky*slope;
  }
  const length=Math.hypot(dx,dy,1);
  return [-dx/length,-dy/length,1/length] as const;
}
// Light refracted by a shallow periodic height field concentrates where
// the bottom-plane mapping compresses. The 2x2 Hessian approximation
// gives connected caustic ridges instead of unrelated texture noise.
export function waterCausticFocus(u:number,v:number){
  // Refract into a slightly warped bottom-plane coordinate. The
  // periodic warp breaks aligned rows without introducing texture seams.
  const a=u+.063*Math.sin(TAU*(2*u+v)+.7)+.047*Math.sin(TAU*(3*v-u));
  const b=v+.052*Math.sin(TAU*(u-2*v)+1.3)+.039*Math.sin(TAU*(3*u+v));
  function ridge(x:number,y:number,depth:number){
    let xx=0,xy=0,yy=0;
    for(const [kx,ky,amplitude,phase] of waves){
      const curvature=-TAU*TAU*amplitude*Math.sin(TAU*(kx*x+ky*y)+phase);
      xx+=kx*kx*curvature;xy+=kx*ky*curvature;yy+=ky*ky*curvature;
    }
    const determinant=(1+depth*xx)*(1+depth*yy)-(depth*xy)**2;
    // Focusing is strongest on thin fold lines, not a broad clipped band.
    return Math.exp(-Math.abs(determinant)*4.8);
  }
  return Math.max(ridge(a,b,.16),.56*ridge(b+.19,a+.37,.115));

}
export function waterCausticPixels(size:number){
  if(!Number.isInteger(size)||size<8)throw Error("Invalid water caustic map size");
  const data=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const focus=waterCausticFocus((x+.5)/size,(y+.5)/size),i=(y*size+x)*4;
    const luminance=202+22*focus;
    data[i]=luminance-12;data[i+1]=luminance;data[i+2]=luminance-4;data[i+3]=255;
  }
  return data;
}
export function waterNormalSize(mobile:boolean){return mobile?64:128;}
export function waterNormalPixels(size:number) {
  if(!Number.isInteger(size)||size<8)throw new Error("Invalid water normal map size");
  const data=new Uint8ClampedArray(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const n=waterNormal((x+.5)/size,(y+.5)/size),i=(x+y*size)*4;
    for(let j=0;j<3;j++)data[i+j]=127.5*(n[j]+1);
    data[i+3]=255;
  }
  return data;
}
export function rippleAdvance(offset:{x:number;y:number},dt:number,moving:boolean) {
  if(!(dt>0)||!Number.isFinite(dt))return;
  const step=Math.min(dt,.12);
  // Integrate the phase; switching the pump cannot jump an existing ripple.
  offset.x=(offset.x+step*(moving ? .035 : .008))%1;
  offset.y=(offset.y+step*(moving ? .026 : .006))%1;
}
