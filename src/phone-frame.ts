// The shared handset is a small, read-only JPEG, never an arbitrary image.
export const SNAPSHOT_WIDTH=144,SNAPSHOT_HEIGHT=310,MAX_PHONE_FRAME_LENGTH=24000;
const PREFIX="data:image/jpeg;base64,";

// Read the JPEG header before creating an Image: a small compressed packet
// can otherwise request a huge decoded bitmap on mobile devices. Accept the
// baseline/progressive SOF formats used by browser canvas JPEG exports.
export function validPhoneFrame(value:unknown):value is string {
  if(typeof value!=="string"||value.length>MAX_PHONE_FRAME_LENGTH||!value.startsWith(PREFIX))return false;
  let data:string;
  try{data=atob(value.slice(PREFIX.length));}catch{return false;}
  const byte=(i:number)=>data.charCodeAt(i);
  if(data.length<14||byte(0)!==0xff||byte(1)!==0xd8||byte(data.length-2)!==0xff||byte(data.length-1)!==0xd9)return false;
  let at=2,dimensions=false;
  while(at+1<data.length){
    if(byte(at++)!==0xff)return false;
    while(at<data.length&&byte(at)===0xff)at++;
    const marker=byte(at++);
    // The scan's entropy-coded data need not be parsed to validate the
    // dimensions. A valid frame header must precede the first scan.
    if(marker===0xda){
      if(!dimensions||at+2>data.length)return false;
      const length=(byte(at)<<8)|byte(at+1);
      return length>=6&&at+length<data.length-1;
    }
    if(marker===0xd8||marker===0xd9||marker===0||marker>=0xd0&&marker<=0xd7||at+2>data.length)return false;
    const length=(byte(at)<<8)|byte(at+1);
    if(length<2||at+length>data.length)return false;
    const frame=marker>=0xc0&&marker<=0xcf&&marker!==0xc4&&marker!==0xc8&&marker!==0xcc;
    if(frame){
      if(dimensions||(marker!==0xc0&&marker!==0xc2)||length<11||byte(at+2)!==8)return false;
      const height=(byte(at+3)<<8)|byte(at+4),width=(byte(at+5)<<8)|byte(at+6),components=byte(at+7);
      if(width!==SNAPSHOT_WIDTH||height!==SNAPSHOT_HEIGHT||![1,3,4].includes(components)||length!==8+3*components)return false;
      dimensions=true;
    }
    at+=length;
  }
  return false;
}
