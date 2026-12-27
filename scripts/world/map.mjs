// Builds the map of the village: the ground as pictures, and a list of everything that stands on it. Run it after the
// scripts that draw the sprites: node scripts/world/map.mjs
import fs from 'node:fs';
import { savePng } from '../png.mjs';
import { paintGround } from './ground.mjs';
import { random, smooth } from './kit.mjs';
import * as village from './village.mjs';

const FOLDER = 'assets/world';
const { CELL, COLUMNS, ROWS } = village;
const [WIDTH, HEIGHT] = [COLUMNS * CELL, ROWS * CELL];
const [CHUNK_WIDTH, CHUNK_HEIGHT] = [WIDTH / 3, HEIGHT / 3];
/** Size of the squares in which the map remembers where nobody can walk. */
const STEP = 8;
const sprites = Object.assign({}, ...['trees', 'plants', 'cabin', 'cottage', 'farm', 'garden', 'river'].map((group) => JSON.parse(fs.readFileSync(`${FOLDER}/${group}.json`, 'utf8'))));
const next = random(2024);
const pixels = (values) => values.map((value) => Math.round(value * CELL));

const things = [];
const place = (name, x, y) => {
  if (!sprites[name]) throw new Error(`There is no sprite called ${name}.`);
  things.push({ name, x: Math.round(x * CELL), y: Math.round(y * CELL), ...sprites[name] });
};
for (const [name, x, y] of [...village.things, ...village.fences, ...village.plantedCrops()]) place(name, x, y);

/** Distance in cells from a spot to the edge of a line, less than 0 inside it. */
const lines = [...village.paths, village.river].map(({ points, width }) => ({ points: smooth(points).filter((_, index) => index % 2 === 0), width, river: points === village.river.points }));
const beside = (x, y, river) => Math.min(...lines.filter((line) => line.river === river).map(({ points, width }) => Math.min(...points.map(([px, py]) => Math.hypot(px - x, py - y))) - width / 2));
/** Whether something with this radius (in cells) fits here without standing on a path, in the water, in a field or against something else. */
function free(x, y, radius) {
  if (beside(x, y, false) < radius || beside(x, y, true) < radius) return false;
  if (village.fields.some(([left, top, width, height]) => x > left - radius && x < left + width + radius && y > top - radius && y < top + height + radius)) return false;
  return things.every((thing) => {
    const [dx, dy] = [x * CELL - thing.x, y * CELL - thing.y];
    if (!thing.solid.length) return Math.hypot(dx, dy * 1.4) > (radius + 0.35) * CELL;
    return thing.solid.every(([left, top, width, height]) => dx < left - radius * CELL || dx > left + width + radius * CELL || dy < top - radius * CELL || dy > top + height + radius * CELL);
  });
}

// The forest around the village: left, top, width, height and the distance between the trees.
const woods = [[-0.4, 1.6, 65, 3.4, 2.5], [-0.6, 5, 2.4, 43, 2.5], [62.6, 5, 2.2, 43, 2.5], [-0.4, 48.4, 65, 3.4, 2.3], [2, 5, 4, 6.5, 2.7], [15.6, 5.4, 1.6, 4.4, 2.4], [30, 5, 7, 2, 2.8], [47.8, 4.6, 5, 2.6, 2.8]];
const kinds = ['oak', 'oak', 'oak-2', 'oak-2', 'elm', 'elm', 'elm-2', 'fir', 'fir', 'fir-2', 'maple', 'blue', 'old', 'blossom'];
let last = '';
for (const [left, top, width, height, distance] of woods) {
  for (let y = top; y < top + height; y += distance * 0.72) {
    for (let x = left; x < left + width; x += distance) {
      const spot = [x + (next() - 0.5) * distance * 0.7, y + (next() - 0.5) * distance * 0.5];
      // Trees behind the cabin would not be seen.
      if (!free(...spot, 0.95) || (spot[1] > 3.2 && spot[1] < 14 && spot[0] > 18.4 && spot[0] < 28.6)) continue;
      const choice = kinds.filter((kind) => kind !== last);
      last = choice[Math.floor(next() * choice.length)];
      place(last, ...spot);
    }
  }
}

// Plants below the trees and in the open.
const shade = ['fern-1', 'fern-2', 'fern-3', 'leafy-1', 'leafy-2', 'leafy-3', 'mushrooms-brown', 'mushrooms-red-small', 'sprout-2', 'twigs', 'bush-1', 'bush-2'];
const open = ['grass-tall', 'grass-blue', 'grass-buds', 'leafy-1', 'leafy-3', 'sprout-1', 'sprout-2', 'sprout-3', 'flowers-pink', 'flowers-blue', 'flowers-yellow', 'flowers-white', 'flowers-purple', 'flowers-red', 'lavender', 'pebbles-1', 'pebbles-2', 'bush-5', 'bush-6'];
const trees = things.filter((thing) => thing.frames[0][3] > 230 && thing.frames[0][2] < 260);
for (let attempt = 0; attempt < 1500; attempt += 1) {
  const [x, y] = [0.6 + next() * (COLUMNS - 1.2), 2 + next() * (ROWS - 2.4)];
  const wooded = trees.some((tree) => Math.hypot(tree.x / CELL - x, tree.y / CELL - y) < 2.2);
  if (attempt % 3 && !wooded) continue;
  // Not where a building hides it, and not in the way of the animals.
  if (things.some((thing) => thing.frames[0][2] > 240 && y < thing.y / CELL && y > (thing.y - thing.frames[0][3]) / CELL && Math.abs(x - thing.x / CELL) < thing.frames[0][2] / CELL / 2)) continue;
  if (village.animals.some(([kind, left, top, width, height]) => !['rabbit', 'dog', 'duck'].includes(kind) && x > left - 1 && x < left + width + 1 && y > top - 1 && y < top + height + 1)) continue;
  if (Math.hypot(x - village.start.x, y - village.start.y) < 1.6 || !free(x, y, 0.62)) continue;
  const choice = wooded ? shade : open;
  place(choice[Math.floor(next() * choice.length)], x, y);
}

