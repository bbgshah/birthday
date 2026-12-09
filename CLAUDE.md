# Birthday experience

Use [README.md](README.md) as the architecture roadmap and [changelogs.md](changelogs.md) for change history.

- Run `npm ci` to install dependencies, `npm run dev` for local development, and `npm run build -- --base=./` to check the production build used by GitHub Pages.
- The Vite entry is `index.html`. `src/main.ts` loads preferences, onboarding, the shared bridge, and the room. Review the relevant anchors in `src/room.ts` because its render loop and interactions share state. The TV overlay lives in `src/tvos.ts` and `src/tvos.css`.
- `dist/` and `node_modules/` are generated. Changes to `main` trigger the Pages deployment workflow. Keep credentials and private local files out of commits.
- Run `git diff --check` before committing. For changes to `src/room.ts`, also copy it to a temporary `.mjs` file and run `node --check` because TypeScript skips that file.
- The project has no test or changed-line coverage gate. Check renderer changes in a browser, including SDR, HDR on supported hardware, and the affected interaction paths.
