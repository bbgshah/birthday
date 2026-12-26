import * as THREE from "three";
import type { CityMaterials } from "./materials.ts";
import { insidePolygon, buildingBounds, tileOrigin, TILE, distanceToSegment, type Poly, type Tile } from "./model.ts";
import { withinProperty, onApproach } from "./site.ts";

type P=[number,number,number];
type XZ={x:number;z:number};
type Segment={name:string;kind:number;half:number;ax:number;az:number;bx:number;bz:number;dx:number;dz:number;length:number;seed:number};
type Candidate=XZ&{segment:Segment;side:number;distance:number;seed:number};
const palette=new Map<number,THREE.Color>();
const C=(hex:number)=>{let c=palette.get(hex);if(!c){c=new THREE.Color(hex);palette.set(hex,c)}return c};
function hash(s:string){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function choose(seed:number,values:number[]){return values[seed%values.length]}
function distance(a:XZ,b:XZ){return Math.hypot(a.x-b.x,a.z-b.z)}
function indexed(polys:Poly[]){return polys.map(poly=>({poly,...buildingBounds(poly)}))}
type PolyIndex=ReturnType<typeof indexed>;
function contained(index:PolyIndex,x:number,z:number){return index.some(p=>x>=p.x1&&x<=p.x2&&z>=p.z1&&z<=p.z2&&insidePolygon(p.poly,x,z))}
function nearbySegment(s:Segment,focus:XZ,r:number){return distanceToSegment(focus.x,focus.z,s.ax,s.az,s.bx,s.bz).distance<=r}
const p=(x:number,y:number,z:number):P=>[x,y,z];

// Single flat-normal, vertex-colour mesh per tile; the shared PBR material is
// owned/disposed by CityMaterials. No lights, textures or draw per prop.
class Detail {
  readonly positions:number[]=[];readonly colors:number[]=[];
  readonly cap:number;constructor(cap:number){this.cap=cap}
  room(triangles:number){return this.positions.length/9+triangles<=this.cap}
  tri(a:P,b:P,c:P,hex:number){if(!this.room(1))return;this.positions.push(...a,...b,...c);const color=C(hex);for(let i=0;i<3;i++)this.colors.push(color.r,color.g,color.b)}
  quad(a:P,b:P,c:P,d:P,hex:number){this.tri(a,b,c,hex);this.tri(a,c,d,hex)}
  top(a:P,b:P,c:P,d:P,hex:number){if((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0])>0)this.quad(a,d,c,b,hex);else this.quad(a,b,c,d,hex)}
  box(x:number,y:number,z:number,w:number,h:number,d:number,dx:number,dz:number,hex:number,top=hex){
    const q=(a:number,b:number,c:number)=>p(x+dx*a-dz*c,y+b,z+dz*a+dx*c);
    const a=q(-w/2,-h/2,-d/2),b=q(w/2,-h/2,-d/2),c=q(w/2,-h/2,d/2),e=q(-w/2,-h/2,d/2);
    const f=q(-w/2,h/2,-d/2),g=q(w/2,h/2,-d/2),j=q(w/2,h/2,d/2),k=q(-w/2,h/2,d/2);
    this.quad(a,f,g,b,hex);this.quad(b,g,j,c,hex);this.quad(c,j,k,e,hex);this.quad(e,k,f,a,hex);this.top(f,g,j,k,top);this.quad(a,b,c,e,hex);
  }
  tube(a:P,b:P,r0:number,r1:number,hex:number,sides=8){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),axis=end.clone().sub(start);if(axis.lengthSq()<1e-6)return;axis.normalize();
    const u=new THREE.Vector3(Math.abs(axis.y)>.95?1:0,Math.abs(axis.y)>.95?0:1,0).cross(axis).normalize(),v=axis.clone().cross(u);
    const ring=(pos:THREE.Vector3,r:number,i:number):P=>{const angle=i*Math.PI*2/sides;return p(pos.x+r*(u.x*Math.cos(angle)+v.x*Math.sin(angle)),pos.y+r*(u.y*Math.cos(angle)+v.y*Math.sin(angle)),pos.z+r*(u.z*Math.cos(angle)+v.z*Math.sin(angle)))};
    for(let i=0;i<sides;i++){const j=(i+1)%sides,A=ring(start,r0,i),B=ring(start,r0,j),D=ring(end,r1,i),E=ring(end,r1,j);this.quad(A,B,E,D,hex);if(r0>0)this.tri(a,B,A,hex);if(r1>0)this.tri(b,D,E,hex)}
  }
  finish(m:CityMaterials){if(!this.positions.length)return null;const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(this.positions,3));g.setAttribute("color",new THREE.Float32BufferAttribute(this.colors,3));g.computeVertexNormals();g.computeBoundingSphere();const mesh=new THREE.Mesh(g,m.streetDetail);mesh.name="Original curb and street furniture, illustrative";return mesh}
}

