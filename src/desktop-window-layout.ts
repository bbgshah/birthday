export type WindowSnap="left"|"right"|"max";
export type Size={width:number;height:number};
export type WindowRect={left:number;top:number;width:number;height:number};

// Snap only in a spacious full-screen desktop. Small portrait viewports
// retain their original centered/draggable windows.
export function windowSnapAt(x:number,y:number,width:number,height:number):WindowSnap|null{
  if(![x,y,width,height].every(Number.isFinite)||width<580||height<320)return null;
  if(y<=22&&y>=-36)return "max";
  if(x<=28&&x>=-36)return "left";
  if(x>=width-28&&x<=width+36)return "right";
  return null;
}
export function windowSnapRect(snap:WindowSnap,size:Size):WindowRect{
  const width=Math.max(1,Math.floor(size.width)),height=Math.max(1,Math.floor(size.height));
  if(snap==="max")return {left:0,top:0,width,height};
  const leftWidth=Math.floor(width/2);
  return snap==="left"?{left:0,top:0,width:leftWidth,height}:{left:leftWidth,top:0,width:width-leftWidth,height};
}
