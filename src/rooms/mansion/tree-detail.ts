// Leaf canopy microgeometry is deterministic and shared by all garden trees.
// Radial displacement and analytic normals agree at duplicated UV vertices,
// avoiding the low-poly facets formerly caused by recomputing flat normals.
type V3=[number,number,number];
const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=(a:V3):V3=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l];};
const add=(a:V3,b:V3,k=1):V3=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const mul=(a:V3,k:number):V3=>[a[0]*k,a[1]*k,a[2]*k];
const TAU=Math.PI*2;
export function treeDetailBudget(mobile:boolean) {
  return mobile?{crown:1,nearCrown:1,leaves:2,nearLeaves:8,tipLeaves:0,bark:128,canopy:256}: {crown:1,nearCrown:2,leaves:9,nearLeaves:28,tipLeaves:5,bark:256,canopy:512};
}
export function canopySample(direction:V3) {
  const d=unit(direction);
  const a:V3=[5.6,3.2,6.8],b:V3=[-8.1,7.7,4.3],c:V3=[12.8,8.5,-10.7];
  const A=dot(a,d),B=dot(b,d),C=dot(c,d);
  const radius=1+.115*Math.sin(A)+.077*Math.cos(B)+.033*Math.sin(C);
  const gradient=add(add(mul(a,.115*Math.cos(A)),b,-.077*Math.sin(B)),c,.033*Math.cos(C));
  const tangent=add(gradient,d,-dot(gradient,d));
  return {position:mul(d,radius),normal:unit(add(mul(d,radius),tangent,-1))};
}
function randomSource(seed:number) {
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function leafSpray(count:number,seed=613) {
  const random=randomSource(seed);
  const positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let i=0;i<count;i++) {
    // Golden-angle shell distribution avoids bunching at the poles.
    const y=1-2*(i+.5)/count,az=i*2.399963+random()*.45,r=Math.sqrt(1-y*y);
    const n:V3=[Math.cos(az)*r,y,Math.sin(az)*r];
    const ref:V3=Math.abs(y)>.94?[1,0,0]:[0,1,0];
    const t=unit(cross(ref,n)),b=unit(cross(n,t)),theta=random()*TAU;
    const axis=add(mul(t,Math.cos(theta)),b,Math.sin(theta)),side=unit(cross(n,axis));
    const surface=canopySample(n).position,root=add(surface,n,.045+random()*.055);
    const length=.23+random()*.16,width=length*(.25+random()*.1);
    const points:[[number,number,number],[number,number]][]=[
      [[0,0,0],[.5,0]],
      [[.27,-.32,.027],[.13,.27]],[[.27,.32,.027],[.87,.27]],
      [[.52,0,.065],[.5,.52]],
      [[.72,-.48,.023],[0,.72]],[[.72,.48,.023],[1,.72]],
      [[1,0,.045],[.5,1]]
    ];
    const base=positions.length/3;
    for(const [[along,across,raise],tex] of points){
      const p=add(add(add(root,axis,along*length),side,across*width*2),n,raise);
      positions.push(...p);uv.push(...tex);
    }
    for(const index of [0,1,3,0,3,2,1,4,3,2,3,5,4,6,3,3,6,5])indices.push(base+index);
  }
  return {positions,uv,indices};
}

const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const fract=(n:number)=>n-Math.floor(n);
export function barkMaps(size:number,seed=976) {
  if(!Number.isInteger(size)||size<16)throw new Error("Invalid bark dimensions");
  const random=randomSource(seed),field=new Float32Array(32*32);
  for(let i=0;i<field.length;i++)field[i]=random();
  const noise=(u:number,v:number)=>{
    const x=fract(u)*32,y=fract(v)*32,ix=Math.floor(x),iy=Math.floor(y),a=fract(x),b=fract(y);
    const mix=(p:number,q:number,t:number)=>p+(q-p)*t*t*(3-2*t);
    return mix(mix(field[ix+32*iy],field[(ix+1)%32+32*iy],a),
      mix(field[ix+32*((iy+1)%32)],field[(ix+1)%32+32*((iy+1)%32)],a),b);
  };
  const pixels=new Uint8ClampedArray(size*size*4),linear=new Uint8ClampedArray(pixels.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(x+.5)/size,v=(y+.5)/size,grain=noise(u,v)-.5;
    const warped=u+.017*Math.sin(TAU*v)+.012*Math.sin(2*TAU*v+TAU*u)+.032*(noise(u,v*.25)-.5)*Math.sin(TAU*v)**2;
    const phase=fract(18*warped),seam=Math.min(phase,1-phase);
    const fissure=Math.pow(clamp(1-seam*6.4),2);
    const fine=Math.pow(clamp(1-Math.abs(Math.sin(TAU*(47*warped+noise(u,v)*.17)))*3.7),2);
    const plates=Math.sin(TAU*(u*6+v*2+grain*.36));
    const value=199+16*grain+8*plates-47*fissure-15*fine,i=(y*size+x)*4;
    pixels[i]=value+4;pixels[i+1]=value-5;pixels[i+2]=value-15;pixels[i+3]=255;
    linear[i]=145+13*plates+10*grain-37*fissure-12*fine;linear[i+1]=232+20*fissure-4*plates;linear[i+2]=128;linear[i+3]=255;
  }
  return {pixels,linear};
}
