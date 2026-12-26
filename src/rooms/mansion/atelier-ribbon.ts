// Closed, asymmetric sculptural ribbon with a genuinely thick elliptical
// cross-section. The periodic frame rotates along the loop; no image
// or copyrighted artwork is used.
export function atelierRibbon(segments=128,sides=12){
  const positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let i=0;i<=segments;i++){
    const t=i/segments*Math.PI*2,rad=.78+.12*Math.sin(3*t+.6),twist=t*2+.42;
    const cx=rad*Math.cos(t),cy=.26*Math.sin(2*t+.31),cz=rad*Math.sin(t);
    for(let j=0;j<=sides;j++){
      const a=j/sides*Math.PI*2,w=.165*Math.cos(a),h=.028*Math.sin(a);
      const radial=w*Math.cos(twist)-h*Math.sin(twist),vertical=w*Math.sin(twist)+h*Math.cos(twist);
      positions.push(cx+Math.cos(t)*radial,cy+vertical,cz+Math.sin(t)*radial);
      uv.push(i/segments,j/sides);
    }
  }
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
    const a=i*(sides+1)+j,b=a+sides+1;
    indices.push(a,a+1,b,b,a+1,b+1);
  }
  return {positions,uv,indices,segments,sides};
}
