import { defineConfig } from "vite";

// Let dynamic imports preserve initialization order. In particular, phone.ts
// creates the handset DOM before phoneos.ts can attach its interface.
export default defineConfig({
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
