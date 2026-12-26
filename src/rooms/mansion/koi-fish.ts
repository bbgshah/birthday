import * as THREE from "three";
import {koiPose,koiFeedingBlend,type Pond} from "./koi-motion.ts";
import {isMobileScreen} from "../../video-render";

const palettes=[[0xf2e4c9,0xed431a,0x332d2b],[0xf6d99b,0xeaa01a,0x52392e],[0xe6e6dd,0x2c2b2a,0xef5528]];
// Smooth tapered torpedo with vertex-colour markings and curved fins.
// The same three indexed shapes are instanced across both ponds.
function fishGeometry(pattern:number,tail=false){
  const p:number[]=[],c:number[]=[],idx:number[]=[];
  const [base,patch,dark]=palettes[pattern].map(h=>new THREE.Color(h));
  const color=new THREE.Color();
  function vertex(x:number,y:number,z:number,tint:THREE.Color){const i=p.length/3;p.push(x,y,z);c.push(tint.r,tint.g,tint.b);return i;}
  const fin=base.clone().lerp(patch,.22),ring=12;
  if(tail){
    // Forked tail, slightly cambered, hinged just behind the body.
    const a=vertex(0,0,0,fin),b=vertex(0,.105,-.19,fin),d=vertex(0,.025,-.145,patch),
      e=vertex(0,0,-.12,fin),f=vertex(0,-.025,-.145,patch),g=vertex(0,-.093,-.19,fin);
    idx.push(a,b,d,a,d,e,a,e,f,a,f,g);
  }else{
    const rings=[
      [-.25,.018,.026],[-.195,.043,.049],[-.115,.076,.078],[-.015,.087,.087],
      [.075,.078,.076],[.155,.059,.063],[.215,.038,.042],[.25,.009,.013],
    ];
    for(let i=0;i<rings.length;i++){
      const [z,rx,ry]=rings[i];
      for(let j=0;j<ring;j++){
        const a=j/ring*Math.PI*2,x=Math.cos(a)*rx,y=Math.sin(a)*ry;
        const wav=Math.sin(z*23+3.2*Math.sin(a+pattern*1.3)+pattern*2.1)+.35*Math.cos(a*3-z*13);
        color.copy(base).lerp(patch,THREE.MathUtils.smoothstep(wav,.02,.6));
        if(y<-.025)color.lerp(base,.6);
        if(pattern!==1&&Math.sin(z*38+a*2+pattern)> .93)color.lerp(dark,.8);
        if(i===5&&(j===0||j===6))color.copy(dark);
        vertex(x,y,z,color);
        if(i){const a0=(i-1)*ring+j,a1=(i-1)*ring+(j+1)%ring,b0=i*ring+j,b1=i*ring+(j+1)%ring;idx.push(a0,a1,b0,a1,b1,b0);}
      }
    }
    const nose=vertex(0,0,.255,base),back=vertex(0,0,-.254,fin);
    for(let j=0;j<ring;j++){idx.push(back,(j+1)%ring,j,nose,(rings.length-1)*ring+j,(rings.length-1)*ring+(j+1)%ring);}
    for(const side of [-1,1]){
      const a=vertex(side*.062,-.025,.095,fin),b=vertex(side*.145,-.047,.023,fin),d=vertex(side*.13,-.057,-.072,patch),e=vertex(side*.050,-.036,-.025,fin);
      idx.push(a,b,e,b,d,e);
    }
    const a=vertex(0,.073,-.105,fin),b=vertex(0,.114,-.025,fin),d=vertex(0,.077,.068,fin);
    idx.push(a,b,d);
  }
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));g.setAttribute("color",new THREE.Float32BufferAttribute(c,3));
  g.setIndex(idx);g.computeVertexNormals();return g;
}
export function buildKoiFish(root:THREE.Group,ponds:readonly Pond[]){
  const mobile=isMobileScreen(navigator),perPond=mobile?6:9,group=new THREE.Group();group.name="Koi shoals";root.add(group);
  const finish={vertexColors:true,roughness:.48,side:THREE.DoubleSide};
  const material=mobile?new THREE.MeshStandardMaterial(finish):new THREE.MeshPhysicalMaterial({...finish,clearcoat:.17,clearcoatRoughness:.65});
  const bodies:THREE.InstancedMesh[]=[],tails:THREE.InstancedMesh[]=[];
  for(let pattern=0;pattern<3;pattern++){
    const count=ponds.length*perPond/3;
    const body=new THREE.InstancedMesh(fishGeometry(pattern),material,count),tail=new THREE.InstancedMesh(fishGeometry(pattern,true),material,count);
    for(const [mesh,label] of [[body,"Koi bodies"],[tail,"Koi tails"]] as const){
      mesh.name=label;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(mesh);
    }
    bodies.push(body);tails.push(tail);
  }
  const dummy=new THREE.Object3D(),tailMatrix=new THREE.Matrix4(),localTail=new THREE.Matrix4(),rotation=new THREE.Matrix4(),translation=new THREE.Matrix4();
  let elapsed=0,blend=0;
  function pose(dt:number,active:boolean){
    elapsed+=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));blend=koiFeedingBlend(blend,active,dt);
    const counts=[0,0,0];
    ponds.forEach((pond,p)=>{for(let i=0;i<perPond;i++){
      const pattern=(i+p)%3,id=counts[pattern]++,k=koiPose(pond,i+p*11,elapsed,blend);
      dummy.position.set(k.x,k.y,k.z);dummy.rotation.set(0,k.yaw,0);dummy.scale.setScalar(k.scale);dummy.updateMatrix();
      bodies[pattern].setMatrixAt(id,dummy.matrix);
      localTail.multiplyMatrices(translation.makeTranslation(0,0,-.25),rotation.makeRotationY(k.tail));
      tailMatrix.multiplyMatrices(dummy.matrix,localTail);tails[pattern].setMatrixAt(id,tailMatrix);
    }});
    for(const mesh of [...bodies,...tails])mesh.instanceMatrix.needsUpdate=true;
  }
  pose(0,false);
  return {group,count:ponds.length*perPond,get feeding(){return blend;},step(dt:number,active:boolean,near:boolean){
    group.visible=near;if(near)pose(dt,active);
  }};
}
