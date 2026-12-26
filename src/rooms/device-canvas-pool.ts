// Temporary 2D scaling surfaces have no lasting scene/texture ownership.
// Lease them only for synchronous work; the idle cache is bounded by
// actual pixel bytes rather than one persistent scratch canvas per screen.
type CanvasLike={width:number;height:number};
type Slot<C>={canvas:C;busy:boolean;used:number};
export function createCanvasPool<C extends CanvasLike>(create:()=>C,maxBytes:number,maxEntries=2) {
  const slots:Slot<C>[]=[];
  let stamp=0;
  const bytes=(slot:Slot<C>)=>slot.canvas.width*slot.canvas.height*4;
  const total=()=>slots.reduce((sum,slot)=>sum+bytes(slot),0);
  function release(slot:Slot<C>){
    slots.splice(slots.indexOf(slot),1);
    slot.canvas.width=slot.canvas.height=1;
  }
  return {
    withCanvas<T>(width:number,height:number,task:(canvas:C)=>T):T|undefined{
      const need=width*height*4;
      if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||need>maxBytes)return;
      let slot=slots.find(s=>!s.busy&&s.canvas.width===width&&s.canvas.height===height);
      if(!slot){
        slot=slots.filter(s=>!s.busy).sort((a,b)=>a.used-b.used)[0];
        const oldBytes=slot?bytes(slot):0;
        while(total()-oldBytes+need>maxBytes||(!slot&&slots.length>=maxEntries)){
          const victim=slots.filter(s=>!s.busy&&s!==slot).sort((a,b)=>a.used-b.used)[0];
          if(!victim)return;
          release(victim);
        }
        if(!slot){
          const canvas=create();
          slot={canvas,busy:false,used:0};
          slots.push(slot);
        }
        // Changing a dimension clears the old backing surface.
        slot.canvas.width=1;
        slot.canvas.height=height;
        slot.canvas.width=width;
      }
      slot.busy=true;slot.used=++stamp;
      try{return task(slot.canvas);}
      finally{slot.busy=false;}
    },
    get stats(){return {entries:slots.length,bytes:total(),busy:slots.filter(s=>s.busy).length};},
    trim(){for(const slot of [...slots])if(!slot.busy)release(slot);},
  };
}
