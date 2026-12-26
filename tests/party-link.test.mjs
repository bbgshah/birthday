import test from "node:test";
import assert from "node:assert/strict";
import {gameEntryLink} from "../src/party-link-model.ts";
test("only origin and canonical entry path survive",()=>{
 assert.equal(gameEntryLink("https://person:password@example.test/birthday/index.html?pin=0123&username=friend&session=secret#auth=private"),"https://example.test/birthday/index.html");
 assert.equal(gameEntryLink("https://example.test/birthday/?invite=private#secret"),"https://example.test/birthday/");
 assert.equal(gameEntryLink("http://localhost:5173/"),"http://localhost:5173/");
 assert.equal(gameEntryLink("https://example.test//another.test/game?token=secret"),"https://example.test//another.test/game");
 assert.equal(gameEntryLink("https://example.test/folder%20name/index.html"),"https://example.test/folder%20name/index.html");
});
test("invalid/non-web schemes cannot generate a shareable entry",()=>{
 for(const url of ["","birthday/","javascript:alert(1)","file:///tmp/game/index.html","data:text/html,x","ftp://example.test/","blob:https://example.test/abc"])assert.equal(gameEntryLink(url),null);
});
