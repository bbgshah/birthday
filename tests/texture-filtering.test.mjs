import test from "node:test";
import assert from "node:assert/strict";
import { Texture } from "three";
import { setTextureAnisotropy } from "../src/rooms/texture-filtering.ts";

test("pending TextureLoader image is configured without premature upload",()=>{
 const texture=new Texture();
 assert.equal(texture.image,null);
 setTextureAnisotropy(texture,4);
 assert.equal(texture.anisotropy,4);
 assert.equal(texture.version,0);
 texture.image={width:8,height:8,complete:false};
 setTextureAnisotropy(texture,8);
 assert.equal(texture.version,0);
 texture.image.complete=true;
 texture.needsUpdate=true; // TextureLoader's successful completion
 setTextureAnisotropy(texture,4);
 assert.equal(texture.version,2);
 setTextureAnisotropy(texture,4);
 assert.equal(texture.version,2);
});
