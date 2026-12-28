import { piece } from './art.mjs';
import { noise, random, smooth } from './kit.mjs';
import { EDGE_IN, EDGE_OUT, HALF, ON_STONES, TILE, lightGrass, roadEdge, roadStones, tilledEarth } from './tiles.mjs';

/** One painted pixel of the ground pictures is this many pixels wide in the world. */
const DOT = 3;
const GRASS = '#6ea34d';
const LEAF = { d: '#4c6b3f', m: '#5e834c' };
export const RIVER = ['#1b5474', '#22668a', '#2b799c', '#3a8dac', '#5fabc0', '#94cfd6', '#d2efec'];
const BANK = ['#512720', '#6f2f25', '#864531', '#a06a44', '#b98852'];
const PETALS = { white: ['#fffaf0', '#dcd3c0', '#eab83c'], yellow: ['#f8d662', '#d09428', '#a94b16'], pink: ['#f4a9bd', '#cc6f8f', '#f8d662'], blue: ['#9ab8ec', '#5b7fcb', '#f8d662'], red: ['#e8604c', '#a8322c', '#f8d662'] };
/** Tufts of grass, from large to small, and which of them stand at the edge of the water and of a field. */
const TUFTS = Array.from({ length: 9 }, (_, index) => piece(`tuft-${index + 1}`));
const [LARGE, SMALL] = [[0, 1], [2, 3, 4, 5, 6, 7, 8]];
const CLODS = [3, 4, 5].map((index) => piece(`clod-${index}`));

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

  /** Draws one of the supplied pictures, with its lowest row at y, if every corner of it is on an allowed spot. */
  function plant(sprite, x, y, allowed) {
    const [left, top] = [Math.round(x / DOT - sprite.width / 2), Math.round(y / DOT) - sprite.height];
    if (left < 1 || top < 1 || (left + sprite.width + 1) * DOT >= width || (top + sprite.height + 1) * DOT >= height) return;
    if (!allowed(left * DOT, (top + sprite.height) * DOT, sprite.width * DOT) || !allowed(left * DOT, top * DOT, sprite.width * DOT)) return;
    sprite.pixels.forEach((value, at) => {
      if (value >= 0) dot(left + (at % sprite.width), top + Math.floor(at / sprite.width), value);
    });
  }
  function dot(column, row, value) {
    const place = color(`#${value.toString(16).padStart(6, '0')}`);
    for (let y = row * DOT; y < Math.min(height, (row + 1) * DOT); y += 1) pixels.fill(place, y * width + column * DOT, y * width + Math.min(width, (column + 1) * DOT));
  }

  const water = depthOf(layout.water, { rough: 13 });
  const path = depthOf(layout.paths, { rough: 5 });
  const at = (x, y) => Math.max(0, Math.min(height - 1, Math.round(y))) * width + Math.max(0, Math.min(width - 1, Math.round(x)));

  // Grass, with lighter patches in it. A patch is made of blocks of two by two squares, so that it is wide enough everywhere.
  const [columns, rows] = [Math.ceil(width / DOT / TILE), Math.ceil(height / DOT / TILE)];
  const lighter = new Uint8Array(columns * rows);
  const sunny = (column, row) => broad(column / 4.2, row / 3.4) * 0.7 + middle(column / 1.7, row / 1.7) * 0.3 > 0.6;
  for (let row = 0; row < rows - 1; row += 1) {
    for (let column = 0; column < columns - 1; column += 1) {
      if (sunny(column, row)) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) lighter[(row + j) * columns + column + i] = 1;
    }
  }
  const isLighter = (column, row) => column < 0 || row < 0 || column >= columns || row >= rows || lighter[row * columns + column] === 1;
  // Tilled earth covers squares of 8 painted pixels, half a cell of the map.
  const side = HALF * DOT;
  const isTilled = (column, row) => layout.fields.some(([left, top, wide, tall]) => (column + 0.5) * side > left && (column + 0.5) * side < left + wide && (row + 0.5) * side > top && (row + 0.5) * side < top + tall);
  // Roads. Lonely bumps and dents at their edge are smoothed away, so that the grass along them has something to follow.
  const [across, down] = [Math.ceil(width / DOT), Math.ceil(height / DOT)];
  const depthAt = (x, y) => path[at((x + 0.5) * DOT, (y + 0.5) * DOT)];
  const isRoad = Uint8Array.from({ length: across * down }, (_, index) => {
    const [x, y] = [index % across, Math.floor(index / across)];
    if (Math.abs(depthAt(x, y)) > 12) return depthAt(x, y) > 0 ? 1 : 0;
    let inside = 0;
    for (let v = -2; v <= 2; v += 1) for (let u = -2; u <= 2; u += 1) if (depthAt(x + u, y + v) > 0) inside += 1;
    return inside > 12 ? 1 : 0;
  });
  const onRoad = (x, y) => isRoad[Math.max(0, Math.min(down - 1, y)) * across + Math.max(0, Math.min(across - 1, x))] === 1;
  /** Colour of a spot on a road or in the grass along it, or -1. */
  function pavedRoad(x, y) {
    const here = onRoad(x, y);
    const stones = here ? roadStones(x, y) : -1;
    if (Math.abs(depthAt(x, y)) > 30) return stones;
    // The edge lies where the road gets less deep: above, below, or beside this spot.
    const [right, below] = [depthAt(x + 4, y) - depthAt(x - 4, y), depthAt(x, y + 4) - depthAt(x, y - 4)];
    const flat = Math.abs(below) >= Math.abs(right);
    const [stepX, stepY] = flat ? [0, below > 0 ? 1 : -1] : [right > 0 ? 1 : -1, 0];
    const way = here ? -1 : 1;
    let far = 1;
    const most = here ? EDGE_IN : EDGE_OUT;
    while (far <= most && onRoad(x + stepX * way * far, y + stepY * way * far) === here) far += 1;
    if (far > most) return stones;
    const edge = roadEdge(flat ? (stepY > 0 ? 'top' : 'bottom') : stepX > 0 ? 'left' : 'right', flat ? x : y, here ? EDGE_OUT + far - 1 : EDGE_OUT - far);
    return edge === ON_STONES ? roadStones(x, y) : edge < 0 ? stones : edge;
  }
  pixels.fill(color(GRASS));
  for (let row = 0; row * DOT < height; row += 1) {
    for (let column = 0; column * DOT < width; column += 1) {
      const layers = [lightGrass(column, row, isLighter), tilledEarth(column, row, isTilled), pavedRoad(column, row)];
      for (const value of layers) if (value >= 0) dot(column, row, value);
    }
  }

  const onGrass = (x, y, wide) => [x, x + wide / 2, x + wide - 1].every((px) => water[at(px, y)] < -3 && path[at(px, y)] < -20 && !isTilled(Math.floor(px / side), Math.floor(y / side)));
  const pick = (list) => list[Math.floor(next() * list.length)];
  for (let y = 40; y < height; y += 46) {
    for (let x = 30; x < width; x += 58) {
      const thick = middle(x / 210 + 40, y / 170);
      if (next() < 0.1 + thick * 0.62) plant(TUFTS[pick(next() < 0.16 ? LARGE : SMALL)], x + (next() - 0.5) * 56, y + (next() - 0.5) * 44, onGrass);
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

  // Tufts along the water, and loose earth beside the fields.
  for (let y = 60; y < height - 8; y += 16) {
    for (let x = 30; x < width - 30; x += 22) {
      if (water[at(x, y)] > -20 && water[at(x, y)] < -4 && next() < 0.4) plant(TUFTS[pick(next() < 0.3 ? LARGE : SMALL)], x, y, (px, py, wide) => [px + 6, px + wide - 6].every((spot) => water[at(spot, py)] < 2 && path[at(spot, py)] < -20));
    }
  }
  for (const [left, top, wide, tall] of layout.fields) {
    for (const [x, y] of [[left - 26, top + tall * 0.3], [left + wide + 30, top + tall * 0.72], [left + wide * 0.24, top + tall + 40]]) plant(pick(CLODS), x, y, onGrass);
  }

  // Small flowers: dense in the meadows, and here and there everywhere else.
  const blooms = [
    ['..aa...', '.aaaa..', 'aaccaa.', 'aaccab.', '.abbb..', '..bs...', '.m.s.m.', '..msm..'],
    ['.aa.aa.', '.aaaaa.', '..ccb..', '.abbab.', '.bb.bb.', '...s...', '.m.s.m.', '..msm..'],
    ['.aa..', 'acca.', 'accb.', '.bb..', '..s.m', '..sm.'],
    ['.a.a.', 'aacab', '.cbc.', '.b.b.', '..s..', 'm.s..', '.ms..'],
  ];
  const flower = (x, y, kind) => stamp(blooms[Math.floor(next() * blooms.length)], x, y, { a: PETALS[kind][0], b: PETALS[kind][1], c: PETALS[kind][2], s: LEAF.d, m: LEAF.m }, onGrass);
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
