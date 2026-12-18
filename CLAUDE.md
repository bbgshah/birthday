# Birthday Experience

Read the architecture roadmap in [README.md](README.md) for source locations, room IDs, interaction anchors, and the GitHub Pages workflow.

- Install with `npm ci`, start locally with `npm run dev`, and verify with `npm run build -- --base=./` and `git diff --check`.
- When changing `src/rooms/runtime.ts`, copy it to a temporary `.mjs` and run `node --check`. The file uses `@ts-nocheck`.
- The room registry is `src/rooms/index.ts`. Shared house behavior is in `src/house.ts`, and player controls and the shared device logic live in `src/rooms/runtime.ts`. Preserve the saved door and light slot order.
- Run `npm test` for graphics settings and resolution regression tests. Exercise changed room behavior in a browser.
- Leave generated `dist/` and `node_modules/` out of commits. Keep credentials and private files out of the repo.
- For this repository, commit verified changes directly to `main` unless Subhajit asks for a separate branch. GitHub Pages deploys from `main`.
