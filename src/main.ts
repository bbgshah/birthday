import './legacy-lighting';
import * as THREE from 'three';

// The original scene checks for Three.js on the window before registering itself.
(window as Window & { THREE?: typeof THREE }).THREE = THREE;

// Keep the original initialization order: preferences, shared bridge, then room.
await import('./prefs');
await import('./setup');
await import('./bridge');
await import('./rooms/l1');
await import('./phone');
await import('./phoneos');
await import('./hdrui');

// Heavy startup work is done: setup.ts can now play the bow intro without it being cut off.
window.dispatchEvent(new Event('app:ready'));

// The laptop OS (windows.ts) is off by default: load it on the first laptop tap,
// then replay that tap so the freshly registered handler powers the laptop on.
window.addEventListener('room:computer', function first() {
  window.removeEventListener('room:computer', first);
  import('./windows').then(() => window.dispatchEvent(new CustomEvent('room:computer')));
});
