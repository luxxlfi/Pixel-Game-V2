// Draws the hair sprites as pixel art. Run: node scripts/generate-hair.mjs [output folder]
// Coordinates are preview pixels: x = 0 is the body's centre line, y = 0 the top of the head.
// The head is about 126 wide (134 with ears) and 130 tall; side views are drawn facing left.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const OUT = process.argv[2] ?? 'assets/characters/shared/hair';
const CELL = 3;
const LEFT = -111, TOP = -42, W = 74, H = 94;

// Tones: outline, crease, shadow, base, light, shine
const PALETTES = {
  blue: ['#10162e', '#1f3160', '#2d4c8a', '#416fb5', '#649bd8', '#b0dcf8'],
};

const canvas = () => new Int8Array(W * H).fill(-1);
const px = (i) => LEFT + (i + 0.5) * CELL;
const py = (j) => TOP + (j + 0.5) * CELL;

function each(fn) {
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) fn(j * W + i, px(i), py(j));
}

/** Tapered strand along a quadratic curve, lit from the upper left. */
function lock(g, [x0, y0], [x1, y1], [x2, y2], width, { root = 0.5, shine = 0.38, tip = 1.7, dark = 0 } = {}) {
  const spine = [];
  for (let k = 0; k <= 90; k += 1) {
    const t = k / 90, a = 1 - t;
    const w = t < 0.5 ? width * (root + (1 - root) * (t / 0.5)) : width * (1 - ((t - 0.5) / 0.5) ** tip);
    const dx = 2 * a * (x1 - x0) + 2 * t * (x2 - x1), dy = 2 * a * (y1 - y0) + 2 * t * (y2 - y1);
    const l = Math.hypot(dx, dy) || 1;
    spine.push([a * a * x0 + 2 * a * t * x1 + t * t * x2, a * a * y0 + 2 * a * t * y1 + t * t * y2, w, t, dy / l, -dx / l]);
  }
  each((n, x, y) => {
    let best = null, distance = 1e9;
    for (const s of spine) {
      const d = Math.hypot(x - s[0], y - s[1]);
      if (d < distance) { distance = d; best = s; }
    }
    const [sx, sy, w, t, nx, ny] = best;
    if (distance > Math.max(w, 1.6)) return;
    let side = (x - sx) * nx + (y - sy) * ny;
    if (nx + ny * 0.6 < 0) side = -side;
    const u = side / Math.max(w, 1.6);
    let tone = u > 0.35 ? 2 : u < -0.25 ? 4 : 3;
    if (w - side < CELL) tone = 1;
    if (shine && Math.abs(t - shine - u * 0.04) < 0.065 && u < 0.35 && u > -0.7) tone = 5;
    g[n] = Math.max(1, tone - dark);
  });
}

function ellipse(g, cx, cy, rx, ry, tone, keep = () => true) {
  each((n, x, y) => {
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && keep(x, y)) g[n] = tone;
  });
}

/** Same strand on both sides of the head. */
function pair(g, a, b, c, width, options) {
  const flip = ([x, y]) => [-x, y];
  lock(g, a, b, c, width, options);
  lock(g, flip(a), flip(b), flip(c), width, options);
}

const dome = (g, bottom = 52) => ellipse(g, 0, 60, 70, 67, 2, (_, y) => y < bottom);

/** Hair covering the back of the head: strands fan out from the crown. */
function fan(g, tips, { crown = [0, -2], width = 15, bulge = 1.25, shine = 0.42 } = {}) {
  for (const [x, y] of tips) lock(g, crown, [x * bulge, y * 0.25], [x, y], width, { shine });
}

function straightBangs(g) {
  for (const x of [-46, 46, -30, 30, -15, 15, 0]) lock(g, [x * 0.25, -3], [x * 1.05, 8], [x, 66 - Math.abs(x) * 0.06], 11, { tip: 4, shine: 0.55 });
}

