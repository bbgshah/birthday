// Adapt the original 1.5 m distribution face to newly connected annexes.
// Visible rocker IDs, hitboxes, pilot lights and bus lugs share these
// coordinates. The atlas always allocates a separate cabinet nameplate.
export function breakerBankLayout(feeders:number,mobile:boolean){
 if(!Number.isInteger(feeders)||feeders<1||feeders>64)throw Error("Invalid distribution feeder count");
 const columns=feeders<=15?3:feeders<=20?4:feeders<=30?5:6;
 const rows=Math.ceil(feeders/columns),pitchX=1.5/columns,pitchY=Math.min(.30,1.2/Math.max(1,rows-1));
 const labelWidth=Math.min(.44,pitchX*.88),labelHeight=Math.min(.21,pitchY*.70);
 const scaleX=labelWidth/.44,scaleY=labelHeight/.21;
 const atlasColumns=4,atlasRows=Math.ceil((feeders+2)/atlasColumns),cellWidth=mobile?192:256,cellHeight=cellWidth/2;
 return {columns,rows,pitchX,pitchY,labelWidth,labelHeight,scaleX,scaleY,pilotOffset:.146*scaleX,
  atlasColumns,atlasRows,cellWidth,cellHeight,nameplate:feeders+1,
  offset(i:number){
   if(!Number.isInteger(i)||i<0||i>=feeders)throw Error("Invalid feeder index");
   return {x:((columns-1)/2-i%columns)*pitchX,y:.21-Math.floor(i/columns)*pitchY};
  },
  atlasCell(i:number){
   if(!Number.isInteger(i)||i<0||i>feeders+1)throw Error("Invalid atlas index");
   return {x:(i%atlasColumns)*cellWidth,y:Math.floor(i/atlasColumns)*cellHeight};
  }
 };
}
