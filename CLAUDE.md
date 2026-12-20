# Birthday Experience

Instructions for any coding agent (Claude Code, Codex or similar). [AGENTS.md](AGENTS.md) points here, so this file is the single source of truth.

## Start here

- Read [README.md](README.md) first. It is the architecture roadmap: source locations, room IDs, interaction anchors, the code map and the GitHub Pages workflow. Use its code map to open the right file directly instead of exploring.
- Do not read `package-lock.json`, `src/assets/` (generated bake data and images), `dist/` or `node_modules/` unless the task is about them.
- There is no changelog file. Use `git log` for history.

## Commands

- Install with `npm ci` and start locally with `npm run dev`.
- Run `npm test` (Node's test runner on `tests/*.test.mjs`). It imports `.ts` files directly, so tested modules must not depend on the DOM, three.js or Vite-only imports.
- Verify with `npm run build -- --base=./` and `git diff --check`.

## Reading and editing

- Search first (`grep -n` or `rg`), then read a line range. Do not read a whole file over about 300 lines or re-read a file already in context.
- Make targeted edits. Never rewrite a whole file for a small change.
- Keep new code in modules under about 300 lines. When you change part of a large file, move that part into its own module behind a barrel export so existing imports keep working (see `src/rooms/auditorium/studio/devices/processing.ts`).
- Put pure logic (maths, rules, generators) in small modules that import with explicit `.ts` extensions, and add a test in `tests/`. Prefer running a test to rereading code.
- Remove unused code and imports. `tsc` runs with `noUnusedLocals` and `noUnusedParameters`.

## Project specifics

- The room registry is `src/rooms/index.ts`. Shared house behaviour is in `src/house.ts`. Player controls and shared device logic live in `src/rooms/runtime.ts`. Preserve the saved door and light slot order.
- `src/rooms/runtime.ts` and `src/audio.ts` use `@ts-nocheck`. After changing `runtime.ts`, copy it to a temporary `.mjs` and run `node --check`.
- Studio and hall audio is in `src/rooms/auditorium/studio/`. Garden and house sounds are in `src/audio.ts`.
- Exercise changed room behaviour in a browser when one is available. If it was not run in a browser, say so.

## Git

- Commit verified changes directly to `main` unless the owner (Subhajit) asks for a separate branch. GitHub Pages deploys from `main` after the tests and build pass.
- Commit messages are the change history. Write a short imperative subject, plus a few bullets for anything non-trivial.
- Leave generated `dist/` and `node_modules/` out of commits. Keep credentials and private files out of the repo.
- Keep replies short and do not re-explain the diff.
