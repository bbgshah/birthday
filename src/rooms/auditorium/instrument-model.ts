// Faceplate atlases share the same cells for duplicate displays, with a
// one-pixel interior gutter so adjacent displays cannot bleed at their edges.
export function atlasUV(index:number,u:number,v:number,columns:number,rows:number,cellWidth:number,cellHeight:number){
  const x=index%columns,y=Math.floor(index/columns),du=1/cellWidth,dv=1/cellHeight;
  return [(x+du+u*(1-2*du))/columns,1-(y+1-dv-v*(1-2*dv))/rows] as const;
}
export const meterModes=["V / A","3 PHASE","kW / Hz"] as const;
export function meterReadout(mode:number,on:boolean,test:boolean,volts:number,current:number,time:number,noise:number){
  if(test)return {title:"LAMP TEST",values:["888.8 V","88.8 A"]};
  if(mode===1)return {title:"3 PHASE  /  V",values:[0,1,2].map(k=>on?(volts+Math.cos(k*2+time)).toFixed(1):"0.0")};
  if(mode===2)return {title:"POWER  /  FREQ",values:[(volts*current/1000).toFixed(2)+" kW",(on?(50+noise*.04).toFixed(2):"0")+" Hz"]};
  return {title:"LINE  /  LOAD",values:[volts.toFixed(1)+" V",current.toFixed(1)+" A"]};
}
export const pilotTint=(powered:boolean,test:boolean,phase:number)=>powered||test?[0xff3922,0xffb929,0x358fff][phase]:0x252b32;
export function breakerCap(status:string){
  return status==="On"?0x83c7a7:status==="No supply"?0xcc946c:0x615e5c;
}

// Shared plant head (bar) was already displayed on the digital panel.
// Reflect exactly the same simulation in each analogue 0–6 bar gauge.
export const pumpHead=(active:number)=>active>0?1.8+Math.min(4,active)*.45:0;
export function pressureNeedleAngle(head:number){
  const value=Number.isFinite(head)?Math.max(0,Math.min(6,head)):0;
  return (135-value/6*270)*Math.PI/180;
}
