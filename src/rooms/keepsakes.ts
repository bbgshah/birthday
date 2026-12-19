import * as T from "three";
import { paint } from "./auditorium/tex";
import { SUITES, UPPER } from "./mansion/layout";

// Vite discovers each portrait independently. A missing photo keeps its illustrated card.
const photos=import.meta.glob<string>("./portraits/*.jpg",{query:"?url",import:"default"});
export function keepsakes(estate:T.Group, cinema:T.Group){
  const rim=new T.MeshStandardMaterial({color:0xffbd9b,roughness:.34,metalness:.48});
  const enamel=new T.MeshStandardMaterial({color:0xffefed,roughness:.32});
  const petal=new T.SphereGeometry(1,10,7);
  const gold=new T.MeshStandardMaterial({color:0xffba64,roughness:.32});
  const blossom=new T.MeshStandardMaterial({color:0xff78a9,roughness:.53});
  function frame(root:T.Group,x:number,y:number,z:number,yaw:number,id:string,index:number){
    const group=new T.Group();
    group.position.set(x,y,z);
    group.rotation.y=yaw;
    group.name="Zaina • "+id;
    root.add(group);
    group.add(new T.Mesh(new T.BoxGeometry(1.16,1.44,.065),rim));
    const mat=new T.Mesh(new T.BoxGeometry(1.10,1.38,.035),enamel);
    mat.position.z=.041;
    group.add(mat);
    const map=paint(640,800,c=>{
      const colors=["#df7095","#be86cc","#ed997c","#bb6188","#9b658d"];
      const ink=colors[index];
      c.fillStyle="#fff0ec";c.fillRect(0,0,640,800);
      c.fillStyle=ink;
      c.beginPath();c.roundRect(38,38,564,724,[282,282,22,22]);c.fill();
      c.strokeStyle="#ffe5cc";c.lineWidth=4;c.stroke();
      c.fillStyle="#fff6ed";c.textAlign="center";
      c.font="italic 118px Georgia,serif";c.fillText("Zaina",320,436);
      c.font="26px Georgia,serif";c.fillText(["Peony","Orchid","Apricot","Rose","Zaina Ahmed"][index],320,512);
      for(let i=0;i<15;i++){
        const angle=i*Math.PI/14;
        c.save();c.translate(320-230*Math.cos(angle),318-224*Math.sin(angle));
        c.rotate(angle);c.fillRect(-4,-14,8,28);c.fillRect(-14,-4,28,8);c.restore();
      }
      // Satin bow with a centre knot.
      c.fillStyle="#ffe1e4";
      for(const sign of [-1,1]){
        c.save();c.translate(320,646);c.scale(sign,1);
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(114,-97,114,97,0,0);c.fill();
        c.restore();
      }
      c.fillStyle="#ffc593";c.beginPath();c.arc(320,646,18,0,Math.PI*2);c.fill();
    });
    const card=new T.Mesh(new T.PlaneGeometry(.96,1.2),new T.MeshStandardMaterial({map,roughness:.65}));
    card.position.z=.061;
    group.add(card);
    const load=photos["./portraits/"+id+".jpg"];
    if(load)void load().then(async url=>{
      const img=new Image();img.src=url;await img.decode();
      const scale=Math.max(640/img.width,800/img.height),w=img.width*scale,h=img.height*scale;
      map.image.getContext("2d")!.drawImage(img,(640-w)/2,(800-h)/2,w,h);
      map.needsUpdate=true;
    }).catch(()=>console.warn("Keeping illustrated frame",id));
    const petals=new T.InstancedMesh(petal,blossom,15);
    const centers=new T.InstancedMesh(petal,gold,3);
    const node=new T.Object3D();
    for(let i=0;i<3;i++){
      const u=.52-.14*i,v=.55+.09*i;
      node.position.set(u,v,.103);node.scale.setScalar(.046);node.updateMatrix();
      centers.setMatrixAt(i,node.matrix);
      for(let j=0;j<5;j++){
        const a=j*2*Math.PI/5+i;
        node.rotation.z=a;node.scale.set(.062,.033,.024);
        node.position.set(u+.056*Math.cos(a),v+.056*Math.sin(a),.086);
        node.updateMatrix();petals.setMatrixAt(i*5+j,node.matrix);
      }
    }
    group.add(petals,centers);
  }
  SUITES.forEach((s,i)=>{
    const west=s.x1<18;
    frame(estate,west?s.x2-.14:s.x1+.14,UPPER+1.91,(s.deskZ+s.tvZ)/2,
      west?-Math.PI/2:Math.PI/2,s.id,i);
  });
  frame(cinema,-4.35,1.64,1.1,-Math.PI/2,"piano",4);
}