// The bridge: its back edge is where it is sorted, the railing in front has its own place.
const [bridgeX, bridgeMiddle] = pixels([village.bridge.x, village.bridge.y]);
const { length, depth, rise } = sprites.bridge;
const bridge = { x: bridgeX, top: bridgeMiddle - depth / 2, length, depth, rise };
place('bridge', bridge.x / CELL, bridge.top / CELL);
place('bridge-front', bridge.x / CELL, (bridge.top + depth) / CELL);
const onBridge = (x, y) => Math.abs(x - bridge.x) <= length / 2 && y > bridge.top + 8 && y < bridge.top + depth - 6;

const scaled = ({ points, width }) => ({ points: points.map(pixels), width: width * CELL });
const ground = paintGround(WIDTH, HEIGHT, {
  river: scaled(village.river),
  paths: village.paths.map(scaled),
  fields: village.fields.map(pixels),
  meadows: village.meadows.map(([x, y, radiusX, radiusY, colors]) => [...pixels([x, y, radiusX, radiusY]), colors]),
  shadows: [...things.flatMap((thing) => thing.shadow.map(([x, y, radiusX, radiusY]) => [thing.x + x, thing.y + y, radiusX, radiusY])), [bridge.x, bridge.top + depth + 34, length * 0.36, 26]],
}, 11);
for (let index = 0; index < 9; index += 1) {
  const [left, top] = [(index % 3) * CHUNK_WIDTH, Math.floor(index / 3) * CHUNK_HEIGHT];
  const data = Buffer.alloc(CHUNK_WIDTH * CHUNK_HEIGHT * 4);
  for (let y = 0; y < CHUNK_HEIGHT; y += 1) {
    for (let x = 0; x < CHUNK_WIDTH; x += 1) {
      const color = parseInt(ground.palette[ground.pixels[(top + y) * WIDTH + left + x]].slice(1), 16);
      data.writeUInt32BE(((color << 8) | 255) >>> 0, (y * CHUNK_WIDTH + x) * 4);
    }
  }
  savePng(`${FOLDER}/ground-${index}.png`, { width: CHUNK_WIDTH, height: CHUNK_HEIGHT, data }, { small: true });
}

// Where nobody can walk: water, the edge of the map, and the foot of everything solid.
const walls = [
  ...things.flatMap((thing) => thing.solid.map(([x, y, width, height]) => [thing.x + x, thing.y + y, width, height])),
  [bridge.x - length / 2, bridge.top - 4, length, 12], [bridge.x - length / 2, bridge.top + depth - 6, length, 12],
];
const solid = [];
for (let y = STEP / 2; y < HEIGHT; y += STEP) {
  const row = [];
  for (let x = STEP / 2; x < WIDTH; x += STEP) {
    const edge = x < 28 || y < 100 || x > WIDTH - 28 || y > HEIGHT - 14;
    const wet = ground.water[y * WIDTH + x] > 0 && !onBridge(x, y);
    row.push(edge || wet || walls.some(([left, top, width, height]) => x + STEP / 2 > left && x - STEP / 2 < left + width && y + STEP / 2 > top && y - STEP / 2 < top + height) ? 1 : 0);
  }
  solid.push(row.join('').replace(/..../g, (bits) => parseInt(bits, 2).toString(16)));
}

const glints = [];
while (glints.length < 90) {
  const [x, y] = [Math.floor(next() * WIDTH), Math.floor(next() * HEIGHT)];
  if (ground.water[y * WIDTH + x] > 18 && !onBridge(x, y + 20) && glints.every(([, px, py]) => Math.hypot(px - x, py - y) > 34)) glints.push([glints.length % 3 ? 'ripple' : 'glint', x, y]);
}

const lists = {
  things: things.sort((a, b) => a.y - b.y).map(({ name, x, y }) => [name, x, y]),
  floating: [...village.lilies.map(([name, x, y]) => [name, ...pixels([x, y])]), ...glints],
  animals: village.animals.map(([kind, ...area]) => [kind, ...pixels(area)]),
  butterflies: village.butterflies.map(([color, x, y]) => [color, ...pixels([x, y])]),
  solid,
};
const lead = { width: WIDTH, height: HEIGHT, start: pixels([village.start.x, village.start.y]), bridge, step: STEP };
fs.writeFileSync(`${FOLDER}/map.json`, `{\n${[
  ...Object.entries(lead).map(([key, value]) => `  "${key}": ${JSON.stringify(value)}`),
  ...Object.entries(lists).map(([key, list]) => `  "${key}": [\n${list.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]`),
].join(',\n')}\n}\n`);
