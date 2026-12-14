import { createServer } from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { pathToFileURL } from "node:url";

const random = () => randomBytes(32).toString("base64url");
const drive = "https://www.googleapis.com/drive/v3/files";
const tokenURL = "https://oauth2.googleapis.com/token";
const validId = /^[\w-]{1,160}$/;
const time = () => Date.now();
const ttl = 8 * 60 * 60 * 1000;
const allowedTypes = new Set(["video/mp4", "video/x-m4v", "video/webm", "video/quicktime"]);

export function cinemaServer(env = process.env, request = fetch) {
  const { GOOGLE_CLIENT_ID: client, GOOGLE_CLIENT_SECRET: secret, GOOGLE_HOST_EMAIL: email,
    GOOGLE_DRIVE_FOLDER_ID: folder, DRIVE_CINEMA_PUBLIC_URL: publicURL,
    GAME_ORIGIN: origin = "https://bbgshah.github.io" } = env;
  if (!client || !secret || !email || !folder || !validId.test(folder) || !publicURL) throw Error("Missing Drive Cinema configuration");
  const callback = new URL("/oauth/callback", publicURL).href;
  const starts = new Map(), waiting = new Map(), sessions = new Map(), streams = new Map();
  const fail = (status, message) => Object.assign(Error(message), { status });
  const prune = () => {
    for (const map of [starts, waiting, sessions, streams])
      for (const [key, value] of map) if (value.until <= time()) map.delete(key);
  };
  async function tokens(form) {
    const result = await request(tokenURL, {
      method: "POST", body: new URLSearchParams({ ...form, client_id: client, client_secret: secret }),
      signal: AbortSignal.timeout(15000),
    });
    if (!result.ok) throw fail(401, "Google sign-in expired or was denied. Connect again.");
    return result.json();
  }
  async function access(session) {
    if (session.tokenUntil > time()) return session.token;
    if (!session.refresh) throw fail(401, "Google sign-in expired. Connect again.");
    session.refreshing ??= tokens({ grant_type:"refresh_token", refresh_token:session.refresh }).then(t => {
      session.token = t.access_token;
      session.tokenUntil = time() + (t.expires_in - 45) * 1000;
      return session.token;
    }).finally(() => { session.refreshing = undefined; });
    return session.refreshing;
  }
  const getHost = req => {
    const session = sessions.get(req.headers.authorization?.match(/^Bearer ([\w-]+)$/)?.[1]);
    if (!session) throw fail(401, "Connect Google Drive as the host.");
    return session;
  };
  async function driveJSON(session, url) {
    const result = await request(url, {
      headers: { Authorization: "Bearer " + await access(session) }, signal: AbortSignal.timeout(15000),
    });
    if (!result.ok) throw fail(502, "Drive refused the request. Check the folder permissions and try again.");
    return result.json();
  }
  function json(res, status, value) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  }
  function oauthResult(res, success) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; base-uri 'none'; frame-ancestors 'none'" });
    res.end(success ? "<p>Drive connected. Close this tab and return to the auditorium.</p>" :
      "<p>Drive sign-in failed. Return to the auditorium to try again.</p>");
  }
  return createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.headers.origin === origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Range");
      res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, POST, OPTIONS");
      res.setHeader("Access-Control-Expose-Headers", "Accept-Ranges, Content-Length, Content-Range");
    }
    res.setHeader("Vary", "Origin");
    try {
      const url = new URL(req.url, publicURL);
      prune();
      if (url.pathname === "/health" && req.method === "GET") return json(res, 200, {ok:true});
      if (url.pathname === "/oauth/callback" && req.method === "GET") {
        const state = url.searchParams.get("state"), flow = starts.get(state);
        if (!flow) return oauthResult(res, false);
        starts.delete(state);
        const code = url.searchParams.get("code");
        try {
          if (!code) throw fail(401, "Google sign-in was cancelled.");
          const reply = await tokens({ code, redirect_uri:callback, grant_type:"authorization_code", code_verifier:flow.verifier });
          const who = await request("https://openidconnect.googleapis.com/v1/userinfo", {
            headers:{Authorization:"Bearer "+reply.access_token}, signal:AbortSignal.timeout(15000),
          });
          const profile = who.ok ? await who.json() : {};
          if (profile.email_verified !== true || profile.email?.toLowerCase() !== email.trim().toLowerCase())
            throw fail(403,"Sign in with the configured host Google account.");
          const key = random();
          sessions.set(key,{until:time()+ttl, token:reply.access_token, refresh:reply.refresh_token,
            tokenUntil:time()+(reply.expires_in-45)*1000});
          flow.result = { key };
          return oauthResult(res,true);
        } catch (error) {
          flow.result = {error:error.status ? error.message : "Could not connect to Google."};
          return oauthResult(res,false);
        }
      }
      if (req.headers.origin !== origin) throw fail(403, "This origin is not allowed.");
      if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
      if (req.method === "POST" && url.pathname === "/oauth/start") {
        if (starts.size >= 128 || waiting.size >= 128 || sessions.size >= 32) throw fail(429,"Too many sign-in sessions.");
        const state = random(), poll = random(), verifier = random();
        const flow = {until:time()+300000,verifier,state};
        starts.set(state,flow); waiting.set(poll,flow);
        const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        auth.search = new URLSearchParams({client_id:client,redirect_uri:callback,response_type:"code",state,
          scope:"openid email https://www.googleapis.com/auth/drive.readonly", access_type:"offline",
          prompt:"consent", code_challenge_method:"S256", code_challenge:createHash("sha256").update(verifier).digest("base64url")});
        return json(res,200,{url:auth.href,poll});
      }
      if (req.method === "GET" && url.pathname === "/oauth/poll") {
        const key = req.headers.authorization?.match(/^Bearer ([\w-]+)$/)?.[1], flow = waiting.get(key);
        if (!flow) throw fail(401,"Sign-in timed out. Connect again.");
        if (!flow.result) { res.writeHead(204); return res.end(); }
        waiting.delete(key);
        return json(res,200,flow.result);
      }
      if (req.method === "GET" && url.pathname === "/movies") {
        const session = getHost(req);
        const query = new URL(drive);
        query.search = new URLSearchParams({q:`'${folder}' in parents and trashed = false`,
          fields:"nextPageToken,files(id,name,mimeType,capabilities(canDownload))",pageSize:"100",orderBy:"name_natural"});
        const page = url.searchParams.get("page");
        if (page) query.searchParams.set("pageToken",page);
        const list = await driveJSON(session,query);
        return json(res,200,{next:list.nextPageToken,
          movies:(list.files ?? []).filter(f=>allowedTypes.has(f.mimeType)&&f.capabilities?.canDownload)
            .map(({id,name})=>({id,name}))});
      }
      const select = url.pathname.match(/^\/movies\/([\w-]{1,160})\/stream$/);
      if (req.method === "POST" && select) {
        const session = getHost(req);
        const f = await driveJSON(session,`${drive}/${select[1]}?fields=id,name,parents,mimeType,trashed,capabilities(canDownload)`);
        if (!f.parents?.includes(folder) || f.trashed || !allowedTypes.has(f.mimeType) || !f.capabilities?.canDownload)
          throw fail(403,"Choose a downloadable movie in the configured Drive folder.");
        if (session.stream) streams.delete(session.stream);
        const ticket = random();
        streams.set(ticket,{id:f.id,session,until:session.until,active:0});
        session.stream = ticket;
        return json(res,200,{ticket,title:f.name});
      }
      const revoke = url.pathname.match(/^\/media\/([\w-]{43})\/revoke$/);
      if (req.method === "POST" && revoke) {
        const session = getHost(req);
        if (session.stream === revoke[1]) {
          streams.delete(revoke[1]);
          session.stream = undefined;
        }
        res.writeHead(204);
        return res.end();
      }
      const stream = url.pathname.match(/^\/media\/([\w-]{43})$/);
      if (stream && (req.method === "GET" || req.method === "HEAD")) {
        const movie = streams.get(stream[1]);
        if (!movie) throw fail(410, "This party stream has expired.");
        if (movie.active >= 18) throw fail(429,"Too many active media requests.");
        const range = req.headers.range;
        if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) throw fail(416,"Unsupported byte range.");
        const stop = new AbortController();
        res.once("close",()=>stop.abort());
        const auth = await access(movie.session);
        if (stop.signal.aborted) return;
        if (movie.active >= 18) throw fail(429,"Too many active media requests.");
        movie.active++;
        try {
          const upstream = await request(`${drive}/${movie.id}?alt=media`, {
            headers:{Authorization:"Bearer "+auth,...(range ? {Range:range} : {})}, signal:stop.signal,
          });
          if (![200,206,416].includes(upstream.status)) {
            await upstream.body?.cancel();
            throw fail(502,"Drive could not stream this movie.");
          }
          for (const key of ["content-type","content-length","content-range","accept-ranges"]) {
            const v = upstream.headers.get(key);
            if (v) res.setHeader(key,v);
          }
          res.writeHead(upstream.status);
          if (req.method === "HEAD" || !upstream.body) { await upstream.body?.cancel(); return res.end(); }
          await pipeline(Readable.fromWeb(upstream.body),res);
        } finally { movie.active--; }
        return;
      }
      throw fail(404,"Not found.");
    } catch (error) {
      if (res.destroyed) return;
      if (res.headersSent) { res.destroy(); return; }
      json(res,error.status || 500,{error:error.status ? error.message : "Drive Cinema could not complete the request."});
    }
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url)
  cinemaServer().listen(Number(process.env.PORT || 8080),"0.0.0.0");
