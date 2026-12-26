import {BoxGeometry,CanvasTexture,CylinderGeometry,LinearFilter,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace,type BufferGeometry,type Group} from "three";
import {merge} from "./gallery-kit";
import {atlasUV} from "./instrument-model.ts";
import {shade} from "./breaker-hardware";

export function faceAtlas(canvas:HTMLCanvasElement,live=false){
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  // A static atlas is still shared. Avoid full mip allocation for small
  // screen labels; the one-pixel cell gutter handles bilinear sampling.
  map.generateMipmaps=false;map.minFilter=LinearFilter;
  return new MeshBasicMaterial({map,toneMapped:!live});
}
export function facePlane(index:number,w:number,h:number,columns:number,rows:number,cellWidth:number,cellHeight:number){
  const g=new PlaneGeometry(w,h),uv=g.getAttribute("uv");
  for(let k=0;k<uv.count;k++){
    const [u,v]=atlasUV(index,uv.getX(k),uv.getY(k),columns,rows,cellWidth,cellHeight);uv.setXY(k,u,v);
  }
  return g;
}
// Four-piece recessed instrument rim with captive fastening details. Every
// display uses one shared geometry batch; no per-meter draw calls.
export class InstrumentHardware {
  private dark:BufferGeometry[]=[];
  private metal:BufferGeometry[]=[];
  private place(g:BufferGeometry,x:number,y:number,z:number,ry:number,color:number){return shade(g,color,.10).rotateY(ry).translate(x,y,z);}
  frame(w:number,h:number,x:number,y:number,z:number,ry:number){
    const t=.018,d=.026;
    for(const sign of [-1,1]){
      this.dark.push(this.place(new BoxGeometry(w+2*t,t,d).translate(0,sign*(h+t)/2,0),x,y,z,ry,0x39434b));
      this.dark.push(this.place(new BoxGeometry(t,h,d).translate(sign*(w+t)/2,0,0),x,y,z,ry,0x39434b));
      for(const other of [-1,1])this.metal.push(this.place(new CylinderGeometry(.006,.008,.006,8).rotateX(Math.PI/2).translate(sign*(w/2+.009),other*(h/2+.009),.015),x,y,z,ry,0xa4b2bc));
    }
  }
  collar(radius:number,x:number,y:number,z:number,ry:number){
    this.metal.push(this.place(new CylinderGeometry(radius,radius,.012,12).rotateX(Math.PI/2),x,y,z,ry,0x9ca6b0));
    this.dark.push(this.place(new CylinderGeometry(radius*.80,radius*.80,.016,12).rotateX(Math.PI/2).translate(0,0,.006),x,y,z,ry,0x28333c));
  }
  flush(root:Group){
    const parts=[...this.dark,...this.metal];
    if(parts.length){
      const mesh=new Mesh(merge(parts),new MeshBasicMaterial({vertexColors:true}));
      mesh.name="Gallery instrument bezels and fasteners";
      root.add(mesh);
      for(const g of parts)g.dispose();
    }
  }
}
