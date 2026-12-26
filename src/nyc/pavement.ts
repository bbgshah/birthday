import {DoubleSide,DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,type Material,type Texture} from "three";
import {MeshStandardNodeMaterial} from "three/webgpu";
import {attribute,materialEmissive,materialColor,materialNormal,materialRoughness,mix,normalView,positionWorld,smoothstep,texture,uniform,uv,vec3} from "three/tsl";

// A single seamless height field per world. Sample it again at a different
// scale to break up repeated aggregate and to collect water in local lows.
function asphaltField(){
  const n=128, pixels=new Uint8Array(n*n*4);
  let seed=37;
  const field=Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function lattice(x:number,y:number,k:number){
    const u=x*k/n,v=y*k/n,i=Math.floor(u),j=Math.floor(v);
    const tap=(a:number,b:number)=>field[(a%k)+(b%k)*n];
    const f=(s:number)=>s*s*(3-2*s);
    const a=f(u-i),b=f(v-j);
    return ((1-a)*tap(i,j)+a*tap(i+1,j))*(1-b)+((1-a)*tap(i,j+1)+a*tap(i+1,j+1))*b;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const h=.5*lattice(x,y,5)+.28*lattice(x,y,11)+.15*lattice(x,y,29)+.07*lattice(x,y,64);
    pixels.set([255*h,255*lattice(x,y,17),255*field[y*n+x],255],4*(y*n+x));
  }
  const map=new DataTexture(pixels,n,n);
  map.wrapS=map.wrapT=RepeatWrapping;map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;map.generateMipmaps=map.needsUpdate=true;
  return map;
}
const controls=new WeakMap<Material,{value:number}>();
export function setWetness(mat:Material,wet:number){
  const control=controls.get(mat);
  if(control)control.value=wet;
}
export function paving(){
  const field=asphaltField(),wet=uniform(0);
  const ground=positionWorld.xz;
  const macro=texture(field,ground.mul(.064)),fine=texture(field,ground.mul(.357));
  const height=macro.r.mul(.68).add(fine.r.mul(.24)).add(fine.b.mul(.08));
  return (map:Texture,road=false)=>{
    const m=new MeshStandardNodeMaterial({map,side:DoubleSide});
    if(road)m.addEventListener("dispose",()=>field.dispose());
    controls.set(m,wet);
    const depth=wet.mul(road?.64:.57).sub(height);
    const puddle=smoothstep(.016,.105,depth);
    const wear=macro.g.mul(.29).add(fine.g.mul(.14)).add(.78);
    m.colorNode=materialColor.rgb.mul(wear).mul(puddle.mul(-.36).add(1));
    m.roughnessNode=mix(materialRoughness.mul(wear).clamp(.34,1),fine.r.mul(.055).add(.069),puddle);
    m.normalNode=mix(materialNormal,normalView,puddle.mul(.96)).normalize();
    return m;
  };
}

// Glazed openings already have a constant tint per pane. Derive blind drop,
// lamellae and occupancy from that attribute, never from camera coordinates.
export function glazing(occupied:boolean){
  const m=new MeshStandardNodeMaterial({side:DoubleSide,vertexColors:true,roughness:.19,metalness:.08});
  const tint=attribute("color","vec3");
  const tenant=tint.dot(vec3(23.1,36.3,18.7)).fract();
  const v=uv().y.mul(.302).fract();
  const slat=uv().y.mul(21).fract();
  const blind=smoothstep(tenant.mul(.39).add(.55),tenant.mul(.39).add(.56),v);
  const pleats=uv().x.mul(29).sin().mul(.13).add(.76);
  const fabric=blind.mul(slat.mul(.34).add(.66)).add(pleats.mul(.13)).add(.04);
  m.colorNode=mix(vec3(.22,.24,.25),vec3(.84,.76,.61),fabric);
  m.roughnessNode=fabric.mul(.12).add(.135);
  if(occupied){
    const lamp=tenant.mul(22).fract();
    const emission=mix(vec3(1,.52,.22),vec3(1,.85,.68),lamp);
    const shade=pleats.mul(.22).add(.24).add(blind.mul(slat.mul(.26).add(.13)));
    m.emissiveNode=emission.mul(shade).mul(smoothstep(.33,.42,tenant)).mul(uniform(0).onObjectUpdate(()=>m.emissiveIntensity));
  }
  return m;
}

// Mid-distance UVs repeat every two bays and two floors. Key each cell
// independently using its address and the existing per-building colour.
export function buildingSkin(map:Texture,glass:boolean){
  const m=new MeshStandardNodeMaterial({map,side:DoubleSide,vertexColors:true,roughness:glass?.32:.83,metalness:glass?.15:0});
  const cell=uv().mul(2).floor(),tint=attribute("color","vec3");
  const seed=cell.x.mul(.75488).add(cell.y.mul(.56984)).add(tint.r.mul(13)).fract();
  const light=seed.mul(seed.add(19.3)).fract();
  const streak=uv().x.mul(7.61).add(tint.b.mul(12)).sin().mul(.045).add(.93);
  m.colorNode=materialColor.rgb.mul(streak).mul(glass?light.mul(.34).add(.72):1);
  m.emissiveNode=materialEmissive.mul(smoothstep(.45,.6,light));
  return m;
}
