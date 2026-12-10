import { CanvasTexture } from "three";

export function mkSky(width: number, anisotropy = 2) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width / 2;
  const context = canvas.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#070b1f");
  gradient.addColorStop(.55, "#1a1f4a");
  gradient.addColorStop(1, "#4a3a6a");
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, canvas.height);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = anisotropy;
  return texture;
}

export function mkBld(scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 64 * scale;
  canvas.height = 128 * scale;
  const context = canvas.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#10173a");
  gradient.addColorStop(1, "#080c22");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(scale, scale);
  for (let y = 0; y < 128; y += 4) {
    context.fillStyle = y % 16 ? "rgba(255,255,255,.012)" : "rgba(255,255,255,.05)";
    context.fillRect(0, y, 64, 1);
  }
  for (let row = 0; row < 15; row++) {
    for (let column = 0; column < 7; column++) {
      const x = 4 + 8 * column;
      const y = 4 + 8 * row;
      const lit = Math.random() < .58;
      context.fillStyle = "#05071a";
      context.fillRect(x - .6, y - .6, 5.2, 6.2);
      if (lit) {
        const shade = Math.random();
        context.globalAlpha = .55 + .45 * Math.random();
        context.fillStyle = shade < .6 ? "#ffd27a" : shade < .82 ? "#fff1c4" : shade < .93 ? "#9cc0ff" : "#ff9ab8";
        context.fillRect(x, y, 4, row % 5 === 4 ? 3 : 5);
        if (Math.random() < .25) {
          context.globalAlpha = .5;
          context.fillStyle = "#3a2a2a";
          context.fillRect(x, y, 2, 5);
        }
        context.globalAlpha = 1;
      } else {
        context.fillStyle = `rgba(120,150,220,${.08 + .1 * Math.random()})`;
        context.fillRect(x, y, 4, 5);
      }
    }
  }
  context.fillStyle = "#04061a";
  context.fillRect(0, 0, 64, 2);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 16;
  return texture;
}
