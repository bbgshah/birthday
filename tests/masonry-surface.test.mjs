import test from "node:test";
import assert from "node:assert/strict";
import { BoxGeometry,Matrix4 } from "three";
import { generateMasonryMaps,masonryMapSize } from "../src/rooms/mansion/masonry-surface.ts";
import { masonryUV,scaleMasonryUV } from "../src/rooms/masonry-uv.ts";

test("limewash and limestone pores correlate color and relief without darkening the authored wall substantially",()=>{
  for(const kind of ["plaster","limestone"]){
    const result=generateMasonryMaps(128,kind),again=generateMasonryMaps(128,kind);
    assert.deepEqual(result,again);
    const {pixels,linear}=result,n=128*128;
    let l=0,h=0,r=0,lh=0,hr=0,min=255,max=0;
    for(let i=0;i<pixels.length;i+=4){
      assert.equal(pixels[i+3],255);assert.equal(linear[i+3],255);
      l+=pixels[i+1];h+=linear[i];r+=linear[i+1];lh+=pixels[i+1]*linear[i];hr+=linear[i]*linear[i+1];
      min=Math.min(min,linear[i]);max=Math.max(max,linear[i]);
    }
    assert.ok(l/n>242&&l/n<253);
    assert.ok(lh/n-l*h/n**2>0,"darker pores have lower height");
    assert.ok(hr/n-h*r/n**2<0,"depressed pores scatter more light");
    assert.ok(max-min>25);
  }
  assert.equal(masonryMapSize(true),128);assert.equal(masonryMapSize(false),256);
});

test("periodic masonry does not introduce unusually large texture border differences",()=>{
  const size=128;
  for(const kind of ["plaster","limestone"]){
    const {pixels,linear}=generateMasonryMaps(size,kind);
    for(const data of [pixels,linear]){
      let edge=0,inside=0;
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const i=(y*size+x)*4;
        if(x===size-1)edge+=Math.abs(data[i]-data[(y*size)*4]);
        else inside+=Math.abs(data[i]-data[i+4]);
      }
      assert.ok(edge/size<inside/(size*(size-1))*2+.8);
    }
  }
});

test("adjacent wall sections use continuous metric UVs on both rotated axes",()=>{
  const tile=.42;
  assert.deepEqual(masonryUV(2,3,4,0,0,1,tile),[2/tile,3/tile]);
  const left=new BoxGeometry(2,3,.24),right=new BoxGeometry(4,3,.24);
  const a=new Matrix4().makeTranslation(1,1.5,0),b=new Matrix4().makeTranslation(4,1.5,0);
  left.applyMatrix4(a);right.applyMatrix4(b);scaleMasonryUV(left,a,tile);scaleMasonryUV(right,b,tile);
  function seam(g){const p=g.getAttribute("position"),uv=g.getAttribute("uv"),out=[];
    for(let i=0;i<p.count;i++)if(Math.abs(p.getX(i)-2)<1e-6&&p.getZ(i)>.1&&Math.abs(uv.getX(i)-2/tile)<1e-5&&Math.abs(uv.getY(i)-p.getY(i)/tile)<1e-5)out.push(uv.getY(i));
    return out.sort((a,b)=>a-b);
  }
  assert.equal(seam(left).length,2);assert.deepEqual(seam(left),seam(right));
  const turned=new BoxGeometry(2,3,.24),m=new Matrix4().makeRotationY(Math.PI/2);
  turned.applyMatrix4(m);scaleMasonryUV(turned,m,tile);
  const p=turned.getAttribute("position"),uv=turned.getAttribute("uv");
  let checked=0;
  for(let i=0;i<p.count;i++)if(p.getX(i)>.1&&Math.abs(uv.getX(i)-p.getZ(i)/tile)<1e-5&&Math.abs(uv.getY(i)-p.getY(i)/tile)<1e-5)checked++;
  assert.ok(checked>=4);
});
