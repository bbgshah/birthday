import {Vector3,type Texture} from "three";
import {PMREMNode,type NodeBuilder,type Node} from "three/webgpu";
import {Fn,If,mix,positionWorld,renderGroup,smoothstep,uniform} from "three/tsl";
import type {ReflectionProxy} from "./reflection-capture-layout";
import {BOX_REFLECTION as B} from "./box-reflection-model.ts";
type Context={getUV?:(node:Node,builder:NodeBuilder)=>Node<"vec3">;getTextureLevel?:(node:Node)=>Node<"float">};

// Three's environment node creates a separate direction for each radiance
// lobe. Keep that direction and mip level, correcting only the glossy
// sampling direction against the actual baked room's proxy volume.
export class BoxReflectionNode extends PMREMNode{
 readonly proxyMin=uniform(new Vector3(-1,-1,-1)).setGroup(renderGroup);
 readonly proxyMax=uniform(new Vector3(1,1,1)).setGroup(renderGroup);
 readonly capture=uniform(new Vector3()).setGroup(renderGroup);
 readonly influence=uniform(0).setGroup(renderGroup);
 constructor(texture:Texture){super(texture);}
 setProbe(texture:Texture,proxy?:ReflectionProxy){
  if(this.value!==texture)this.value=texture;
  this.influence.value=proxy?.strength??0;
  if(proxy){
   this.proxyMin.value.fromArray(proxy.min);
   this.proxyMax.value.fromArray(proxy.max);
   this.capture.value.fromArray(proxy.capture);
  }
 }
 setup(builder:NodeBuilder){
  const context=builder.context as Context,dir=context.getUV?.(this,builder),level=context.getTextureLevel?.(this);
  if(!dir||!level)return super.setup(builder);
  const original=this.uvNode;
  this.uvNode=Fn(()=>{
   const n=dir.normalize().toConst(),result=n.toVar();
   // The active probe is uniform across the frame. Open grounds and
   // broad fallback captures skip the box math altogether.
   If(this.influence.greaterThan(.001),()=>{
    const positive=n.greaterThanEqual(0);
    const safe=positive.select(n.max(B.epsilon),n.min(-B.epsilon));
    const exit=positive.select(this.proxyMax,this.proxyMin).sub(positionWorld).div(safe).toConst();
    const distance=exit.x.min(exit.y.min(exit.z)).max(0);
    const corrected=positionWorld.add(n.mul(distance)).sub(this.capture);
    const edge=positionWorld.sub(this.proxyMin).min(this.proxyMax.sub(positionWorld));
    const inside=smoothstep(B.edgeOut,B.edgeIn,edge.x.min(edge.y.min(edge.z)));
    const weight=inside.mul(smoothstep(B.glossy,B.matte,level).oneMinus()).mul(this.influence);
    result.assign(mix(n,corrected.add(n.mul(B.epsilon)).normalize(),weight).normalize());
   });
   return result;
  })();
  try{return super.setup(builder);}finally{this.uvNode=original;}
 }
}
