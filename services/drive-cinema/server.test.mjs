import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { cinemaServer } from "./server.mjs";

test("OAuth, private folder boundary, CORS, movie selection and partial playback", async t => {
  const origin = "https://bbgshah.github.io";
  const cfg = {GOOGLE_CLIENT_ID:"test-client", GOOGLE_CLIENT_SECRET:"test-secret",
    GOOGLE_HOST_EMAIL:"host@example.test", GOOGLE_DRIVE_FOLDER_ID:"movies", DRIVE_CINEMA_PUBLIC_URL:"http://localhost", GAME_ORIGIN:origin};
  let mediaRequests = 0;
  const mock = async (endpoint, init) => {
    const url = new URL(endpoint);
    if (url.hostname === "oauth2.googleapis.com") {
      assert.equal(init.body.get("client_secret"),"test-secret");
      assert.equal(init.body.get("grant_type"),"authorization_code");
      assert.match(init.body.get("code_verifier"),/^[\w-]{43}$/);
      return Response.json({access_token:"google-access", refresh_token:"google-refresh",expires_in:3600});
    }
    if (url.hostname === "openidconnect.googleapis.com") return Response.json({email:"host@example.test",email_verified:true});
    assert.equal(init.headers.Authorization,"Bearer google-access");
    if (url.pathname.endsWith("/files")) {
      assert.match(url.searchParams.get("q"),/^'movies' in parents/);
      return Response.json({files:[{id:"sample",name:"Sample",mimeType:"video/mp4",capabilities:{canDownload:true}},
        {id:"blocked",name:"Blocked",mimeType:"video/mp4",capabilities:{canDownload:false}}]});
    }
    if (url.searchParams.get("alt") === "media") {
      mediaRequests++;
      assert.equal(url.pathname.split("/").at(-1),"sample");
      assert.equal(init.headers.Range,"bytes=0-3");
      return new Response("test",{status:206,headers:{"Content-Type":"video/mp4","Content-Length":"4","Content-Range":"bytes 0-3/8","Accept-Ranges":"bytes"}});
    }
    return Response.json({id:"sample",name:"Sample",mimeType:"video/mp4",
      parents:[url.pathname.endsWith("/sample") ? "movies" : "other"],capabilities:{canDownload:true}});
  };
  const server = cinemaServer(cfg,mock);
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const api = (path, init={}) => fetch(base+path,{...init,headers:{Origin:origin,...init.headers}});
  assert.equal((await api("/movies")).status,401);
  assert.equal((await api("/oauth/start",{method:"POST",headers:{Origin:"https://elsewhere.test"}})).status,403);
  const start = await (await api("/oauth/start",{method:"POST"})).json();
  const params = new URL(start.url).searchParams;
  assert.match(params.get("scope"),/drive.readonly/);
  assert.equal(params.get("code_challenge_method"),"S256");
  assert.equal((await fetch(base+"/oauth/callback?state=wrong&code=test")).status,200);
  const auth = {Authorization:"Bearer "+start.poll};
  assert.equal((await api("/oauth/poll",{headers:auth})).status,204);
  await fetch(base+"/oauth/callback?state="+encodeURIComponent(params.get("state"))+"&code=test");
  const {key} = await (await api("/oauth/poll",{headers:auth})).json();
  assert.match(key,/^[\w-]{43}$/);
  assert.equal((await api("/oauth/poll",{headers:auth})).status,401);
  const headers = {Authorization:"Bearer "+key};
  assert.deepEqual((await (await api("/movies",{headers})).json()).movies,[{id:"sample",name:"Sample"}]);
  assert.equal((await api("/movies/elsewhere/stream",{method:"POST",headers})).status,403);
  const selected = await (await api("/movies/sample/stream",{method:"POST",headers})).json();
  await Promise.all(Array.from({length:6}, async () => {
    const guest = await api("/media/"+selected.ticket,{headers:{Range:"bytes=0-3"}});
    assert.equal(guest.status,206);
    assert.equal(guest.headers.get("content-range"),"bytes 0-3/8");
    assert.equal(guest.headers.get("access-control-allow-origin"),origin);
    assert.equal(await guest.text(),"test");
  }));
  assert.equal(mediaRequests,6);
  assert.equal((await api("/media/"+selected.ticket,{headers:{Range:"bytes=0-3,6-7"}})).status,416);
  const next = await (await api("/movies/sample/stream",{method:"POST",headers})).json();
  assert.equal((await api("/media/"+selected.ticket,{headers:{Range:"bytes=0-3"}})).status,410);
  assert.equal((await api("/media/"+next.ticket+"/revoke",{method:"POST"})).status,401);
  assert.equal((await api("/media/"+next.ticket+"/revoke",{method:"POST",headers})).status,204);
  assert.equal((await api("/media/"+next.ticket,{headers:{Range:"bytes=0-3"}})).status,410);
});
