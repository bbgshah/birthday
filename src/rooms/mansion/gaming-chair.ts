import { leatherTexture, fabricTexture } from "../auditorium/tex";
import * as THREE from "three";
import {Batch,cylG,rboxG} from "../auditorium/prop";

const templates:THREE.Group[]=[];
export function gamingChair(rose=false) {
  let template=templates[Number(rose)];
  if (template) return template.clone();
  const frame=new Batch();
  const leather=new THREE.MeshStandardMaterial({color:rose?0xe179a7:0x08090b,roughness:.42,bumpMap:leatherTexture(),bumpScale:.0018});
  const insert=new THREE.MeshStandardMaterial({color:rose?0xffd4dd:0x111318,roughness:.73,bumpMap:fabricTexture(),bumpScale:.0012});
  const shell=new THREE.MeshStandardMaterial({color:rose?0x843355:0x050607,roughness:.27,metalness:.48});
  const trim=new THREE.MeshStandardMaterial({color:rose?0xf2b092:0x303338,metalness:.7,roughness:.35});
  frame.add(cylG(.026,.034,.34),trim,[0,.25,0]);
  frame.add(cylG(.05,.06,.14),shell,[0,.16,0]);
  for (let i=0;i<5;i++) {
    const spoke=frame.frame(0,0,0,i*Math.PI*.4);
    spoke.add(rboxG(.047,.034,.30,.014),shell,[0,.092,.14],[.14,0,0]);
    for(const side of [-1,1]) spoke.add(cylG(.034,.034,.018),shell,[side*.014,.034,.274],[0,0,Math.PI/2]);
  }
  frame.add(rboxG(.51,.092,.49,.044),leather,[0,.456,0]);
  frame.add(rboxG(.365,.053,.455,.025),insert,[0,.49,-.016]);
  const back=frame.frame(0,.48,.193,0,.115);
  // Sweep the shoulder wings into the narrower neck and lumbar sections.
  const profile = new THREE.CatmullRomCurve3([
    [.185,0,-.025],[.231,.13,-.078],[.207,.36,-.043],[.267,.56,-.071],
    [.24,.62,-.059],[.17,.69,-.023],[.14,.804,.01],[.09,.838,.016]
  ].map(v=>new THREE.Vector3(...v)));
  const padding = new THREE.SphereGeometry(1,20,14);
  back.add(rboxG(.338,.672,.079,.038),shell,[0,.35,.038]);
  back.add(rboxG(.32,.56,.075,.036),insert,[0,.30,-.004]);
  back.add(padding,leather,[0,.137,-.059],[0,0,0],[.193,.095,.074]);
  back.add(rboxG(.292,.205,.104,.05),leather,[0,.74,.002]);
  back.add(padding,insert,[0,.707,-.068],[0,0,0],[.141,.082,.059]);
  for(const side of [-1,1]) {
    const path=profile.getPoints(32);
    const wing=new THREE.PlaneGeometry(1,1,16,32);
    const pos=wing.attributes.position;
    path.forEach(({x,y,z},i)=>{
      const taper=.23+.77*Math.sin(Math.PI*i/32)**.35;
      for(let j=0;j<=16;j++){
        const a=j*Math.PI/8;
        pos.setXYZ(i*17+j,side*x*.86+.057*taper*Math.cos(a),y,z+.086*taper*Math.sin(a));
      }
    });
    wing.computeVertexNormals();
    back.add(wing,leather,[0,0,0]);
    const seam=path.map(({x,y,z},i)=>new THREE.Vector3(side*x*.86,y,z-.086*(.23+.77*Math.sin(Math.PI*i/32)**.35)));
    back.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam),36,.002,5),trim,[0,0,0]);
    frame.add(padding,leather,[side*.217,.51,0],[.095,0,side*.25],[.061,.069,.246]);
    frame.add(rboxG(.038,.25,.065,.015),shell,[side*.274,.56,0]);
    frame.add(rboxG(.078,.044,.254,.021),leather,[side*.27,.69,-.012]);
    frame.add(cylG(.047,.047,.018),trim,[side*.254,.503,.169],[0,0,Math.PI/2]);
    back.add(rboxG(.067,.077,.03,.014),trim,[side*.113,.606,-.034],[0,0,side*.18]);
    back.add(rboxG(.054,.065,.03,.011),shell,[side*.113,.606,-.039],[0,0,side*.18]);
    back.add(rboxG(.024,.33,.009,.004),leather,[side*.106,.39,-.044]);
    for(let j=0;j<3;j++) back.rod([side*.004,.70+j*.006,-.128],[side*(.02+j*.006),.71+j*.009,-.125],.0018,trim);
  }
  template=new THREE.Group();
  templates[Number(rose)]=template;
  template.name=rose?"Rose racing chair":"Black racing chair";
  frame.flush(template,template.name);
  template.position.z=.8;
  return template.clone();
}
