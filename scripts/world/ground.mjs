import { noise, ramps, random, smooth } from './kit.mjs';

const GRASS = ['#6f9745', '#799f4a', '#82a84f', '#8bb156', '#9cbd60'];
const BLADES = { d: '#4f7a3b', m: '#63893f', l: '#a6c569', y: '#c3d47a' };
export const RIVER = ['#1b5474', '#22668a', '#2b799c', '#3a8dac', '#5fabc0', '#94cfd6', '#d2efec'];
const BANK = ['#2f2220', '#4a342a', '#6a4a36', '#86633f', '#a07c4e'];
const STONES = ['#c2a164', '#cfb074', '#d9bd80', '#e3ca90'];
const [STONE_LIGHT, STONE_DARK] = ['#f0dca8', '#a58450'];
const [GAP, SAND] = ['#8c7042', '#b8985c'];
const PETALS = { white: ['#fffaf0', '#dcd3c0', '#eab83c'], yellow: ['#f8d662', '#d09428', '#a94b16'], pink: ['#f4a9bd', '#cc6f8f', '#f8d662'], blue: ['#9ab8ec', '#5b7fcb', '#f8d662'], red: ['#e8604c', '#a8322c', '#f8d662'] };

/** Small tufts of grass. d, m, l and y are colours of BLADES. */
const TUFTS = [
  ['....l......', 'l...ll..l..', '.l..lm.ll.l', '.ml.mm.lm.l', '..mlmd.mdmm', '..dmddmddm.', '...ddddd...'],
  ['..l....l.', '..ll..ll.', 'l..m.lm.l', '.l.mlmd.l', '.mldmddm.', '..ddddd..'],
  ['.l...l.', '.ll.ll.', 'l.mlm.l', '.mdmdm.', '..ddd..'],
  ['l..l.', '.l.ml', '.mdm.', '.dd..'],
  ['......y....', '..y..l...l.', '..l..l.l.l.', 'l.ml.mlm.m.', '.lmm.mdmdm.', '..ddmddddd.'],
  ['.......l...', '.l.....l.l.', '.ll.l..m.l.', '..m.ll.mlm.', '..dm.mdmd..', '...ddddd...'],
  ['..l...', 'l.l.l.', 'm.m.ml', '.mdmd.', '..dd..'],
];
/** Low leaves between the grass. */
const CLOVER = [['.mm..mm.', 'mllmmllm', 'mlmddmlm', '.d.mm.d.', '..mllm..', '...mm...'], ['.mm.mm', 'mllmlm', '.dmmd.', '..ml..']];

/**
 * Paints the ground of the whole map. A ground is { width, height, pixels }, with a place in the palette for every pixel.
 * layout (in world pixels): water and paths: lists of { points, width }, fields: [x, y, width, height],
 * meadows: [x, y, radius x, radius y, colours], and shadows: [x, y, radius x, radius y].
 */
