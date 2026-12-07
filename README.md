# Birthday experience

An interactive 3D birthday experience built with Vite, TypeScript, and Three.js.

## Getting started

Use Node.js 20.19+ or 22.12+ (as required by Vite 7):

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Run `npm run build` to create the production site in `dist/`, and `npm run preview` to serve that build locally. Deploy the contents of `dist/` to a static host; use HTTPS for browser graphics and media features.

## Structure

- `index.html` and `src/style.css`: application markup and styles.
- `src/main.ts`: initializes Three.js and loads the application in order.
- `src/setup.ts`: preferences and startup flow.
- `src/bridge.ts`: shared rendering and settings bridge.
- `src/room.ts`: room, audio, and interaction logic.

The original application logic has been moved into TypeScript files with type checking temporarily disabled for those legacy modules. Convert them incrementally before relying on TypeScript to validate their internals. Three.js is pinned to the original version to preserve scene behavior. Music search and playback require external services.
