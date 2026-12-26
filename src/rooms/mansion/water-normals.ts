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