export function paintGround(width, height, layout, seed) {
  const palette = [];
  const places = new Map();
  const color = (hex) => {
    if (!places.has(hex)) places.set(hex, palette.push(hex) - 1);
    return places.get(hex);
  };
  const pixels = new Uint8Array(width * height);
  const next = random(seed);
  const [broad, middle, fine] = [noise(seed), noise(seed + 1), noise(seed + 2)];

  /** How deep every pixel lies inside the lines: 0 at the edge, less than 0 outside. */
  function depthOf(lines, { rough = 14, reach = 40 }) {
    // Measured at every fourth pixel and blended in between, which is much faster and looks the same.
    const step = 4;
    const [columns, rows] = [Math.ceil(width / step) + 1, Math.ceil(height / step) + 1];
    const coarse = new Float32Array(columns * rows).fill(-reach);
    for (const { points, width: wide } of lines) {
      smooth(points).forEach(([px, py], index) => {
        if (index % 6) return;
        const radius = (wide / 2 + reach) / step;
        for (let y = Math.max(0, Math.floor(py / step - radius)); y < Math.min(rows, py / step + radius); y += 1) {
          for (let x = Math.max(0, Math.floor(px / step - radius)); x < Math.min(columns, px / step + radius); x += 1) {
            const [dx, dy] = [x * step - px, y * step - py];
            coarse[y * columns + x] = Math.max(coarse[y * columns + x], wide / 2 - Math.sqrt(dx * dx + dy * dy));
          }
        }
      });
    }
    const depth = new Float32Array(width * height);
    for (let y = 0, pixel = 0; y < height; y += 1) {
      const row = Math.floor(y / step) * columns;
      const v = (y % step) / step;
      for (let x = 0; x < width; x += 1, pixel += 1) {
        const at = row + Math.floor(x / step);
        const u = (x % step) / step;
        const inside = (coarse[at] * (1 - u) + coarse[at + 1] * u) * (1 - v) + (coarse[at + columns] * (1 - u) + coarse[at + columns + 1] * u) * v;
        depth[pixel] = inside <= -reach ? -reach : inside + (middle(x / 26, y / 26) - 0.5) * rough * 2 + (fine(x / 6, y / 6) - 0.5) * rough * 0.6;
      }
    }
    return depth;
  }

  function stamp(rows, left, top, colors, allowed) {
    if (left < 0 || top < 0 || left + rows[0].length >= width || top + rows.length >= height) return;
    if (allowed && !allowed(left, top + rows.length - 1, rows[0].length)) return;
    rows.forEach((row, v) => [...row].forEach((mark, u) => {
      if (mark !== '.') pixels[(top + v) * width + left + u] = color(colors[mark]);
    }));
  }

  const water = depthOf(layout.water, { rough: 13 });
  const path = depthOf(layout.paths, { rough: 9 });

  // Grass, in large soft patches.
  for (let y = 0, pixel = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1, pixel += 1) {
      const [u, v] = [x + (middle(x / 60, y / 60 + 70) - 0.5) * 110, y + (middle(x / 60 + 70, y / 60) - 0.5) * 80];
      const light = broad(u / 170, v / 120) * 0.66 + middle(x / 34, y / 26) * 0.24 + fine(x / 5, y / 4) * 0.1;
      pixels[pixel] = color(GRASS[light < 0.4 ? 1 : light < 0.62 ? 2 : 3]);
    }
  }
  const onGrass = (x, y, wide) => [x, x + wide - 1].every((px) => water[y * width + px] < -3 && path[y * width + px] < 1);
  for (let y = 4; y < height; y += 15) {
    for (let x = 4; x < width; x += 19) {
      const thick = middle(x / 110 + 40, y / 90);
      if (next() > 0.12 + thick * 0.66) continue;
      const rows = next() < 0.12 ? CLOVER : TUFTS;
      stamp(rows[Math.floor(next() * rows.length)], Math.floor(x + next() * 17), Math.floor(y + next() * 13), BLADES, onGrass);
    }
  }

  // Tilled earth: ridges from left to right, lighter on their upper side.
  for (const [left, top, wide, tall] of layout.fields) {
    for (let y = top - 6; y < top + tall + 6; y += 1) {
      for (let x = left - 6; x < left + wide + 6; x += 1) {
        const edge = Math.min(x - left, y - top, left + wide - x, top + tall - y) + (middle(x / 11, y / 11) - 0.5) * 11;
        if (edge < 0) continue;
        const wave = Math.cos((((y - top + (fine(x / 13, y / 40) - 0.5) * 6) % 48) / 48 - 0.32) * Math.PI * 2);
        const light = 0.44 + wave * 0.27 + (fine(x / 4, y / 3) - 0.5) * 0.36;
        pixels[y * width + x] = color(edge < 2 ? ramps.soil[0] : ramps.soil[Math.max(0, Math.min(5, Math.floor(light * 6)))]);
      }
    }
  }

  // Paths: flat stones that lie close together in the middle and loose at the edges.
  const [cellX, cellY] = [31, 22];
  const siteOf = (i, j) => {
    const own = random(Math.imul(i + 911, 73856093) ^ Math.imul(j + 357, 19349663) ^ seed);
    return [(i + 0.12 + own() * 0.76) * cellX, (j + 0.12 + own() * 0.76) * cellY, own()];
  };
  const sites = new Map();
  const site = (i, j) => {
    const key = j * 4096 + i;
    if (!sites.has(key)) sites.set(key, siteOf(i, j));
    return sites.get(key);
  };
  const stoneAt = (x, y) => {
    const [i, j] = [Math.floor(x / cellX), Math.floor(y / cellY)];
    let [first, second, own] = [1e9, 1e9, null];
    for (let v = j - 1; v <= j + 1; v += 1) {
      for (let u = i - 1; u <= i + 1; u += 1) {
        const candidate = site(u, v);
        const distance = Math.hypot(x - candidate[0], (y - candidate[1]) * 1.35);
        if (distance < first) [first, second, own] = [distance, first, candidate];
        else if (distance < second) second = distance;
      }
    }
    return [second - first, own];
  };
  for (let y = 0, pixel = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1, pixel += 1) {
      if (path[pixel] < -10) continue;
      const [gap, [sx, sy, shade]] = stoneAt(x, y);
      const [cx, cy] = [Math.max(0, Math.min(width - 1, Math.round(sx))), Math.max(0, Math.min(height - 1, Math.round(sy)))];
      const loose = path[cy * width + cx];
      if (loose > -2 + shade * 6 && gap > 3.4) {
        const lit = gap < 6.4 ? stoneAt(x + 1.5, y + 1.5)[0] - gap : 0;
        const speck = fine(x / 3, y / 2.4) > 0.8;
        pixels[pixel] = color(lit > 0.6 ? STONE_LIGHT : lit < -0.6 ? STONE_DARK : STONES[Math.max(0, Math.floor(shade * 3.99) - (speck ? 1 : 0))]);
      } else if (path[pixel] > 3 + (fine(x / 7, y / 7) - 0.5) * 18) {
        pixels[pixel] = color(gap < 3.4 && loose > 2 ? GAP : fine(x / 4 + 9, y / 4) > 0.66 ? STONES[0] : SAND);
      } else if (loose > -2 + shade * 6 && gap > 1.6) {
        pixels[pixel] = color(BLADES.d);
      }
    }
  }

  // The river, with a bank of earth below the grass on its upper side. surface marks where the water itself shows.
  const surface = new Uint8Array(width * height);
  for (let y = 0, pixel = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1, pixel += 1) {
      const deep = water[pixel];
      if (deep <= 0) continue;
      const wall = 13 + fine(x / 9, 3) * 6;
      let up = 1;
      while (up <= wall + 2 && y - up >= 0 && water[pixel - up * width] > 0) up += 1;
      const near = (step) => (x + step < 0 || x + step >= width ? false : water[pixel + step] <= 0);
      if (up <= wall && y - up >= 0) {
        const down = up / wall + (fine(x / 5, y / 3) - 0.5) * 0.5;
        pixels[pixel] = color(up <= 2 ? BANK[1] : down < 0.4 ? BANK[3] : down < 0.75 ? BANK[2] : down < 0.95 ? BANK[1] : BANK[0]);
      } else if (near(-1) || near(1) || near(-2) || near(2)) {
        pixels[pixel] = color(BANK[1]);
      } else {
        surface[pixel] = 1;
        const foam = deep + (fine(x / 8, y / 8) - 0.5) * 5;
        const flow = middle(x / 30, y / 74) * 0.6 + fine(x / 11, y / 26) * 0.4;
        const shade = deep > 52 ? 0 : deep > 22 ? 1 : 2;
        const calm = Math.max(1, Math.min(3, 3 - shade + (flow > 0.6 ? 1 : 0) - (flow < 0.36 ? 1 : 0)));
        pixels[pixel] = color(up <= wall + 2 && y - up >= 0 ? RIVER[5] : foam < 7 && foam > 4.4 ? RIVER[5] : foam < 10 ? RIVER[4] : RIVER[calm]);
      }
    }
  }
  const inWater = (x, y, wide) => [x, x + wide - 1].every((px) => water[y * width + px] > 14);
  const ripples = [['..lll....', 'll...ll..', '.......ll'], ['.llll.', 'l....l'], ['...llll..', '.ll....l.', 'l........'], ['wwl', '..w'], ['.lwwl.']];
  for (let count = 0; count < (width * height) / 5200; count += 1) {
    stamp(ripples[Math.floor(next() * ripples.length)], Math.floor(next() * width), Math.floor(next() * height), { l: RIVER[4], w: RIVER[6] }, inWater);
  }

  // Grass leans over the edges of the paths, the fields and the river.
  const overhang = [['l.l..', 'mlm.l', 'dmdmd', '.d.d.'], ['.l.l.l', 'lmmlm.', '.dmdmd'], ['l..l', 'mlm.', 'dmdm', 'd..d']];
  for (let y = 6; y < height - 8; y += 5) {
    for (let x = 6; x < width - 8; x += 6) {
      const pixel = y * width + x;
      const beside = Math.abs(path[pixel]) < 4 ? 0.34 : water[pixel] > -5 && water[pixel] < 1 ? 0.6 : 0;
      if (beside && next() < beside && water[pixel] < 2) stamp(overhang[Math.floor(next() * 3)], x + Math.floor(next() * 5), y + Math.floor(next() * 4), BLADES);
    }
  }
  for (const [left, top, wide, tall] of layout.fields) {
    for (let step = 0; step < 2 * (wide + tall); step += 7) {
      const along = step < wide * 2 ? [left + (step % wide), step < wide ? top : top + tall] : [(step - wide * 2) < tall ? left : left + wide, top + ((step - wide * 2) % tall)];
      if (next() < 0.7) stamp(overhang[Math.floor(next() * 3)], Math.floor(along[0] - 3 + next() * 4), Math.floor(along[1] - 3 + next() * 4), BLADES);
    }
  }

  // Small flowers: dense in the meadows, and here and there everywhere else.
  const blooms = [
    ['..aa...', '.aaaa..', 'aaccaa.', 'aaccab.', '.abbb..', '..bs...', '.m.s.m.', '..msm..'],
    ['.aa.aa.', '.aaaaa.', '..ccb..', '.abbab.', '.bb.bb.', '...s...', '.m.s.m.', '..msm..'],
    ['.aa..', 'acca.', 'accb.', '.bb..', '..s.m', '..sm.'],
    ['.a.a.', 'aacab', '.cbc.', '.b.b.', '..s..', 'm.s..', '.ms..'],
  ];
  const flower = (x, y, kind) => stamp(blooms[Math.floor(next() * blooms.length)], x, y, { a: PETALS[kind][0], b: PETALS[kind][1], c: PETALS[kind][2], s: BLADES.d, m: BLADES.m }, onGrass);
  const kinds = Object.keys(PETALS);
  for (let count = 0; count < (width * height) / 30000; count += 1) {
    const [x, y, kind] = [next() * width, next() * height, kinds[Math.floor(next() * next() * kinds.length)]];
    for (let index = 0; index < 1 + next() * 4; index += 1) flower(Math.floor(x + next() * 62), Math.floor(y + next() * 40), kind);
  }
  for (const [x, y, radiusX, radiusY, colors] of layout.meadows) {
    for (let count = 0; count < (radiusX * radiusY) / 210; count += 1) {
      const [turn, reach] = [next() * Math.PI * 2, Math.sqrt(next())];
      flower(Math.floor(x + Math.cos(turn) * reach * radiusX), Math.floor(y + Math.sin(turn) * reach * radiusY), colors[Math.floor(next() * colors.length)]);
    }
  }

  // Shadows use a second set of colours, so that nothing gets darker twice where they overlap.
  const lit = palette.length;
  const shaded = palette.map((hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
    return `#${[r * 0.68, g * 0.75, b * 0.86].map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;
  });
  palette.push(...shaded);
  if (palette.length > 256) throw new Error(`The ground has ${palette.length} colours, more than 256.`);
  for (const [cx, cy, radiusX, radiusY] of layout.shadows) {
    for (let y = Math.max(0, Math.floor(cy - radiusY * 1.2)); y < Math.min(height, cy + radiusY * 1.2); y += 1) {
      for (let x = Math.max(0, Math.floor(cx - radiusX * 1.2)); x < Math.min(width, cx + radiusX * 1.2); x += 1) {
        const pixel = y * width + x;
        const ragged = radiusX > 50 ? 0.34 : 0.16;
        if (pixels[pixel] < lit && Math.hypot((x - cx) / radiusX, (y - cy) / radiusY) + (fine(x / 7, y / 6) - 0.5) * ragged < 0.96) pixels[pixel] += lit;
      }
    }
  }
  return { width, height, pixels, palette, water, surface };
}
