export type PhoneQuad=readonly (readonly [number,number])[];
const W=393,H=846;
function cross(ax:number,ay:number,bx:number,by:number){return ax*by-ay*bx;}
// Reject near-plane, enormous and folded projections before asking the
// browser compositor to allocate a transformed phone surface.
export function phoneProjection(q:PhoneQuad|null|undefined,viewportW:number,viewportH:number,mobile:boolean){
  if(!q||q.length!==4||!(viewportW>0&&viewportH>0)||!Number.isFinite(viewportW+viewportH))return null;
  for(const [x,y] of q)if(!Number.isFinite(x+y)||x< -viewportW||x>2*viewportW||y< -viewportH||y>2*viewportH)return null;
  for(let i=0;i<4;i++){
    const [x,y]=q[i],[nx,ny]=q[(i+1)%4],[tx,ty]=q[(i+2)%4];
    if(cross(nx-x,ny-y,tx-nx,ty-ny)<=1)return null;
  }
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=q;
  const width=Math.max(Math.hypot(x1-x0,y1-y0),Math.hypot(x2-x3,y2-y3)),height=Math.max(Math.hypot(x3-x0,y3-y0),Math.hypot(x2-x1,y2-y1));
  if(width<8||height<16||width>viewportW*1.8||height>viewportH*1.8)return null;
  const dx=x0-x1+x2-x3,dy=y0-y1+y2-y3;
  if(mobile){
    // The mobile handset turns face-on during the existing raise motion.
    // A stable two-dimensional affine layer avoids WebKit perspective
    // surfaces over the live GPU canvas. Hide it until it is nearly flat.
    if(Math.hypot(dx,dy)>Math.max(2,.018*Math.min(width,height)))return null;
    const m=[(x1-x0)/W,(y1-y0)/W,(x3-x0)/H,(y3-y0)/H,x0,y0];
    return "matrix("+m.map((n,i)=>n.toFixed(i>=4?1:5)).join(",")+")";
  }
  const dx1=x1-x2,dx2=x3-x2,dy1=y1-y2,dy2=y3-y2;
  let g=0,h=0;
  if(Math.abs(dx)>1e-9||Math.abs(dy)>1e-9){
    const det=dx1*dy2-dx2*dy1;if(Math.abs(det)<1e-9)return null;
    g=(dx*dy2-dx2*dy)/det;h=(dx1*dy-dx*dy1)/det;
  }
  // All homogeneous divisors must stay comfortably away from zero.
  if(Math.min(1,1+g,1+h,1+g+h)<.2||Math.max(1+g,1+h,1+g+h)>5)return null;
  const a=(x1-x0+g*x1)/W,b=(x3-x0+h*x3)/H,d=(y1-y0+g*y1)/W,e=(y3-y0+h*y3)/H;
  const m=[a,d,0,g/W,b,e,0,h/H,0,0,1,0,x0,y0,0,1];
  return m.every(Number.isFinite)?"matrix3d("+m.join(",")+")":null;
}

// Convert client coordinates back to the logical 393 × 846 screen.
// The projected DOM already handles ordinary clicks, but swipe distances,
// velocities and transforms must use its inverse (not CSS viewport pixels).
export function phoneLocalPoint(matrix:string,x:number,y:number):[number,number]|null {
  if(!Number.isFinite(x+y))return null;
  const [kind,raw]=matrix.split("(");
  if(!raw?.endsWith(")"))return null;
  const m=raw.slice(0,-1).split(",").map(Number);
  if(!m.every(Number.isFinite))return null;
  let a:number,b:number,c:number,d:number,e:number,f:number,g:number,h:number;
  if(kind==="matrix"&&m.length===6){
    [a,d,b,e,c,f]=m; g=h=0;
  }else if(kind==="matrix3d"&&m.length===16){
    [a,d,,g,b,e,,h,,,,,c,f]=m;
  }else return null;
  // x = (a*u+b*v+c)/(1+g*u+h*v); solve the two linear equations.
  const ax=a-g*x,bx=b-h*x,ay=d-g*y,by=e-h*y;
  const det=ax*by-bx*ay;
  if(!Number.isFinite(det)||Math.abs(det)<1e-10)return null;
  const u=((x-c)*by-bx*(y-f))/det,v=(ax*(y-f)-(x-c)*ay)/det;
  return Number.isFinite(u+v)?[u,v]:null;
}
