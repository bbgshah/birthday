import * as T from "three";
import { at, Shell } from "./gallery-kit";
import { CHANNELS } from "./studio/channels";
import { AUDITORIUM as hall, DECK_Y } from "./layout";
import { north, south, roof, stair, rightStair, rearWall, access } from "./service-route";

const walnut=0x994d72, lip=0xf9c2aa, bronze=0xc27872, reveal=0x492638;

// Wall bays are aligned to the two walkable levels. Cloth sits behind the
// raised stiles, with a shadow gap between the timber and the brass bead.
export function wallBays(shell:Shell, wood:T.Material, metal:T.Material, cloth:T.Material,
                         west:number,east:number,front:number,back:number,compact:boolean) {
  for(const side of [-1,1]){
    const z=side===1?front:back;
    const count=Math.round((east-west)/1.8),span=(east-west)/count;
    for(let i=0;i<count;i++){
      const x=west+(i+.5)*span;
      for(const y of [DECK_Y,roof]){
        const cy=y+1.63;
        shell.box(wood,reveal,x,cy,z+side*.037,span-.09,2.96,.024);
        shell.box(cloth,0xc780a4,x,cy,z+side*.053,span-.18,2.81,.016);
        for(const sign of [-1,1]){
          const post=x+sign*(span/2-.06);
          shell.box(wood,walnut,post,cy,z+side*.059,.065,2.99,.066);
          shell.box(metal,lip,post,cy,z+side*.094,.008,2.91,.005);
          shell.box(wood,walnut,x,cy+sign*1.44,z+side*.055,span-.17,.062,.06);
        }
        if(!compact)for(const dx of [-.38,0,.38]){
          shell.box(wood,bronze,x+dx,cy,z+side*.067,.017,2.8,.014);
        }
      }
    }
    for(const y of [DECK_Y,roof]){
      shell.box(wood,walnut,(west+east)/2,y+.068,z+side*.048,east-west-.15,.136,.078);
      shell.box(metal,lip,(west+east)/2,y+.14,z+side*.087,east-west-.15,.012,.016);
    }
  }
  // Recessed plenum bays, with a return-air grille over each alternate bay.
  for(let x=-32;x<2;x+=2.5){
    shell.box(wood,walnut,x,15.45,4,.096,.14,27.5);
    shell.box(metal,bronze,x,15.374,4,.014,.012,27.5);
    for(let z=north;z<south;z+=8){
      shell.box(wood,reveal,x+.68,15.50,z+.8,1.12,.032,.46);
      for(let k=-3;k<=3;k++)shell.box(metal,bronze,x+.68,15.476,z+.8+k*.054,1.09,.014,.024);
    }
  }
}

// One texture and one batch for all etched channel and wayfinding plates.
export function plates(shell:Shell,compact:boolean) {
  const canvas=document.createElement("canvas");
  const w=compact?384:512,h=w/4,rows=13;
  canvas.width=w*4;canvas.height=h*rows;
  const ctx=canvas.getContext("2d")!;
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const mat=shell.material(texture);
  let index=0;
  function plate(title:string,subtitle:string,x:number,y:number,z:number,yaw:number,width:number,flat=false){
    const col=index%4,row=Math.floor(index++/4);
    ctx.save();ctx.translate(col*w,row*h);ctx.scale(w/512,w/512);
    ctx.fillStyle="#201c1c";ctx.fillRect(0,0,512,128);
    ctx.strokeStyle="#d8a574";ctx.lineWidth=3;ctx.strokeRect(7,7,498,114);
    ctx.fillStyle="#fae2be";ctx.font="600 44px sans-serif";ctx.fillText(title,29,61,454);
    ctx.fillStyle="#d5a67a";ctx.font="bold 24px monospace";ctx.fillText(subtitle,30,101,450);
    for(const px of [17,495])for(const py of [17,111]){
      ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);ctx.fill();
    }
    ctx.restore();
    const g=new T.PlaneGeometry(width,width/4),uv=g.getAttribute("uv");
    for(let i=0;i<uv.count;i++)uv.setXY(i,(col+uv.getX(i))/4,(rows-1-row+uv.getY(i))/rows);
    shell.add(g,mat,0xffffff,at(x,y,z,flat?-Math.PI/2:0,yaw,0));
    g.dispose();
  }
  plate("SPEAKER GALLERY","B   /   RETURN TO HALL",access,2.62,hall.z1-.225,Math.PI,1.54);
  plate("01    SURROUNDS","02   /   OVERHEAD   →",-15,DECK_Y+1.74,stair-1.15+.19,0,1.48);
  plate("02    OVERHEAD","←   01   /   SURROUNDS",-32,roof+1.7,stair-1.15+.19,0,1.5);
  plate("01    SURROUNDS","←   02   /   OVERHEAD",-15,DECK_Y+1.74,rightStair+.96,Math.PI,1.48);
  plate("02    OVERHEAD","01   /   SURROUNDS   →",-32,roof+1.7,rightStair+.96,Math.PI,1.5);
  const firstDrive=index;
  return Object.assign((i:number,rear:boolean,upper:boolean,side:number,x:number,y:number,z:number)=>{
    const title=CHANNELS[i]+"   /   "+(upper?"OVERHEAD":rear?"REAR":"SIDE");
    const sub="MC-33   •   DRIVE "+String(index-firstDrive+1).padStart(2,"0");
    if(upper)plate(title,sub,x,roof+.009,z+.53,0,.53,true);
    else if(rear)plate(title,sub,rearWall+.014,y-.47,z,Math.PI/2,.54);
    else plate(title,sub,x,y-.47,(side>0?hall.z2:hall.z1)+side*.214,side>0?0:Math.PI,.54);
  },{plate});
}
