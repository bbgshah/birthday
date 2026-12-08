import * as THREE from 'three';

// The original scene checks for Three.js on the window before registering itself.
(window as Window & { THREE?: typeof THREE }).THREE = THREE;

// Keep the original initialization order: preferences, shared bridge, then room.
await import('./setup');
await import('./bridge');
await import('./room');
await import('./phone');
await import('./windows');
await import('./hdrui');