const FONT:Record<string,string[]>={
 A:["01110","10001","10001","11111","10001","10001","10001"],B:["11110","10001","10001","11110","10001","10001","11110"],
 C:["01111","10000","10000","10000","10000","10000","01111"],D:["11110","10001","10001","10001","10001","10001","11110"],
 E:["11111","10000","10000","11110","10000","10000","11111"],F:["11111","10000","10000","11110","10000","10000","10000"],
 G:["01111","10000","10000","10111","10001","10001","01111"],H:["10001","10001","10001","11111","10001","10001","10001"],
 I:["111","010","010","010","010","010","111"],J:["00111","00010","00010","00010","10010","10010","01100"],
 K:["10001","10010","10100","11000","10100","10010","10001"],L:["10000","10000","10000","10000","10000","10000","11111"],
 M:["10001","11011","10101","10101","10001","10001","10001"],N:["10001","11001","10101","10011","10001","10001","10001"],
 O:["01110","10001","10001","10001","10001","10001","01110"],P:["11110","10001","10001","11110","10000","10000","10000"],
 Q:["01110","10001","10001","10001","10101","10010","01101"],R:["11110","10001","10001","11110","10100","10010","10001"],
 S:["01111","10000","10000","01110","00001","00001","11110"],T:["11111","00100","00100","00100","00100","00100","00100"],
 U:["10001","10001","10001","10001","10001","10001","01110"],V:["10001","10001","10001","10001","10001","01010","00100"],
 W:["10001","10001","10001","10101","10101","11011","10001"],X:["10001","10001","01010","00100","01010","10001","10001"],
 Y:["10001","10001","01010","00100","00100","00100","00100"],Z:["11111","00001","00010","00100","01000","10000","11111"],
 "0":["01110","10001","10011","10101","11001","10001","01110"],"1":["010","110","010","010","010","010","111"],
 "2":["01110","10001","00001","00010","00100","01000","11111"],"3":["11110","00001","00001","01110","00001","00001","11110"],
 "4":["00010","00110","01010","10010","11111","00010","00010"],"5":["11111","10000","10000","11110","00001","00001","11110"],
 "6":["01110","10000","10000","11110","10001","10001","01110"],"7":["11111","00001","00010","00100","01000","01000","01000"],
 "8":["01110","10001","10001","01110","10001","10001","01110"],"9":["01110","10001","10001","01111","00001","00001","01110"],
 ".":["0","0","0","0","0","0","1"],"-":["000","000","000","111","000","000","000"]
};
function streetBlade(b:Detail,c:Candidate,y:number){
  const text=c.segment.name.toUpperCase().replace(/[^A-Z0-9 .-]/g,"").slice(0,22).trim();if(!text||!b.room(1200))return false;
  const {x,z,segment:{dx,dz}}=c,chars=[...text],length=chars.reduce((n,v)=>n+(FONT[v]?.[0].length??3)+1,0)-1,width=Math.max(1.05,Math.min(1.9,length*.026+.14)),scale=Math.min(.025,(width-.14)/length);
  b.tube(p(x,y,z),p(x,y+3.12,z),.037,.028,0x626862,7);
  // The name is the recorded centerline label; the blade and pole are illustrative.
  const sx=x+dx*width*.37,sz=z+dz*width*.37,sy=y+2.92;
  b.box(sx,sy,sz,width,.245,.032,dx,dz,0x295c43,0x31684b);
  let offset=-length*scale/2;
  const q=(u:number,v:number)=>p(sx+dx*u-dz*.018,sy+v,sz+dz*u+dx*.018);
  for(const char of chars){const glyph=FONT[char];if(glyph)for(let r=0;r<glyph.length;r++)for(let col=0;col<glyph[r].length;col++)if(glyph[r][col]==="1"){
    const a=offset+col*scale,top=(3.5-r)*scale;
    b.quad(q(a,top),q(a+scale*.86,top),q(a+scale*.86,top-scale*.86),q(a,top-scale*.86),0xe7e7da)
  }offset+=((glyph?.[0].length??3)+1)*scale}
  return true;
}
function lamp(b:Detail,c:Candidate,y:number){
  const {x,z,segment:{dx,dz,half},side,seed}=c,lightHeight=half>=5?8.4:6.6,reach=half>=5?1.55:1.08;
  const tx=dz*side,tz=-dx*side,metal=choose(seed,[0x424a4c,0x545b59,0x535754]),base=0x8a8c84;
  b.tube(p(x,y,z),p(x,y+.23,z),.18,.115,base,8);
  b.tube(p(x,y+.18,z),p(x,y+lightHeight-.5,z),.095,.047,metal,8);
  const a=p(x,y+lightHeight-.58,z),elbow=p(x+tx*.52,y+lightHeight,z+tz*.52),end=p(x+tx*reach,y+lightHeight+.02,z+tz*reach);
  b.tube(a,elbow,.048,.038,metal,7);b.tube(elbow,end,.038,.03,metal,7);
  b.box(end[0]+tx*.16,end[1]-.06,end[2]+tz*.16,.54,.11,.22,tx,tz,0x464b4a,0x6c716b);
  b.box(end[0]+tx*.16,end[1]-.12,end[2]+tz*.16,.37,.02,.15,tx,tz,0xd8d7c4);
  return {x:end[0]+tx*.16,y:end[1]-.135,z:end[2]+tz*.16,angle:-Math.atan2(tz,tx),ground:y};
}
function hydrant(b:Detail,c:Candidate,y:number){
  const {x,z,segment:{dx,dz}}=c;
  b.tube(p(x,y,z),p(x,y+.08,z),.17,.145,0x777a76,8);
  b.tube(p(x,y+.06,z),p(x,y+.67,z),.12,.112,0x383c3d,9);
  b.tube(p(x,y+.64,z),p(x,y+.77,z),.15,.065,0xb0b2ae,9);
  for(const side of [-1,1]){b.tube(p(x,y+.42,z),p(x+dx*.19*side,y+.42,z+dz*.19*side),.07,.075,0x686c69,7);b.tube(p(x+dx*.19*side,y+.42,z+dz*.19*side),p(x+dx*.22*side,y+.42,z+dz*.22*side),.075,.067,0xb6b7b1,7)}
}
function bin(b:Detail,c:Candidate,y:number){
  const {x,z}=c,metal=0x3c584b,n=8;
  b.tube(p(x,y+.02,z),p(x,y+.08,z),.22,.23,0x454b44,n);
  b.tube(p(x,y+.08,z),p(x,y+.76,z),.21,.28,0x3d4941,n);
  b.tube(p(x,y+.75,z),p(x,y+.82,z),.29,.29,metal,n);
  b.tube(p(x,y+.821,z),p(x,y+.823,z),.225,.225,0x242b26,n);
  for(let i=0;i<n;i++){const a=i*2*Math.PI/n;const ax=Math.cos(a),az=Math.sin(a);b.tube(p(x+ax*.216,y+.1,z+az*.216),p(x+ax*.285,y+.76,z+az*.285),.017,.017,0x60705d,5)}
}
function bench(b:Detail,c:Candidate,y:number){
  const {x,z,segment:{dx,dz},side}=c,metal=0x454b47,wood=0x856d51;
  for(const sign of [-1,1]){const px=x+dx*.63*sign,pz=z+dz*.63*sign;b.box(px,y+.25,pz,.07,.5,.34,dx,dz,metal);b.box(px-dz*.18*side,y+.65,pz+dx*.18*side,.06,.56,.06,dx,dz,metal)}
  for(let i=0;i<3;i++){const off=(i-1)*.13;b.box(x-dz*off,y+.47,z+dx*off,1.56,.055,.115,dx,dz,wood)}
  for(let i=0;i<2;i++)b.box(x-dz*.2*side,y+.71+i*.13,z+dx*.2*side,1.56,.105,.055,dx,dz,wood);
}
function grate(b:Detail,c:Candidate,y:(x:number,z:number)=>number){
  const s=c.segment,nx=-s.dz*c.side,nz=s.dx*c.side,x=c.x-nx*1.08,z=c.z-nz*1.08,cy=y(x,z)+.164;
  b.box(x,cy,z,.63,.016,.30,s.dx,s.dz,0x3b4243);
  for(let i=-2;i<=2;i++)b.box(x+s.dx*i*.11,cy+.01,z+s.dz*i*.11,.023,.014,.25,s.dx,s.dz,0x666963);
}
function segments(tile:Tile):Segment[]{
  const out:Segment[]=[];
  for(const [name,kind,width,r] of tile.centers){
    // Sidewalk strips use these actual centerline classes; bridges and
    // non-road paths intentionally never receive generic street furniture.
    if(![1,8,10].includes(kind)||width<45||width>420)continue;
    for(let i=2;i+1<r.length;i+=2){
      const ax=r[i-2]/10,az=r[i-1]/10,bx=r[i]/10,bz=r[i+1]/10,length=Math.hypot(bx-ax,bz-az);
      if(length<.65||!Number.isFinite(length))continue;
      out.push({name,kind,half:width/20,ax,az,bx,bz,dx:(bx-ax)/length,dz:(bz-az)/length,length,seed:hash(tile.id+":"+name+":"+r[i-2]+":"+r[i-1])})
    }
  }return out;
}
export function buildStreetDetail(tile:Tile,m:CityMaterials,mobile:boolean,height:(x:number,z:number)=>number,focus:XZ={x:TILE/2,z:TILE/2}):THREE.Group{
  const group=new THREE.Group();group.name="Illustrative street detail";
  if(!tile.walk.length||!tile.centers.length)return group;
  const b=new Detail(mobile?5200:10500),walk=indexed(tile.walk),road=indexed(tile.roads),parks=indexed(tile.parks),buildings=indexed(tile.b.map(x=>x[5])),o=tileOrigin(tile.id);
  const radius=mobile?72:100,inside=(x:number,z:number,margin=.2)=>x>=margin&&z>=margin&&x<=TILE-margin&&z<=TILE-margin&&!withinProperty(o.x+x,o.z+z,.35)&&!onApproach(o.x+x,o.z+z);
  const street=segments(tile).filter(s=>nearbySegment(s,focus,radius+15));
  // Recessed soil, iron edging and radial ribs only where the census
  // trunk and the entire rim fit the walk. Share the existing triangle cap.
  let pits=0;
  const trees=tile.trees.map(t=>({x:t[0]/10,z:t[1]/10})).filter(t=>distance(t,focus)<42)
    .sort((a,c)=>distance(a,focus)-distance(c,focus));
  for(const {x,z} of trees){
    if(pits>=(mobile?3:8)||!b.room(180))break;
    const rim=Array.from({length:12},(_,i)=>({x:x+.67*Math.cos(i*Math.PI/6),z:z+.67*Math.sin(i*Math.PI/6)}));
    if(!rim.every(t=>inside(t.x,t.z)&&contained(walk,t.x,t.z)&&!contained(buildings,t.x,t.z)))continue;
    const y=height(x,z)+.245;
    if(!Number.isFinite(y))continue;
    pits++;
    const corner=(i:number,r:number,h:number)=>p(x+r*Math.cos(i*Math.PI/6),y+h,z+r*Math.sin(i*Math.PI/6));
    for(let i=0;i<12;i++){
      b.tri(p(x,y,z),corner(i+1,.67,0),corner(i,.67,0),0x3b3128);
      b.top(corner(i,.59,.02),corner(i,.67,.02),corner(i+1,.67,.02),corner(i+1,.59,.02),0x494742);
      b.quad(corner(i,.67,-.045),corner(i,.67,.02),corner(i+1,.67,.02),corner(i+1,.67,-.045),0x2e2925);
      b.top(corner(i,.27,.012),corner(i,.6,.012),corner(i+.13,.6,.012),corner(i+.13,.27,.012),0x343334);
    }
  }
  const candidates:Candidate[]=[],curbSeen=new Set<string>();
  // Sidewalk adjacency—not centerline guessing alone—validates every curb.
  // Gaps at junctions and tile boundaries follow the mapped pavement.
  for(const s of street)for(const side of [-1,1]){
    const nx=-s.dz*side,nz=s.dx*side,edge=s.half;
    const center=(at:number,off:number)=>({x:s.ax+s.dx*at+nx*off,z:s.az+s.dz*at+nz*off});
    const kerb=(at:number)=>{const inner=center(at,edge-.21),outer=center(at,edge+.27);return inside(outer.x,outer.z)&&contained(road,inner.x,inner.z)&&contained(walk,outer.x,outer.z)};
    const curbStep=3.4,n=Math.ceil(s.length/curbStep);
    for(let i=0;i<n&&b.room(8);i++){
      const a=i*s.length/n+.025,d=(i+1)*s.length/n-.025,mid=(a+d)/2,x=center(mid,edge);
      const curbKey=Math.round(x.x*4)+","+Math.round(x.z*4);
      if(d-a<.2||distance(x,focus)>radius+10||curbSeen.has(curbKey)||!kerb(a)||!kerb(mid)||!kerb(d))continue;curbSeen.add(curbKey);
      const q=(at:number,off:number,up:number):P=>{const v=center(at,off);return p(v.x,height(v.x,v.z)+up,v.z)};
      const c0=q(a,edge-.035,.151),c1=q(d,edge-.035,.151),c2=q(d,edge-.035,.281),c3=q(a,edge-.035,.281),d2=q(d,edge+.14,.281),d3=q(a,edge+.14,.281);
      if(distance(x,focus)<42&&b.room(10)){
        b.top(q(a,edge-.27,.156),q(d,edge-.27,.156),q(d,edge-.035,.156),q(a,edge-.035,.156),0x373634);
        b.top(q(a,edge-.065,.157),q(d,edge-.065,.157),q(d,edge-.036,.157),q(a,edge-.036,.157),0x242320);
        b.top(q(a,edge+.14,.228),q(a+.016,edge+.14,.228),q(a+.016,edge+1.48,.228),q(a,edge+1.48,.228),0x696661);
      }
      b.quad(c0,c1,c2,c3,choose(s.seed+i,[0x8c8c83,0x999a91,0x878a83]));
      b.top(c3,c2,d2,d3,choose(s.seed+i,[0xb4b1a6,0xa9aaa0,0xbcb9ad]));
    }
    // Moderately spaced deterministic candidates; avoid invisible placement
    // outside sidewalks or within actual building footprints/tree trunks.
    const step=mobile?25:19,phase=3+(s.seed%13);
    for(let at=phase;at<s.length-2;at+=step){
      const v=center(at,edge+.77),dist=distance(v,focus),seed=hash(s.seed+":"+side+":"+Math.round(at));
      if(dist>radius||!inside(v.x,v.z,1.2)||!contained(walk,v.x,v.z)||contained(buildings,v.x,v.z))continue;
      if(tile.trees.some(t=>Math.hypot(t[0]/10-v.x,t[1]/10-v.z)<.72))continue;
      candidates.push({...v,segment:s,side,distance:dist,seed});
    }
  }
  candidates.sort((a,z)=>a.distance-z.distance||a.seed-z.seed);
  const placed:XZ[]=[];const glow:ReturnType<typeof lamp>[]=[];let signs=0,lamps=0,props=0;
  for(const c of candidates){
    if(props>=(mobile?17:30)||!b.room(500))break;
    if(placed.some(x=>distance(x,c)<5.5))continue;
    const y=height(c.x,c.z)+.24,kind=c.seed%8;
    if(!Number.isFinite(y))continue;
    if(kind<3&&lamps<(mobile?7:12)){glow.push(lamp(b,c,y));lamps++}
    else if(kind===3&&signs<(mobile?3:6)&&streetBlade(b,c,y)){signs++}
    else if(kind===4)hydrant(b,c,y);
    else if(kind===5)bin(b,c,y);
    else if(kind===6&&contained(parks,c.x-c.segment.dz*c.side*1.4,c.z+c.segment.dx*c.side*1.4))bench(b,c,y);
    else {const nx=-c.segment.dz*c.side,nz=c.segment.dx*c.side;if(!contained(road,c.x-nx*1.08,c.z-nz*1.08))continue;grate(b,c,height)}
    placed.push(c);props++;
  }
  // Restrained ladder-style crosswalks only near connected, differently
  // oriented road endpoints. These are illustrative paint, not surveyed signs.
  let crossings=0;
  for(const s of street){
    if(crossings>=(mobile?3:6)||!b.room(80))break;if(s.kind!==1||s.half<3||s.half>12||s.length<8)continue;
    const intersection=street.find(t=>t!==s&&t.kind===1&&t.name!==s.name&&Math.abs(t.dx*s.dx+t.dz*s.dz)<.86&&(Math.hypot(t.ax-s.ax,t.az-s.az)<4||Math.hypot(t.bx-s.ax,t.bz-s.az)<4));
    if(!intersection)continue;const x=s.ax+s.dx*3.9,z=s.az+s.dz*3.9;if(distance({x,z},focus)>radius||!inside(x,z,2)||placed.some(v=>distance(v,{x,z})<3))continue;
    const nx=-s.dz,nz=s.dx,paint=(u:number,v:number):P=>{const px=x+s.dx*u+nx*v,pz=z+s.dz*u+nz*v;return p(px,height(px,pz)+.194,pz)};
    let painted=0;
    for(let v=-s.half+.65;v<s.half-.8;v+=1.12){
      const a=paint(-1.25,v),d=paint(1.25,v),e=paint(1.25,v+.47),f=paint(-1.25,v+.47);
      if([a,d,e,f].every(q=>inside(q[0],q[2])&&contained(road,q[0],q[2]))){b.top(a,d,e,f,0xd7d5c8);painted++}
    }if(painted){placed.push({x,z});crossings++}
  }
  const mesh=b.finish(m);if(mesh)group.add(mesh);
  if(glow.length){
    const light=new THREE.InstancedMesh(new THREE.BoxGeometry(.35,.027,.14),m.streetLampGlow,glow.length);
    const pool=new THREE.InstancedMesh(new THREE.PlaneGeometry(5.4,5.4),m.streetLightPool,glow.length);
    const o=new THREE.Object3D();
    for(let i=0;i<glow.length;i++){const l=glow[i];o.position.set(l.x,l.y,l.z);o.rotation.set(0,l.angle,0);o.updateMatrix();light.setMatrixAt(i,o.matrix);
      o.position.set(l.x,height(l.x,l.z)+.27,l.z);o.rotation.set(-Math.PI/2,0,0);o.updateMatrix();pool.setMatrixAt(i,o.matrix);}
    light.instanceMatrix.needsUpdate=true;pool.instanceMatrix.needsUpdate=true;light.computeBoundingSphere();pool.computeBoundingSphere();
    light.name="Illustrative street lamp glow";pool.name="Illustrative near-street lamp pools";group.add(light,pool);
  }
  return group;
}
