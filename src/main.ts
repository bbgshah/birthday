import * as THREE from 'three';

// The original scene checks for Three.js on the window before registering itself.
(window as Window & { THREE?: typeof THREE }).THREE = THREE;

// Keep the original initialization order: preferences, shared bridge, then room.
await import('./prefs');
await import('./setup');
await import('./bridge');
await import('./room');
await import('./phone');
await import('./hdrui');

// The laptop OS (windows.ts) is off by default: load it on the first laptop tap,
// then replay that tap so the freshly registered handler powers the laptop on.
window.addEventListener('room:computer', function first() {
  window.removeEventListener('room:computer', first);
  import('./windows').then(() => window.dispatchEvent(new CustomEvent('room:computer')));
});

// The TV UI (tvOS) is lazy-loaded on the first TV tap.
window.addEventListener('room:tv', function first() {
  window.removeEventListener('room:tv', first);
  import('./tvos');
});
