// Draws the pixel-art backdrop of the character creator into assets/ui/.
// Run: node scripts/generate-scene.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { savePng } from './png.mjs';

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'ui');

let seed = 7;
const random = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const between = (min, max) => min + random() * (max - min);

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

function drawScene() {
  const W = 480;
  const H = 270;
  const HORIZON = 138;
  const SHORE = 196;
  const image = createImage(W, H);
  const { set, rect, ellipse } = image;

  // Sky, with checkered rows where two bands meet.
  const sky = ['#5fa8dc', '#74b6e3', '#8cc5e9', '#a6d4ee', '#c1e2f1', '#d9edf0'];
  for (let y = 0; y < HORIZON; y += 1) {
    const position = (y / HORIZON) * sky.length;
    const band = Math.floor(position);
    for (let x = 0; x < W; x += 1) {
      const blend = position - band > 0.8 && (x + y) % 2 === 0;
      set(x, y, sky[Math.min(sky.length - 1, band + (blend ? 1 : 0))]);
    }
  }
  const cloud = (cx, cy, size) => {
    const puffs = [[-1.5, 0.25, 0.7], [-0.7, -0.15, 0.95], [0.3, -0.4, 1.15], [1.2, 0, 0.85], [1.9, 0.35, 0.55]];
    for (const [dx, dy, r] of puffs) ellipse(cx + dx * size, cy + dy * size + 2, Math.round(r * size), Math.round(r * size * 0.62), '#c9e2ef');
    for (const [dx, dy, r] of puffs) ellipse(cx + dx * size, cy + dy * size, Math.round(r * size), Math.round(r * size * 0.55), '#f6fbfa');
  };
  cloud(122, 52, 14);
  cloud(212, 30, 10);
  cloud(300, 58, 16);
  cloud(420, 36, 13);
  cloud(20, 24, 11);

  // Mountains: light from the left.
  const mountain = (peakX, peakY, slope, light, dark, snow) => {
    let jitter = 0;
    for (let y = peakY; y < HORIZON; y += 1) {
      jitter = Math.max(-3, Math.min(3, jitter + Math.round(between(-1, 1))));
      const half = (y - peakY) * slope;
      for (let x = Math.round(peakX - half); x <= peakX + half; x += 1) {
        const ridge = peakX + jitter + (y - peakY) * 0.18;
        const snowLine = 14 + ((x * 7) % 5);
        const lit = x < ridge;
        set(x, y, y - peakY < snowLine ? (lit ? snow : '#c3d6e4') : lit ? light : dark);
      }
    }
  };
  mountain(178, 72, 1.25, '#8fb3cd', '#7a9fbd', '#eef6f8');
  mountain(248, 60, 1.35, '#86abc8', '#7095b5', '#f4fafa');
  mountain(392, 70, 1.4, '#8fb3cd', '#7a9fbd', '#eef6f8');
  mountain(108, 90, 1.5, '#7ba3b4', '#6891a5', '#d3e4ea');
  mountain(320, 92, 1.7, '#7ba3b4', '#6891a5', '#d3e4ea');

  // Far forest on both sides of the lake.
  const hill = (from, to, base, height, color) => {
    for (let x = from; x < to; x += 1) {
      const t = (x - from) / (to - from);
      const top = base - Math.sin(t * Math.PI) * height - Math.abs(((x * 5) % 9) - 4);
      for (let y = Math.round(top); y < base; y += 1) set(x, y, color);
    }
  };
  hill(-60, 200, HORIZON, 30, '#5d9280');
  hill(230, 560, HORIZON, 24, '#5d9280');
  hill(-90, 150, HORIZON + 2, 24, '#4b8068');
  hill(300, 600, HORIZON + 2, 18, '#4b8068');

  // Lake.
  const water = ['#a9dbe6', '#8accdf', '#6bb9d6', '#53a5cb', '#4593bd'];
  for (let y = HORIZON; y < SHORE + 10; y += 1) {
    const position = ((y - HORIZON) / (SHORE + 10 - HORIZON)) * water.length;
    const band = Math.floor(position);
    for (let x = 0; x < W; x += 1) set(x, y, water[Math.min(4, band + (position - band > 0.75 && (x + y) % 2 ? 1 : 0))]);
  }
  for (let i = 0; i < 230; i += 1) {
    const y = Math.round(between(HORIZON + 3, SHORE + 4));
    const length = Math.round(between(2, 5 + (y - HORIZON) / 5));
    rect(between(0, W), y, length, 1, random() > 0.45 ? '#c6ebf0' : '#4a9cc4');
  }

  const pine = (x, base, height, tones) => {
    const [dark, middle, light] = tones;
    rect(x - 1, base - 3, 3, 5, '#5a3b2a');
    const tiers = Math.max(3, Math.round(height / 11));
    for (let y = 0; y < height; y += 1) {
      const tier = (y / height) * tiers;
      const half = (1 + (y / height) * height * 0.27) * (0.55 + (tier % 1) * 0.5);
      for (let dx = -Math.round(half); dx <= half; dx += 1) {
        const shade = dx < -half * 0.25 ? light : dx < half * 0.4 ? middle : dark;
        set(x + dx, base - height + y - 2, tier % 1 > 0.85 && dx > -half * 0.6 ? dark : shade);
      }
    }
  };
  const far = ['#2f6650', '#3d7a5c', '#55936a'];
  const near = ['#1f4b3b', '#2d6547', '#4a8653'];

  // Left bank with the cottage.
  for (let x = 0; x < 150; x += 1) {
    const top = HORIZON + 3 + (x / 150) ** 2 * 22;
    const bottom = SHORE - (x / 150) * 26;
    for (let y = Math.round(top); y < bottom; y += 1) set(x, y, y < top + 2 ? '#9cc865' : (x * 3 + y * 5) % 17 === 0 ? '#8fbd5c' : '#79ab50');
  }
  for (const [x, base, height] of [[4, 146, 52], [22, 143, 42], [92, 148, 40], [108, 151, 32], [122, 155, 26], [80, 146, 48]]) pine(x, base, height, far);

  const house = (x, y) => {
    rect(x, y, 40, 26, '#e8d2a4');
    rect(x, y + 20, 40, 6, '#a78b72');
    for (let i = 0; i < 40; i += 5) rect(x + i, y + 20 + (i % 2) * 3, 4, 2, '#c1a78b');
    for (const beam of [0, 19, 37]) rect(x + beam, y, 3, 26, '#7a4b30');
    rect(x, y, 40, 2, '#7a4b30');
    rect(x + 24, y + 9, 9, 17, '#6b3f29');
    rect(x + 25, y + 10, 7, 16, '#8b5636');
    set(x + 30, y + 18, '#f0c866');
    rect(x + 6, y + 7, 10, 9, '#6b3f29');
    rect(x + 7, y + 8, 8, 7, '#ffe08a');
    rect(x + 10, y + 8, 1, 7, '#6b3f29');
    rect(x + 7, y + 11, 8, 1, '#6b3f29');
    rect(x + 5, y + 16, 12, 2, '#5f9347');
    set(x + 7, y + 16, '#e8786a');
    set(x + 11, y + 16, '#f4d06a');
    set(x + 14, y + 16, '#e8786a');
    rect(x + 30, y - 24, 6, 14, '#8d7565');
    rect(x + 29, y - 25, 8, 2, '#6f5a4e');
    for (let row = 0; row < 20; row += 1) {
      const inset = Math.round((19 - row) * 0.75);
      for (let i = inset - 5; i < 45 - inset; i += 1) {
        const seam = row % 5 === 4 || (i + (Math.floor(row / 5) % 2) * 3) % 6 === 0;
        set(x + i, y - 19 + row, seam ? '#8f4330' : i < 16 ? '#c96f49' : '#b65c3d');
      }
    }
    rect(x - 5, y + 1, 50, 1, '#6b3226');
  };
  house(38, 124);

  // Foreground meadow with a path to the lake.
  const grassTop = (x) => SHORE - 6 + Math.sin(x / 31) * 4 + Math.sin(x / 11) * 1.5;
  for (let x = 0; x < W; x += 1) {
    const top = Math.round(grassTop(x));
    rect(x, top - 1, 1, 1, '#cfe9c0');
    for (let y = top; y < H; y += 1) {
      const depth = (y - top) / (H - top);
      set(x, y, y < top + 2 ? '#a9d169' : depth < 0.3 ? '#83b651' : depth < 0.65 ? '#71a548' : '#5f933f');
    }
  }
  for (let i = 0; i < 900; i += 1) {
    const x = Math.round(between(0, W));
    const y = Math.round(between(grassTop(x) + 4, H));
    const color = random() > 0.5 ? '#98c65c' : '#558a3b';
    set(x, y, color);
    set(x + 1, y - 1, color);
    set(x + 2, y, color);
  }
  for (let y = SHORE - 4; y < H; y += 1) {
    const t = (y - SHORE + 4) / (H - SHORE + 4);
    const centre = 128 - t * 46 + Math.sin(t * 5) * 7;
    const half = 7 + t * 40;
    for (let x = Math.round(centre - half + between(-1, 1)); x < centre + half; x += 1) {
      const edge = Math.abs(x - centre) > half - 2;
      set(x, y, edge ? '#b18e58' : (x * 7 + y * 11) % 23 === 0 ? '#c3a06a' : '#dabd85');
    }
  }
  for (let i = 0; i < 26; i += 1) {
    const y = between(SHORE + 8, H);
    const t = (y - SHORE + 4) / (H - SHORE + 4);
    const x = 128 - t * 46 + between(-1, 1) * (4 + t * 32);
    ellipse(x, y, Math.round(between(2, 4)), 1, '#bfa57f');
    rect(x - 1, y - 1, 3, 1, '#ecd8ac');
  }

  // Fence along the water, bushes, flowers and framing trees.
  const post = (x, base, height) => {
    rect(x - 1, base - height, 7, height + 1, '#4e3224');
    rect(x, base - height, 5, height, '#8d5f3d');
    rect(x, base - height, 2, height, '#ae7c50');
    rect(x, base - height, 5, 2, '#cfa06c');
  };
  for (let x = 146; x < W; x += 34) {
    rect(x, SHORE + 1, 36, 3, '#7c5236');
    rect(x, SHORE + 1, 36, 1, '#a37349');
    post(x, SHORE + 12, 21);
  }
  const bush = (x, y, size) => {
    for (const [dx, dy, r] of [[-0.8, 0.2, 0.7], [0.8, 0.2, 0.7], [0, -0.2, 1]]) ellipse(x + dx * size, y + dy * size + 1, Math.round(r * size), Math.round(r * size * 0.75), '#2f6a41');
    for (const [dx, dy, r] of [[-0.8, 0.1, 0.55], [0.7, 0.1, 0.55], [-0.1, -0.35, 0.8]]) ellipse(x + dx * size - 1, y + dy * size, Math.round(r * size), Math.round(r * size * 0.6), '#458a4b');
    for (let i = 0; i < size * 2; i += 1) rect(x + between(-1, 0.8) * size, y + between(-0.8, 0.3) * size, 2, 1, '#74b35a');
  };
  pine(10, 214, 118, near);
  pine(-4, 232, 96, near);
  for (const [x, y, size] of [[6, 224, 13], [30, 216, 9], [172, 218, 8], [230, 222, 11], [330, 220, 10], [430, 222, 12], [4, 262, 15]]) bush(x, y, size);
  const petals = ['#f6f1e4', '#f2c44f', '#e9857f', '#a88be0'];
  for (let i = 0; i < 95; i += 1) {
    const x = Math.round(random() < 0.6 ? between(140, W) : between(0, 50));
    const y = Math.round(between(SHORE + 16, H - 3));
    const color = petals[Math.floor(random() * petals.length)];
    rect(x, y + 1, 1, 3, '#4a7c36');
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) set(x + dx, y + dy, color);
    set(x, y, color === '#f2c44f' ? '#b8763a' : '#f7d774');
  }
  savePng(path.join(outDir, 'scene.png'), image);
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
  for (const [x, y] of [[-58, 9], [-54, 13], [52, 13], [57, 8]]) {
    ellipse(cx + x, cy + y, 4, 2, '#3f7a43');
    set(cx + x - 1, cy + y - 1, '#82bd5c');
    set(cx + x + 1, cy + y - 1, '#82bd5c');
  }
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

drawScene();
drawPlatform();
drawLeaves();
