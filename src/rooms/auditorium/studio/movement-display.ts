import { CHANNELS } from "./channels";
import { dots, meters, rails } from "./objects";
import { demonstration,dim,motionFrame,soft,rendererDiagnostics } from "./motion";

export function movementDisplay(selection?:()=>number){
  const panel=document.createElement("section"),cv=document.createElement("canvas");
  cv.width=840;cv.height=630;cv.style.cssText="width:100%;display:block";
  cv.setAttribute("aria-label","Speaker positions in plan and elevation, audio objects and 42 channel peaks");
  panel.append(cv);
  const ctx=cv.getContext("2d")!,history=new Float32Array(48*3*12);
  let cursor=0,next=0;
  const status=document.createElement("output");
  for(const mode of ["Flyover","Orbit","Rain"]){
    const button=document.createElement("button");button.textContent=mode;
    button.onclick=()=>{status.textContent=demonstration(mode)?" Route Media to Transmit to listen":" Object audio unavailable";};
    panel.append(button);
  }
  panel.append(status);
  function draw(){
    const now=performance.now();
    if(now<next)return;
    next=now+(dim()?200:66);
    const f=motionFrame(),diagnostics=rendererDiagnostics(),selected=selection?.()??-1;
    ctx.fillStyle="#09161e";ctx.fillRect(0,0,840,630);
    ctx.font="16px monospace";
    for(let view=0;view<2;view++){
      const base=view*225;
      ctx.fillStyle="#d5e4e9";
      ctx.fillText(view?"SIDE  /  elevation":"PLAN  /  screen left      ● fixed    ■ rail    ◆ object",16,base+20);
      const X=(x:number)=>32+(x+34)*25;
      const Y=(y:number,z:number)=>base+40+(view?(13-y)*13:(z+5)*9);
      ctx.strokeStyle="#46616c";ctx.strokeRect(X(-33.3),Y(12,-4),725,view?156:171);
      rails.forEach(({travel,home,axis},i)=>{
        const x=X(f[3*i]),y=Y(f[3*i+1],f[3*i+2]);
        ctx.fillStyle=i===selected?"#fff28a":travel?"#71eaca":"#e7b780";
        if(i===selected){
          ctx.strokeStyle="#fff28a";ctx.strokeRect(x-7,y-7,14,14);
        }
        if(travel){
          const dx=axis==="x"?travel*25:0,dy=!view&&!dx?travel*9:0;
          ctx.fillRect(X(home.x)-dx,Y(home.y,home.z)-dy,2*dx+1,2*dy+1);
          ctx.fillRect(x-4,y-4,8,8);
        }else {ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.fill();}
      });
      for(let i=0;i<48;i++){
        const k=dots+4*i,h=3*(i*12+cursor);
        history[h]=f[k+3]>.0001?f[k]:0;history[h+1]=f[k+1];history[h+2]=f[k+2];
        ctx.fillStyle="#ff8976";
        for(let j=0;j<(soft()?1:12);j++){
          const a=3*(i*12+(cursor+12-j)%12);
          if(!history[a])continue;
          const x=X(history[a]),y=Y(history[a+1],history[a+2]);
          ctx.globalAlpha=1-j/12;
          if(j)ctx.fillRect(x,y,3,3);
          else {ctx.save();ctx.translate(x,y);ctx.rotate(.785);ctx.fillRect(-4,-4,8,8);ctx.restore();}
        }
        ctx.globalAlpha=1;
      }
    }
    cursor=(cursor+1)%12;
    ctx.fillStyle="#adc2ce";
    ctx.fillText(diagnostics.mode==="worklet"?"OUTPUT PEAKS / object renderer before rack trims":"OBJECT TELEMETRY / "+diagnostics.mode.toUpperCase(),16,467);
    if(selected>=0&&CHANNELS[selected])ctx.fillText("Inspect "+CHANNELS[selected],625,467);
    CHANNELS.forEach((id,i)=>{
      const x=10+i%14*59,y=513+Math.floor(i/14)*52;
      ctx.fillStyle="#233944";ctx.fillRect(x,y-24,49,7);
      if(diagnostics.mode==="worklet"){ctx.fillStyle="#73dccc";ctx.fillRect(x,y-24,49*Math.min(1,Math.sqrt(f[meters+i])),7);}
      ctx.fillStyle=i===selected?"#fff28a":"#adc2ce";ctx.fillText(id,x,y);
    });
  }
  return {panel,draw};
}
