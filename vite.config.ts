import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

// Let dynamic imports preserve initialization order. In particular, phone.ts
// creates the handset DOM before phoneos.ts can attach its interface.
export default defineConfig({
  build: { rollupOptions: { input: { main: fileURLToPath(new URL("./index.html", import.meta.url)), nyc: fileURLToPath(new URL("./nyc.html", import.meta.url)) } } },
  plugins: [{
    name: "check-splash-imports",
    apply: "build",
    generateBundle(_, bundle) {
      const seen = new Set<string>();
      const visit = (name: string) => {
        const chunk = bundle[name];
        if (!chunk || chunk.type !== "chunk" || seen.has(name)) return;
        seen.add(name);
        for (const id of chunk.moduleIds) {
          if (/\/src\/(?:main|phone|phoneos|windows|rooms\/runtime)\.ts$/.test(id)) {
            this.error(`Splash imports ${id} before setup is complete`);
          }
        }
        chunk.imports.forEach(visit);
      };
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === "chunk" && chunk.isEntry && chunk.facadeModuleId?.endsWith("/index.html")) {
          visit(chunk.fileName);
        }
      }
      if (!seen.size) this.error("Missing splash entry");
    },
  }],
});