const styles = {
  'panjang-lurus': {
    label: 'Panjang Lurus', palette: 'blue',
    behind(g) {
      ellipse(g, 0, 70, 74, 74, 1);
      for (const x of [-60, 60, -42, 42, -22, 22, 0]) lock(g, [x, 40], [x * 1.25, 130], [x * 1.1, 226 - Math.abs(x) * 0.2], 15, { tip: 5, shine: 0, dark: 1, root: 1 });
    },
    front(g) {
      dome(g, 50);
      pair(g, [22, 0], [84, 12], [66, 168], 13, { tip: 3, shine: 0.32 });
      pair(g, [14, -2], [70, 6], [58, 118], 11, { tip: 3 });
      straightBangs(g);
    },
    back(g) {
      ellipse(g, 0, 66, 72, 72, 2);
      for (const [x, y] of [[-66, 212], [66, 212], [-48, 222], [48, 222], [-29, 227], [29, 227], [-10, 230], [10, 230]]) lock(g, [x * 0.12, -4], [x * 1.3, 20], [x, y], 15, { tip: 5, shine: 0.3 });
    },
    side(g) {
      ellipse(g, 8, 60, 67, 67, 2, (x, y) => y < 46 || x > 4);
      for (const [x, y] of [[70, 212], [55, 222], [40, 226], [25, 220]]) lock(g, [4, -4], [x * 1.12 + 8, 14], [x - 4, y], 15, { tip: 5, shine: 0.3 });
      lock(g, [2, -4], [16, 20], [8, 160], 13, { tip: 3, shine: 0.32 });
      lock(g, [2, -4], [-12, 20], [-14, 118], 12, { tip: 3 });
      lock(g, [-4, -4], [-58, -2], [-62, 66], 12, { tip: 4, shine: 0.55 });
      lock(g, [-2, -4], [-42, 2], [-46, 68], 12, { tip: 4, shine: 0.55 });
      lock(g, [0, -4], [-26, 6], [-30, 72], 12, { tip: 4, shine: 0.55 });
    },
  },
};

function outline(g) {
  const result = Int8Array.from(g);
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
    if (g[j * W + i] >= 0) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => i + a >= 0 && i + a < W && j + b >= 0 && j + b < H && g[(j + b) * W + i + a] >= 0);
    if (near) result[j * W + i] = 0;
  }
  return result;
}

const mirror = (g) => g.map((_, n) => g[Math.floor(n / W) * W + (W - 1 - (n % W))]);

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  let crc = 0xffffffff;
  for (const byte of body) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  const size = Buffer.alloc(4), sum = Buffer.alloc(4);
  size.writeUInt32BE(data.length); sum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
  return Buffer.concat([size, body, sum]);
}

function writePng(file, g, palette, box = [0, 0, W, H]) {
  const [bx, by, bw, bh] = box, width = bw * CELL, height = bh * CELL;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const i = bx + Math.floor(x / CELL), j = by + Math.floor(y / CELL);
    const tone = i >= 0 && i < W && j >= 0 && j < H ? g[j * W + i] : -1;
    if (tone < 0) continue;
    const rgb = parseInt(PALETTES[palette][tone].slice(1), 16);
    raw.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 255], y * (width * 4 + 1) + 1 + x * 4);
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head.set([8, 6, 0, 0, 0], 8);
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

/** Smallest square around the artwork, for the option button. */
function squareBox(g) {
  let l = W, r = 0, t = H, b = 0;
  g.forEach((v, n) => { if (v >= 0) { const i = n % W, j = Math.floor(n / W); l = Math.min(l, i); r = Math.max(r, i); t = Math.min(t, j); b = Math.max(b, j); } });
  const size = Math.max(r - l, b - t) + 3;
  return [Math.round((l + r + 1 - size) / 2), Math.round((t + b + 1 - size) / 2), size, size];
}

for (const [id, style] of Object.entries(styles)) {
  const dir = join(OUT, id);
  mkdirSync(dir, { recursive: true });
  const draw = (fn) => { const g = canvas(); fn(g); return outline(g); };
  const front = draw(style.front), side = draw(style.side);
  writePng(join(dir, 'front.png'), front, style.palette);
  writePng(join(dir, 'back.png'), draw(style.back), style.palette);
  writePng(join(dir, 'right.png'), side, style.palette);
  writePng(join(dir, 'left.png'), mirror(side), style.palette);
  let icon = front;
  if (style.behind) {
    const behind = draw(style.behind);
    writePng(join(dir, 'front-behind.png'), behind, style.palette);
    icon = front.map((v, n) => (v >= 0 ? v : behind[n]));
  }
  writePng(join(dir, 'icon.png'), icon, style.palette, squareBox(icon));
}
