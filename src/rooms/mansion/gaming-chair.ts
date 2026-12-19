import * as THREE from "three";
import {Batch,cylG,rboxG} from "../auditorium/prop";

let template:THREE.Group | undefined;
export function gamingChair() {
  if (template) return template.clone();
  const frame=new Batch();
  const leather=new THREE.MeshStandardMaterial({color:0x08090b,roughness:.42});
  const insert=new THREE.MeshStandardMaterial({color:0x111318,roughness:.83});
  const shell=new THREE.MeshStandardMaterial({color:0x050607,roughness:.27,metalness:.48});
  const trim=new THREE.MeshStandardMaterial({color:0x303338,metalness:.7,roughness:.35});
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
  back.add(rboxG(.425,.81,.079,.038),shell,[0,.414,.038]);
  back.add(rboxG(.335,.52,.075,.036),insert,[0,.30,-.004]);
  back.add(rboxG(.345,.125,.105,.047),leather,[0,.129,-.055]);
  back.add(rboxG(.35,.20,.104,.05),leather,[0,.74,.002]);
  back.add(rboxG(.272,.106,.065,.031),insert,[0,.708,-.055]);
  for(const side of [-1,1]) {
    frame.add(rboxG(.091,.10,.44,.042),leather,[side*.216,.509,.014],[0,0,side*.25]);
    frame.add(rboxG(.038,.25,.065),shell,[side*.274,.56,0]);
    frame.add(rboxG(.078,.044,.254),leather,[side*.27,.69,-.012]);
    back.add(rboxG(.106,.46,.144,.05),leather,[side*.203,.264,-.022],[0,-side*.43,-side*.075]);
    back.add(rboxG(.13,.285,.12,.05),leather,[side*.197,.543,-.008],[0,-side*.36,side*.43]);
    back.add(rboxG(.096,.058,.03,.014),trim,[side*.095,.6,-.02],[0,0,side*.18]);
    back.add(rboxG(.081,.043,.03,.011),shell,[side*.095,.6,-.025],[0,0,side*.18]);
    back.rod([side*.155,.21,-.047],[side*.155,.51,-.047],.0025,trim);
  }
  template=new THREE.Group();
  template.name="Black racing chair";
  frame.flush(template,template.name);
  template.position.z=.8;
  return template.clone();
}
