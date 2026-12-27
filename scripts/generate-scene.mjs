// Draws the platform and the leaves of the character creator into assets/ui/.
// The room behind them, scene.png, was made from a picture and has no script.
// Run: node scripts/generate-scene.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { savePng } from './png.mjs';

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'ui');

function createImage(width, height) {
  const data = Buffer.alloc(width * height * 4);
  const set = (x, y, hex) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const value = parseInt(hex.slice(1), 16);
    data.set([value >> 16, (value >> 8) & 255, value & 255, 255], (y * width + x) * 4);
  };
  const rect = (x, y, w, h, hex) => {
    for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) set(x + i, y + j, hex);
  };
  const ellipse = (cx, cy, rx, ry, hex) => {
    for (let y = -ry; y <= ry; y += 1) {
      for (let x = -rx; x <= rx; x += 1) if ((x / (rx + 0.4)) ** 2 + (y / (ry + 0.4)) ** 2 < 1) set(cx + x, cy + y, hex);
    }
  };
  return { width, height, data, set, rect, ellipse };
}

function drawPlatform() {
  const W = 126;
  const H = 40;
  const image = createImage(W, H);
  const { set, ellipse } = image;
  const cx = 62;
  const cy = 14;
  ellipse(cx, cy + 12, 62, 13, '#3c2419');
  for (let x = -61; x <= 61; x += 1) {
    const edge = Math.sqrt(1 - (x / 62) ** 2) * 13;
    const plank = ((x + 61) % 11);
    for (let y = 0; y < 12; y += 1) {
      const color = plank === 0 ? '#4e2f20' : y > 9 ? '#5c3926' : plank < 4 ? '#93613c' : '#7b4e31';
      set(cx + x, cy + edge + y, color);
    }
  }
  ellipse(cx, cy, 62, 14, '#4e2f20');
  ellipse(cx, cy, 60, 13, '#c08a56');
  ellipse(cx, cy, 56, 11, '#a87446');
  ellipse(cx, cy, 55, 11, '#d6a66c');
  for (const [rx, ry] of [[44, 9], [32, 6], [20, 4], [9, 2]]) {
    ellipse(cx, cy, rx, ry, '#bb8650');
    ellipse(cx, cy, rx - 1, ry - 1, '#d6a66c');
  }
  for (const [x, y] of [[-48, 2], [50, -3], [-30, 8], [36, 8]]) for (let i = 0; i < 6; i += 1) set(cx + x + i, cy + y, '#a87446');
  savePng(path.join(outDir, 'platform.png'), image);
}

function drawLeaves() {
  const image = createImage(30, 22);
  const leaf = (x, y, angle, size) => {
    for (let t = 0; t <= 1; t += 0.04) {
      const half = Math.sin(t * Math.PI) * size * 0.36;
      for (let side = -half - 1; side <= half + 1; side += 0.4) {
        const px = x + Math.cos(angle) * t * size - Math.sin(angle) * side;
        const py = y + Math.sin(angle) * t * size + Math.cos(angle) * side;
        image.set(px, py, Math.abs(side) > half ? '#24482c' : Math.abs(side) < 0.4 ? '#a5cf6b' : side < 0 ? '#6ea84c' : '#4b8541');
      }
    }
  };
  leaf(14, 12, Math.PI * 1.08, 13);
  leaf(14, 12, Math.PI * 1.45, 12);
  leaf(15, 12, Math.PI * 1.85, 14);
  leaf(14, 12, Math.PI * 0.62, 10);
  leaf(15, 12, Math.PI * 0.2, 11);
  savePng(path.join(outDir, 'leaves.png'), image);
}

drawPlatform();
drawLeaves();
