import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { createServer } from "vite";
import { writeBakeReceipt } from "./bake-receipt.mjs";
import { optimizeReflectionPng } from "./png-optimize.mjs";

const chrome = process.env.BIRTHDAY_CHROME || "chromium";
const configuredTimeout=Number(process.env.BIRTHDAY_BAKE_TIMEOUT_MS);
const bakeTimeout=Number.isFinite(configuredTimeout)&&configuredTimeout>0?Math.max(240000,Math.min(1800000,configuredTimeout)):360000;
const profile = await mkdtemp(join(tmpdir(), "mansion-bake-"));
let finish;
let fail;
const completed = new Promise((resolve, reject) => { finish = resolve; fail = reject; });
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
  plugins: [{
    name: "mansion-lighting-bake",
    configureServer(vite) {
      vite.middlewares.use("/__mansion_bake/result", (request, response) => {
        if (request.method !== "POST") {
          response.statusCode = 405;
          response.end();
          return;
        }
        const chunks = [];
        request.on("data", chunk => chunks.push(chunk));
        request.on("end", () => {
          response.end();
          try {
            const result = JSON.parse(Buffer.concat(chunks).toString());
            if (result.error) fail(new Error(result.error));
            else finish(result);
          } catch (error) {
            fail(error);
          }
        });
        request.on("error", fail);
      });
      vite.middlewares.use("/__mansion_bake", (_request, response) => {
        response.setHeader("Content-Type", "text/html");
        response.end(`<!doctype html><title>Mansion lighting bake</title><script type="module">
          let result;
          try {
            const { bakeMansion } = await import("/scripts/compile-light-probes.ts");
            const { bakeReflections } = await import("/scripts/bake-reflections.ts");
            const { bakePlant } = await import("/scripts/bake-plant.ts");
            const data = bakeMansion();
            const n=new DataView(data.buffer).getUint32(0,true);
            const layers=JSON.parse(new TextDecoder().decode(data.subarray(4,4+n)));
            const start=layers.reduce((offset,layer)=>offset+layer.bytes,4+n);
            const plant=bakePlant(data.subarray(start));
            const chunks = [];
            for (let i = 0; i < data.length; i += 0x8000) chunks.push(String.fromCharCode(...data.subarray(i, i + 0x8000)));
            result = { plant, probes: btoa(chunks.join("")), reflections: bakeReflections() };
          } catch (error) {
            result = { error: error.stack || String(error) };
          }
          await fetch("/__mansion_bake/result", { method: "POST", body: JSON.stringify(result) });
        </script>`);
      });
    },
  }],
});
let browser;
let timeout;
try {
  await server.listen();
  const { port } = server.httpServer.address();
  const pageUrl = `http://127.0.0.1:${port}/__mansion_bake`;
  const args = ["--headless", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", `--user-data-dir=${profile}`, pageUrl];
  if (process.env.BIRTHDAY_CHROME_NO_SANDBOX === "1") args.unshift("--no-sandbox");
  browser = spawn(chrome, args, { stdio: ["ignore", "ignore", "pipe"] });
  let tail = "";
  browser.stderr.setEncoding("utf8");
  browser.stderr.on("data", line => { tail = (tail + line).slice(-6000); });
  browser.once("error", fail);
  browser.once("exit", code => fail(new Error(`Chromium exited (${code}): ${tail}`)));
  timeout = setTimeout(() => fail(new Error("Lighting and reflection bake timed out")), bakeTimeout);
  const baked = await completed;
  const probes = gzipSync(Buffer.from(baked.probes, "base64"), { level: 9 });
  if(!baked.reflections.compact)throw Error("Full bake did not return a compact atlas");
  const reflections = optimizeReflectionPng(Buffer.from(baked.reflections.compact, "base64"));
  await writeFile("src/assets/mansion-lighting.bin", probes);
  await writeFile("src/assets/mansion-reflections.png", reflections);
  for(const [room,data] of Object.entries(baked.reflections.compactRows)){
    await writeFile(`src/assets/mansion-reflections-${room}-compact.png`,optimizeReflectionPng(Buffer.from(data,"base64")));
  }
  for(const [room,data] of Object.entries(baked.reflections.high)) {
    await writeFile(`src/assets/mansion-reflections-${room}-hd.png`,optimizeReflectionPng(Buffer.from(data,"base64")));
  }
  await writeFile("src/assets/gallery-reflection.png", optimizeReflectionPng(Buffer.from(baked.plant,"base64")));
  const receipt=await writeBakeReceipt();
  console.log(`Verified bake receipt: ${receipt.inputs.length} input files, ${receipt.outputs.length} asset files`);
  console.log(`Baked ${probes.length} bytes of directional probes and ${reflections.length} bytes of reflection captures`);
} finally {
  clearTimeout(timeout);
  if (browser?.pid && browser.exitCode === null) {
    const exited = new Promise(resolve => browser.once("exit", resolve));
    browser.kill();
    await exited;
  }
  await server.close();
  await rm(profile, { recursive: true, force: true });
}
