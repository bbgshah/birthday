// Optional trailer after the last mansion probe. Increment for vertex order changes.
export const GALLERY_FORMAT = 0x314c4147; // GAL1
export const TRACK_SAMPLES = 65;
export type Box = [number, number, number, number, number, number];
let tiers: [Uint8Array, Uint8Array] | undefined;

export function readGalleryBake(buffer: ArrayBuffer, offset: number) {
  tiers=undefined;
  if (buffer.byteLength-offset<12) return;
  const header=new DataView(buffer,offset,12);
  const full=header.getUint32(4,true), compact=header.getUint32(8,true);
  if (header.getUint32(0,true)!==GALLERY_FORMAT || offset+12+full+compact!==buffer.byteLength) return;
  tiers=[new Uint8Array(buffer,offset+12,full),new Uint8Array(buffer,offset+12+full,compact)];
}

export function galleryBake(small:boolean, vertices:number, movers:number) {
  const data=tiers?.[Number(small)];
  if(data?.length!==vertices+movers*TRACK_SAMPLES)return;
  return {
    vertices:data.subarray(0,vertices),
    rail(index:number,position:number){
      const sample=Math.min(1,Math.max(0,position))*(TRACK_SAMPLES-1);
      const lo=Math.min(TRACK_SAMPLES-2,Math.floor(sample)), k=vertices+index*TRACK_SAMPLES+lo;
      return (data[k]+(data[k+1]-data[k])*(sample-lo))/170;
    }
  };
}
