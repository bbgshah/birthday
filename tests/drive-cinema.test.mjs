import assert from "node:assert/strict";
import { test } from "node:test";
import { MOVIE_FOLDER_ID, listMovies, mediaURL } from "../src/rooms/auditorium/drive/source.ts";

test("Drive library lists the fixed folder, follows pages and filters playable media", async () => {
  const result = await listMovies("browser-test", "next", async (url, options) => {
    assert.equal(url.origin,"https://www.googleapis.com");
    assert.equal(url.searchParams.get("q"),`'${MOVIE_FOLDER_ID}' in parents and trashed = false and (mimeType contains 'video/' or mimeType contains 'audio/')`);
    assert.equal(url.searchParams.get("key"),"browser-test");
    assert.equal(url.searchParams.get("pageToken"),"next");
    assert.equal(options.referrerPolicy,"strict-origin-when-cross-origin");
    return Response.json({nextPageToken:"again",files:[
      {id:"p_1",name:"Movie",mimeType:"video/mp4",capabilities:{canDownload:true}},
      {id:"p_2",name:"Blocked",mimeType:"video/mp4",capabilities:{canDownload:false}},
      {id:"p_3",name:"Picture",mimeType:"image/jpeg"},
      {id:"p_4",name:"Song",mimeType:"audio/mpeg"},
    ]});
  });
  assert.deepEqual(result,{movies:[{id:"p_1",title:"Movie"},{id:"p_4",title:"Song",kind:"audio"}],next:"again"});
});

test("Party media resolves only to a Drive download URL with a browser key", () => {
  assert.equal(mediaURL({id:"p_1",title:"Movie"},"browser-test"),
    "https://www.googleapis.com/drive/v3/files/p_1?alt=media&key=browser-test");
  assert.equal(mediaURL({id:"https://example.org/file",title:"Movie"},"browser-test"),"");
  assert.equal(mediaURL({id:"p_1",title:"Movie"},""),"");
});

test("Drive permission failures suggest the public folder and key settings", async () => {
  await assert.rejects(() => listMovies("browser-test",undefined,async () => new Response(null,{status:403})),
    /Anyone with the link/);
});

import {cacheTitle} from "../src/rooms/auditorium/drive/cache.ts";
test("cache complete media, fall back above the limit and cancel obsolete loads",async()=>{
  const signal=new AbortController().signal;
  const url="data:audio/wav;base64,AQIDBA==";
  const title=await cacheTitle(url,signal,()=>{},4);
  assert.equal(title.size,4);
  assert.equal(title.type,"audio/wav");
  assert.equal(await cacheTitle(url,signal,()=>{},3),undefined);
  await assert.rejects(cacheTitle(url,AbortSignal.abort(),()=>{}),{name:"AbortError"});
});
