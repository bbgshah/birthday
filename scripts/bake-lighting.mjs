import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { createServer } from "vite";

const chrome = process.env.BIRTHDAY_CHROME || "chromium";
const profile = await mkdtemp(join(tmpdir(), "mansion-bake-"));
const server = await createServer({
  server: { host: "127.0.0.1", port: 0 },
  plugins: [{
    name: "mansion-lighting-bake",
    configureServer(vite) {
      vite.middlewares.use("/__mansion_bake", (_request, response) => {
        response.setHeader("Content-Type", "text/html");
        response.end("<!doctype html><title>Mansion lighting bake</title>");
      });
    },
  }],
});
let browser;
let cdp;
try {
  await server.listen();
  const { port } = server.httpServer.address();
  const pageUrl = `http://127.0.0.1:${port}/__mansion_bake`;
  const args = ["--headless", "--disable-gpu", "--remote-debugging-port=0", `--user-data-dir=${profile}`, pageUrl];
  if (process.env.BIRTHDAY_CHROME_NO_SANDBOX === "1") args.unshift("--no-sandbox");
  browser = spawn(chrome, args, { stdio: ["ignore", "ignore", "pipe"] });
  const portNumber = await new Promise((resolve, reject) => {
    let tail = "";
    browser.stderr.setEncoding("utf8");
    browser.stderr.on("data", line => {
      tail = (tail + line).slice(-6000);
      const match = tail.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);
      if (match) resolve(match[1]);
    });
    browser.once("error", reject);
    browser.once("exit", code => reject(new Error(`Chromium exited (${code}): ${tail}`)));
  });
  let page;
  for (let i = 0; i < 40 && !page; i++) {
    const tabs = await fetch(`http://127.0.0.1:${portNumber}/json/list`).then(r => r.json());
    page = tabs.find(tab => tab.type === "page" && tab.url === pageUrl);
    if (!page) await new Promise(resolve => setTimeout(resolve, 50));
  }
  if (!page) throw new Error("Could not open the mansion lighting bake page");
  cdp = new WebSocket(page.webSocketDebuggerUrl);
  const bytes = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Lighting bake timed out")), 45_000);
    cdp.addEventListener("open", () => {
      cdp.send(JSON.stringify({
        id: 1,
        method: "Runtime.evaluate",
        params: {
          expression: `(async () => {
            const { bakeMansion } = await import(location.origin + "/scripts/compile-light-probes.ts");
            const data = bakeMansion();
            const chunks = [];
            for (let i = 0; i < data.length; i += 0x8000) chunks.push(String.fromCharCode(...data.subarray(i, i + 0x8000)));
            return btoa(chunks.join(""));
          })()`,
          returnByValue: true,
          awaitPromise: true,
        },
      }));
    });
    cdp.addEventListener("message", event => {
      const message = JSON.parse(event.data);
      if (message.id !== 1) return;
      clearTimeout(timeout);
      const exception = message.result?.exceptionDetails;
      if (message.error || exception) reject(new Error(exception?.exception?.description ?? message.error?.message ?? exception.text));
      else resolve(Buffer.from(message.result.result.value, "base64"));
    });
    cdp.addEventListener("error", () => {
      clearTimeout(timeout);
      reject(new Error("Could not connect to Chromium"));
    });
  });
  const result = gzipSync(bytes, { level: 9 });
  await writeFile("src/assets/mansion-lighting.bin", result);
  console.log(`Baked mansion probes (${result.length} bytes compressed)`);
} finally {
  cdp?.close();
  if (browser?.exitCode === null) {
    const exited = new Promise(resolve => browser.once("exit", resolve));
    browser.kill();
    await exited;
  }
  await server.close();
  await rm(profile, { recursive: true, force: true });
}
