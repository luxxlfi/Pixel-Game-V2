/**
 * Everything small that grows or lies around in nature. Bushes, ferns, grass, rocks, dead wood and mushrooms are pieces of the owner's
 * picture (scripts/world/art/nature.png). Flower beds, reeds and water lilies are not in that picture and are drawn here.
 */
import fs from 'node:fs';
import { piece } from './art.mjs';
import { saveGroup } from './atlas.mjs';
import { NATURE_LINE, Sprite, foliage, ramps, random, smooth, tuft } from './kit.mjs';

const UP = -Math.PI / 2;
const pinks = ['#5c1f3d', '#94345c', '#c75580', '#e883a2', '#f8b4c4', '#fde0e4'];
const whites = ['#4a5563', '#94a3a8', '#c3cdc6', '#e4e8dc', '#f7f7ee', '#ffffff'];
const mushroomBrowns = ['#3e2620', '#634030', '#885b40', '#ab7a54', '#c99b70', '#e3bf96'];
const pick = (ramp, index) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(index)))];

// The dark tones that part() has drawn lines with.
const lines = new Set();

/** Draws something with a line around it on top of what is there, so that it stays apart from what lies behind. */
function part(sprite, line, paint) {
  lines.add(line);
  const layer = new Sprite(sprite.width, sprite.height);
  paint(layer);
  layer.outline(line);
  sprite.draw(layer, 0, 0);
}

const isDark = (color) => {
  const value = parseInt(color.slice(1), 16);
  return lines.has(color) || (value >> 16) * 0.3 + ((value >> 8) & 255) * 0.59 + (value & 255) * 0.11 < 64;
};

/** The line around the whole sprite. Where a part already ends in its own dark line, that line is used, so it never gets two pixels thick. */
function finish(sprite, line = NATURE_LINE) {
  const [edge, free] = [[], []];
  const open = (x, y) => !sprite.has(x - 1, y) || !sprite.has(x + 1, y) || !sprite.has(x, y - 1) || !sprite.has(x, y + 1);
  for (let y = 0; y < sprite.height; y += 1) {
    for (let x = 0; x < sprite.width; x += 1) {
      if (sprite.has(x, y)) {
        if (isDark(sprite.get(x, y)) && open(x, y)) edge.push([x, y]);
      } else if ([[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([px, py]) => sprite.has(px, py) && !isDark(sprite.get(px, py)))) free.push([x, y]);
    }
  }
  for (const [x, y] of [...edge, ...free]) sprite.set(x, y, line);
}

/** One leaf along the points, with a dark rim, a light side towards the sun and a rib. shade: tone of the dark side. */
function leaf(sprite, points, width, { ramp = ramps.leaf, shade = 3, rib = width >= 5, full = 0.5 } = {}) {
  const path = smooth(points);
  // full: where the leaf is widest, from 0 (at the stem) to 1.
  const bend = Math.log(0.5) / Math.log(full);
  const shape = (t) => width * Math.sin(Math.PI * (0.1 + 0.9 * t ** bend));
  sprite.stroke(points, (t) => shape(t) + 2.1 - t * 0.9, pick(ramp, Math.max(shade > 2.5 ? 1 : 0, shade - 2.6)));
  sprite.stroke(points, shape, (x, y, along, across) => {
    const [, , dx, dy] = path[Math.round(along * (path.length - 1))];
    const lit = across * (dy - dx) > 0;
    if (rib && Math.abs(across) < 0.24 && along > 0.08 && along < 0.86) return pick(ramp, shade - 1);
    return pick(ramp, shade + (lit ? 1 : 0) + (along > 0.45 && lit ? 1 : 0) - (along < 0.22 ? 1 : 0));
  });
}

/** A blade of grass from the root, leaning and bending over at the end. */
function blade(sprite, x, y, height, lean, width, { ramp = ramps.leaf, shade = 3 } = {}) {
  const droop = Math.max(0, Math.abs(lean) / height - 0.45) * 0.45;
  const points = [[x, y], [x + lean * 0.2, y - height * 0.45], [x + lean * 0.58, y - height * 0.82], [x + lean, y - height * (1 - droop)]];
  leaf(sprite, points, width, { ramp, shade, rib: false, full: 0.32 });
}

/** Grass in front of the spot where something meets the ground. */
function tufts(sprite, left, right, y, { seed = 1, height = 8, step = 8 } = {}) {
  const next = random(seed);
  for (let x = left; x <= right; x += step) tuft(sprite, x + next() * 4 - 2, y - next() * 2, { seed: seed + Math.round(x), height, spread: step + 3, blades: 6 });
}

/** An open flower with round petals. The petals towards the light are lighter. */
function flower(sprite, x, y, radius, ramp, { petals = 5, heart = ramps.yellow, core = 1, turn = UP, flat = 0.9 } = {}) {
  part(sprite, ramp[0], (layer) => {
    for (let index = 0; index < petals; index += 1) {
      const angle = turn + (index * Math.PI * 2) / petals;
      const [u, v] = [Math.cos(angle), Math.sin(angle)];
      const size = radius * (petals > 6 ? 0.34 : 0.46);
      const shade = u + v < -0.5 ? 5 : u + v > 0.75 ? 3 : 4;
      layer.ellipse(x + u * radius * 0.6, y + v * radius * 0.6 * flat, size, size, (px, py, a, b) => pick(ramp, shade - (a + b > 0.75 ? 1 : 0)));
    }
    for (let index = 0; index < petals; index += 1) {
      const angle = turn + ((index + 0.5) * Math.PI * 2) / petals;
      layer.set(Math.floor(x + Math.cos(angle) * radius * 0.5), Math.floor(y + Math.sin(angle) * radius * 0.5 * flat), ramp[2]);
    }
    layer.ellipse(x, y, core + 0.6, core + 0.6, (px, py, a, b) => heart[a + b > 0.3 ? 2 : 4]);
  });
}

function tulip(sprite, x, y, radius, ramp) {
  part(sprite, ramp[0], (layer) => {
    layer.ellipse(x, y + 0.5, radius * 0.8, radius, (px, py, u, v) => (v < -0.45 ? null : pick(ramp, 3.4 - u * 1.2 - v * 0.6)));
    layer.polygon([[x - radius * 0.8, y], [x - radius * 0.75, y - radius], [x - radius * 0.1, y]], ramp[4]);
    layer.polygon([[x + radius * 0.8, y], [x + radius * 0.75, y - radius], [x + radius * 0.1, y]], ramp[2]);
    layer.polygon([[x - radius * 0.5, y + radius * 0.4], [x, y - radius * 1.1], [x + radius * 0.5, y + radius * 0.4]], (px, py, u) => ramp[u < 0.55 ? 4 : 3]);
    layer.set(Math.floor(x - radius * 0.3), Math.floor(y), ramp[5]);
  });
}

/** Leaves low at the ground with flowers above them. draw(sprite, x, y, next) paints one flower. */
function flowerBed(spots, draw, { seed, ramp = ramps.leaf }) {
  const [width, height] = [68, 52];
  const sprite = new Sprite(width, height);
  const next = random(seed);
  for (const [x, y] of spots) sprite.stroke([[34 + (x - 34) * 0.7, 44], [x, y]], 2, (px, py, along, across) => ramp[across < 0 ? 4 : 1]);
  foliage(sprite, [[24, 32, 13], [44, 32, 13], [15.5, 38, 9.5], [52.5, 38, 9.5]], { ramp, leaf: 6.5, seed, cover: 1.1 });
  for (const [x, y, dx, dy] of [[25, 40, -17, -5], [43, 40, 17, -5], [30, 41, -9, -9], [38, 41, 9, -9], [22, 42, -12, 6], [46, 42, 12, 6], [34, 40, -1, -10], [31, 41, -6, 9], [37, 41, 6, 9]]) {
    leaf(sprite, [[x, y], [x + dx * 0.5, y + dy * 0.5 - 2.5], [x + dx, y + dy]], 7, { ramp, shade: 3.4 - dx * 0.03 });
  }
  for (const [x, y] of [...spots].sort((a, b) => a[1] - b[1])) draw(sprite, x, y, next);
  finish(sprite);
  tufts(sprite, 9, width - 9, height - 1, { seed, height: 5, step: 7 });
  return sprite;
}

function reeds(seed, tails) {
  const sprite = new Sprite(58, 90);
  const next = random(seed);
  const root = (index, count) => 29 + ((index + 0.5) / count - 0.5) * 26;
  for (let index = 0; index < 11; index += 1) blade(sprite, root(index, 11), 86, 46 + next() * 26, (index - 5) * 2.7 + (next() - 0.5) * 5, 4.5, { shade: 2.4 });
  for (const [x, top, lean] of tails) {
    sprite.stroke([[x, 86], [x + lean * 0.4, (86 + top) / 2], [x + lean * 0.95, top + 12]], 2, (px, py, along, across) => ramps.leaf[across < 0 ? 5 : 2]);
    part(sprite, ramps.bark[0], (layer) => {
      layer.rect(x + lean - 0.5, top, 1, 9, ramps.dirt[2]);
      layer.stroke([[x + lean * 0.93, top + 22], [x + lean, top + 9]], 6.4, (px, py, along, across) => mushroomBrowns[across > 0.35 ? 3 : across > -0.3 ? 2 : 1]);
    });
  }
  for (let index = 0; index < 8; index += 1) blade(sprite, root(index, 8), 87, 26 + next() * 26, (index - 3.5) * 4 + (next() - 0.5) * 4, 4.8, { shade: 3.4 });
  finish(sprite);
  tufts(sprite, 14, 44, 88, { seed, height: 9, step: 7 });
  return sprite;
}

/** A round floating leaf with a cut in it. */
function lilyPad(sprite, x, y, radius, cut) {
  part(sprite, ramps.leaf[0], (layer) => layer.ellipse(x, y, radius, radius * 0.5, (px, py, u, v) => {
    const turn = Math.atan2(v, u);
    const off = Math.abs(Math.atan2(Math.sin(turn - cut), Math.cos(turn - cut)));
    const reach = Math.hypot(u, v);
    if (off < 0.26 && reach > 0.12) return null;
    if (reach > 0.8) return ramps.leaf[u + v < 0 ? 6 : 3];
    const vein = Math.abs(Math.sin((turn - cut) * 3.5)) < 0.2 && reach > 0.2;
    return pick(ramps.leaf, (vein ? 3 : 4.4) - (u + v) * 0.6);
  }));
}

function waterFlower(sprite, x, y, size) {
  part(sprite, pinks[0], (layer) => {
    for (const [dx, dy, shade] of [[-0.5, -0.75, 3], [0.5, -0.75, 2], [0, -1, 3], [-1, -0.3, 4], [1, -0.3, 2], [-0.6, 0.05, 5], [0.6, 0.05, 3], [0, 0.12, 4]]) {
      layer.stroke([[x, y], [x + dx * size * 0.55, y + dy * size * 0.45], [x + dx * size, y + dy * size]], (t) => size * 0.5 * Math.sin(Math.PI * (0.25 + 0.7 * t)), (px, py, along) => pick(pinks, shade - (along < 0.4 ? 1 : 0)));
    }
    layer.ellipse(x, y - size * 0.25, 1.6, 1.2, ramps.yellow[4]);
  });
}

function lilies(pads, flowers = []) {
  const sprite = new Sprite(48, 26);
  for (const pad of pads) lilyPad(sprite, ...pad);
  for (const spot of flowers) waterFlower(sprite, ...spot);
  finish(sprite, ramps.water[0]);
  return sprite;
}

const cattailsLeft = [[24, 22, -9], [31, 6, 2], [37, 18, 11]];
const cattailsRight = [[22, 6, -6], [34, 20, 13]];

/** Half the width and the depth of what cannot be walked through. */
const solids = {
  'bush-1': [34, 20], 'bush-2': [38, 18], 'bush-3': [34, 21], 'bush-4': [34, 21], 'bush-5': [28, 16], 'bush-6': [32, 20],
  'rock-1': [22, 15], 'rock-2': [31, 16], 'rock-3': [34, 18], 'rock-4': [36, 20], 'rock-5': [46, 18], 'rock-6': [48, 22], 'rock-7': [54, 24],
  stump: [32, 20], 'log-hollow': [44, 20], 'log-branches': [48, 17], 'dead-tree': [16, 13],
};

const bed = {
  round: [[20, 13], [34, 8], [49, 12], [10, 24], [26, 22], [42, 20], [58, 24], [16, 37], [33, 33], [51, 36]],
  loose: [[14, 16], [27, 8], [41, 11], [54, 15], [9, 29], [21, 24], [34, 20], [47, 24], [59, 30], [19, 39], [32, 33], [46, 38]],
};

// What the owner's picture does not have.
const drawn = [
  ['flowers-pink', flowerBed(bed.round, (s, x, y, next) => flower(s, x, y, 7, pinks, { turn: next() * 6 }), { seed: 41 })],
  ['flowers-blue', flowerBed(bed.loose, (s, x, y, next) => flower(s, x, y, 6.2, ramps.blue, { turn: next() * 6 }), { seed: 42 })],
  ['flowers-purple', flowerBed(bed.loose, (s, x, y) => tulip(s, x, y, 6.2, ramps.purple), { seed: 43 })],
  ['flowers-yellow', flowerBed(bed.round, (s, x, y, next) => flower(s, x, y, 7.4, ramps.yellow, { petals: 9, heart: ramps.bark, core: 2, turn: next() * 6 }), { seed: 44 })],
  ['flowers-white', flowerBed(bed.loose, (s, x, y, next) => flower(s, x, y, 6.6, whites, { petals: 8, core: 1.5, turn: next() * 6 }), { seed: 45 })],
  ['flowers-red', flowerBed(bed.round, (s, x, y, next) => flower(s, x, y, 7, ramps.red, { petals: 4, heart: ramps.bark, core: 1.4, turn: next() * 6 }), { seed: 46 })],
  ['reeds-1', reeds(17, cattailsLeft)],
  ['reeds-2', reeds(23, cattailsRight)],
  ['lily-1', lilies([[33, 8, 11, -0.7], [13, 13, 12, 2.4], [33, 18, 13, 0.5]], [[21, 13, 8.5]])],
  ['lily-2', lilies([[14, 8, 12, 2.6], [36, 10, 10, -0.4], [23, 18, 13, 0.9]])],
];

const cutOut = Object.keys(JSON.parse(fs.readFileSync('scripts/world/art/nature.json', 'utf8'))).map((name) => [name, piece(name, 1, 'nature')]);
const floats = (name) => name.startsWith('lily');
saveGroup('plants', [...cutOut, ...drawn].map(([name, sprite]) => {
  const solid = solids[name];
  const half = solid ? solid[0] : sprite.width * 0.36;
  const depth = solid ? solid[1] * 0.55 : Math.max(3, sprite.width * 0.1);
  // The pieces of the picture stand in a patch of grass that reaches a little further down.
  const below = drawn.some(([own]) => own === name) ? 1 : Math.round(sprite.height * 0.12);
  return {
    name,
    sprite,
    foot: [Math.round(sprite.width / 2), sprite.height - below],
    solid: solid ? [[-solid[0], -solid[1], solid[0] * 2, solid[1]]] : [],
    shadow: floats(name) ? [] : [[Math.round(half * 0.14), -Math.round(depth * 0.7), Math.round(half * 1.08), Math.round(depth)]],
  };
}));
