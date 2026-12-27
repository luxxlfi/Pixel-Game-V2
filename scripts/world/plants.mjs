/** Everything small that grows or lies around in nature: bushes, ferns, flowers, rocks, dead wood, mushrooms and water plants. */
import { saveGroup } from './atlas.mjs';
import { NATURE_LINE, Sprite, bark, foliage, noise, ramps, random, smooth, tuft } from './kit.mjs';

const UP = -Math.PI / 2;
const leafDeep = ['#132b2c', '#1f4a40', '#2b6349', '#3f7f54', '#5c9b61', '#82b574', '#abcd8c'];
const pinks = ['#5c1f3d', '#94345c', '#c75580', '#e883a2', '#f8b4c4', '#fde0e4'];
const whites = ['#4a5563', '#94a3a8', '#c3cdc6', '#e4e8dc', '#f7f7ee', '#ffffff'];
const woods = ['#5a3a26', '#7c5535', '#a27547', '#c0935d', '#d6ae76', '#e8c994'];
const mushroomBrowns = ['#3e2620', '#634030', '#885b40', '#ab7a54', '#c99b70', '#e3bf96'];
const fallen = ['#3b1d1a', '#5f3020', '#844526', '#a75f2e', '#c47d3b', '#dba052', '#ecc37a'];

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
function leaf(sprite, points, width, { ramp = ramps.leaf, shade = 3, rib = width >= 5, tip = null, full = 0.5 } = {}) {
  const path = smooth(points);
  // full: where the leaf is widest, from 0 (at the stem) to 1.
  const bend = Math.log(0.5) / Math.log(full);
  const shape = (t) => width * Math.sin(Math.PI * (0.1 + 0.9 * t ** bend));
  sprite.stroke(points, (t) => shape(t) + 2.1 - t * 0.9, pick(ramp, Math.max(shade > 2.5 ? 1 : 0, shade - 2.6)));
  sprite.stroke(points, shape, (x, y, along, across) => {
    const [, , dx, dy] = path[Math.round(along * (path.length - 1))];
    const lit = across * (dy - dx) > 0;
    if (tip && along > 0.72) return tip[lit ? 1 : 0];
    if (rib && Math.abs(across) < 0.24 && along > 0.08 && along < 0.86) return pick(ramp, shade - 1);
    return pick(ramp, shade + (lit ? 1 : 0) + (along > 0.45 && lit ? 1 : 0) - (along < 0.22 ? 1 : 0));
  });
}

/** A blade of grass from the root, leaning and bending over at the end. */
function blade(sprite, x, y, height, lean, width, { ramp = ramps.leaf, shade = 3, tip = null } = {}) {
  const droop = Math.max(0, Math.abs(lean) / height - 0.45) * 0.45;
  const points = [[x, y], [x + lean * 0.2, y - height * 0.45], [x + lean * 0.58, y - height * 0.82], [x + lean, y - height * (1 - droop)]];
  leaf(sprite, points, width, { ramp, shade, rib: false, tip, full: 0.32 });
}

/** Leaves around a middle, seen from slightly above. The ones at the back are drawn first, and the front ones hang towards us. */
function rosette(sprite, x, y, { count = 9, reach = 24, width = 8, ramp = ramps.leaf, shade = 3, seed = 1, lift = 0.75, droop = 0.35, full = 0.55, tip = null } = {}) {
  const next = random(seed);
  const leaves = Array.from({ length: count }, (_, index) => {
    const turn = (index / count) * Math.PI * 2 + (next() - 0.5) * 0.2 + UP;
    return { turn, size: 0.9 + next() * 0.2, depth: Math.sin(turn) };
  }).sort((a, b) => a.depth - b.depth);
  for (const { turn, size, depth } of leaves) {
    const out = Math.cos(turn) * reach * size;
    // Up and away at the back, flat at the sides, down at the front.
    const rise = depth < 0 ? -depth * reach * lift + reach * 0.12 : reach * 0.12 - depth * reach * 0.42;
    const points = [[x, y], [x + out * 0.5, y - rise * 0.6 - reach * 0.13], [x + out, y - rise * size + reach * droop * Math.abs(Math.cos(turn)) * 0.5]];
    leaf(sprite, points, width * size, { ramp, shade: shade + (depth > 0.2 ? 0.6 : depth < -0.5 ? -0.6 : 0), full, tip });
  }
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

/** A round bush. extras: flowers or berries, from blossoms() or berries(). */
function bush({ width, height, balls, seed, ramp, leafSize = 11, extras = null }) {
  // Leaves can stick out of the balls, so the canvas has some room around them.
  const [side, above] = [5, 6];
  const sprite = new Sprite(width + side * 2, height + above);
  const move = ([x, y, size]) => [x + side, y + above, size];
  foliage(sprite, balls.map(move), { ramp, leaf: leafSize, seed, cover: 1.15 });
  if (extras) extras.paint(sprite, extras.spots.map(move), random(seed + 50));
  finish(sprite);
  tufts(sprite, side + 13, side + width - 13, sprite.height - 1, { seed, height: 9, step: 7 });
  return sprite;
}

const blossoms = (spots, ramp, radius) => ({
  spots,
  paint: (sprite, places, next) => places.forEach(([x, y]) => flower(sprite, x, y, radius * (0.92 + next() * 0.16), ramp, { turn: UP + (next() - 0.5) * 0.8 })),
});

const berries = (spots) => ({
  spots,
  paint: (sprite, places) => {
    for (const [x, y] of places) {
      for (const [dx, dy] of [[-3.2, 0.5], [2.8, -0.6], [0.2, 4]]) {
        part(sprite, ramps.orange[0], (layer) => layer.ellipse(x + dx, y + dy, 2.9, 2.9, (px, py, u, v) => ramps.orange[u + v < -0.6 ? 5 : u + v > 0.55 ? 2 : 3]));
      }
    }
  },
});

/**
 * One stone, cut out of a block by flat planes. Every pixel shows the plane that lies closest to it, so the facets and their
 * edges fit together like on a real stone. x: middle, y: ground. block: 1 is a box, 2 is a ball.
 */
function stone(sprite, x, y, width, height, seed, { ramp = ramps.rock, cracks = 2, block = 1.35 } = {}) {
  const next = random(seed);
  const [mottle, wear] = [noise(seed + 1), noise(seed + 2)];
  const plane = (nx, ny, nz) => {
    const length = Math.hypot(nx, ny, nz);
    const n = [nx / length, ny / length, nz / length];
    const far = n.reduce((sum, value) => sum + Math.abs(value) ** block, 0) ** (1 / block) * (0.84 + next() * 0.1);
    return { n, far, light: 0.3 + 0.62 * Math.max(-0.35, (-0.5 * n[0] - 0.78 * n[1] + 0.32 * n[2]) / 0.98) };
  };
  const around = (angle, tilt, jitter = 0.25) => {
    const turn = angle + (next() - 0.5) * jitter * 2;
    return plane(Math.sin(turn), tilt + (next() - 0.5) * 0.25, Math.cos(turn));
  };
  const faces = [plane((next() - 0.5) * 0.3, -1, 0.62), ...[-1.15, -0.35, 0.45, 1.2].map((angle) => around(angle, -0.38 - next() * 0.4)), ...[-1.2, -0.4, 0.35, 1.1].map((angle) => around(angle, 0.05))];
  const rims = Array.from({ length: 7 }, (_, index) => {
    const turn = -Math.PI + ((index + (next() - 0.5) * 0.5) / 6) * Math.PI;
    return plane(Math.cos(turn), Math.sin(turn) - 0.14, 0);
  });
  const faceAt = (u, v) => {
    if (v > 0.97 - u * u * 0.18 || rims.some(({ n, far }) => n[0] * u + n[1] * v > far)) return null;
    let [best, depth] = [null, Infinity];
    for (const face of faces) {
      const z = (face.far - face.n[0] * u - face.n[1] * v) / face.n[2];
      if (z < depth) [best, depth] = [face, z];
    }
    return best;
  };
  const [cx, cy] = [x, y - height / 2];
  part(sprite, ramp[0], (layer) => {
    const [du, dv] = [2 / width, 2 / height];
    layer.rect(cx - width / 2, cy - height / 2, width, height, (px, py, a, b) => {
      const [u, v] = [a * 2 - 1, b * 2 - 1];
      const face = faceAt(u, v);
      if (!face) return null;
      // A crumbly surface: soft blotches, and small dents that follow them.
      const rough = mottle(px / 5, py / 4) - 0.5;
      let index = face.light * ramp.length + rough * 1.3 - Math.max(0, v - 0.45) * 1.6;
      const [below, right, above, left] = [faceAt(u, v + dv), faceAt(u + du, v), faceAt(u, v - dv), faceAt(u - du, v)];
      const worn = wear(px / 6, py / 6) > 0.3;
      if (worn && ((below && below.light < face.light - 0.02) || (right && right.light < face.light - 0.02))) index += 1.3;
      else if ((above && above.light > face.light + 0.08) || (left && left.light > face.light + 0.08)) index -= 1;
      if (!above || !left) index += 0.8;
      return pick(ramp, Math.max(1, Math.min(6, Math.floor(index))));
    });
    for (let index = 0; index < cracks; index += 1) {
      const from = [cx + (next() - 0.45) * width * 0.6, cy + (next() - 0.75) * height * 0.4];
      const points = [from];
      for (let step = 0; step < 3; step += 1) points.push([points[step][0] + (next() - 0.5) * width * 0.2, points[step][1] + height * (0.07 + next() * 0.09)]);
      const inside = (paint) => (px, py) => (layer.has(px, py) ? paint : null);
      layer.stroke(points.map(([px, py]) => [px + 1, py + 0.6]), 1, inside(ramp[5]));
      layer.stroke(points, 1.1, inside(ramp[1]));
    }
  });
}

/** Stones in a group, the ones at the back first, with grass and leaves at the foot. */
function rocks(width, height, stones, { seed, plants = [], front = 2 }) {
  const sprite = new Sprite(width, height);
  for (const [x, y, w, h, own, options] of stones.slice(0, stones.length - front)) stone(sprite, x, y, w, h, seed * 10 + own, options);
  for (const [x, y, options] of plants) rosette(sprite, x, y, { reach: 13, width: 6, count: 8, ...options });
  for (const [x, y, w, h, own, options] of stones.slice(stones.length - front)) stone(sprite, x, y, w, h, seed * 10 + own, options);
  finish(sprite);
  tufts(sprite, 10, width - 10, height - 1, { seed, height: 8, step: 9 });
  return sprite;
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

/** Bark along a lying log: long ridges, light at the top. */
function logPaint(seed, length, ramp = ramps.bark) {
  const [ridges, knots] = [noise(seed), noise(seed + 5)];
  return (x, y, v) => {
    const bend = (knots(x / 16, v * 1.5) - 0.5) * 1.4;
    const groove = ridges(x / 13 + 40, (v * 3.4 + bend) * 1.7 + 20);
    return pick(ramp, 3.4 - v * 2 + (groove < 0.33 ? -1.7 : groove > 0.66 ? 1 : 0) - (x / length) * 0.5);
  };
}

/** The sawn face of a log or stump: rings around a middle that is a little off. */
function ringsPaint(seed, cracks = []) {
  const wobble = noise(seed);
  return (x, y, u, v) => {
    const turn = Math.atan2(v + 0.1, u - 0.06);
    const reach = Math.hypot(u - 0.06, v + 0.1) + (wobble(Math.cos(turn) * 2 + 9, Math.sin(turn) * 2 + 9) - 0.5) * 0.16;
    if (cracks.some((crack) => Math.abs(Math.atan2(Math.sin(turn - crack), Math.cos(turn - crack))) < 0.05 / Math.max(0.2, reach) && reach > 0.3)) return woods[0];
    if (reach > 0.92) return woods[1];
    const ring = (reach * 5.2) % 1;
    return woods[ring < 0.24 ? 2 : u + v < -0.35 ? 5 : u + v > 0.75 ? 3 : 4];
  };
}

function stump() {
  const sprite = new Sprite(90, 74);
  const roots = [[-24, 40, -39, 66, 15], [24, 40, 38, 65, 15], [-10, 44, -19, 70, 14], [12, 44, 20, 70, 14], [0, 46, 1, 69, 12]];
  const grain = noise(12);
  roots.forEach(([x1, y1, x2, y2, w], index) => part(sprite, ramps.bark[0], (layer) => bark(layer, [[45 + x1, y1 - 14], [45 + x1 * 1.05, y1 + 8], [45 + x2, y2]], (t) => w * (1 - t * 0.62), { seed: 30 + index })));
  // The bark runs down from the edge of the cut, in ridges of different width.
  for (let x = 15; x < 75; x += 1) {
    const u = (x + 0.5 - 45) / 30;
    const top = 20 + Math.sqrt(1 - u * u) * 12;
    const bottom = 58 - Math.abs(u) * 6 + grain(x / 4, 3) * 5;
    for (let y = Math.floor(top); y < bottom; y += 1) {
      const ridge = grain(u * 9 + 30 + (grain(x / 9, y / 9 + 50) - 0.5) * 1.6, y / 26);
      sprite.set(x, y, pick(ramps.bark, 3.3 - u * 1.8 + (ridge < 0.34 ? -1.8 : ridge > 0.64 ? 1.1 : 0) - (y < top + 3 ? 1 : 0)));
    }
  }
  part(sprite, ramps.bark[0], (layer) => {
    layer.ellipse(45, 19, 31, 14.5, (x, y, u, v) => pick(ramps.bark, 5 - (u + v) * 1.2 - (Math.floor(Math.atan2(v, u) * 7) % 3 === 0 ? 1.5 : 0)));
    layer.ellipse(45, 18.5, 27.5, 12, ringsPaint(4, [0.5, 2.7, -1.2]));
  });
  finish(sprite);
  tufts(sprite, 8, 82, 73, { seed: 7, height: 9, step: 8 });
  rosette(sprite, 14, 69, { reach: 11, width: 5, count: 7, seed: 3 });
  rosette(sprite, 77, 70, { reach: 10, width: 5, count: 7, seed: 5 });
  return sprite;
}

/** The round body of a log that lies from left to right. */
function lyingLog(layer, left, right, middle, radius, seed) {
  const paint = logPaint(seed, right);
  const edge = noise(seed + 9);
  for (let y = Math.floor(middle - radius - 1); y <= middle + radius + 1; y += 1) {
    const v = (y + 0.5 - middle) / radius;
    if (Math.abs(v) > 1) continue;
    const end = right + Math.sqrt(1 - v * v) * radius * 0.34 + (edge(y / 3, 4) - 0.5) * 3;
    for (let x = left; x < end; x += 1) if (Math.abs(v) < 0.93 + edge(x / 7, 9) * 0.1) layer.set(x, y, paint(x, y, v));
  }
}

function moss(sprite, spots, ramp = ramps.leaf) {
  for (const [x, y, w, h] of spots) {
    const shape = noise(Math.round(x * 7 + y));
    sprite.ellipse(x, y, w, h, (px, py, u, v) => (sprite.has(px, py) && u * u + v * v < 0.45 + shape(px / 3, py / 3) * 0.6 ? ramp[v < -0.2 ? 5 : v > 0.5 ? 2 : shape(px / 2, py / 2 + 30) > 0.5 ? 4 : 3] : null));
  }
}

function hollowLog() {
  const sprite = new Sprite(106, 62);
  part(sprite, ramps.bark[0], (layer) => lyingLog(layer, 20, 92, 31, 25, 21));
  moss(sprite, [[53, 8, 14, 6], [62, 12, 7, 7], [75, 8, 9, 5]]);
  part(sprite, ramps.bark[0], (layer) => {
    layer.ellipse(20, 31, 14, 26, (x, y, u, v) => pick(ramps.bark, 4.6 - (u + v) * 1.1 - (Math.floor(Math.atan2(v, u) * 8) % 3 === 0 ? 1.2 : 0)));
    layer.ellipse(20.5, 31, 11.4, 22.6, (x, y, u, v) => woods[u + v < -0.6 ? 4 : u + v > 0.6 ? 2 : 3]);
    // The hollow: the lower right of its inside still catches some light.
    layer.ellipse(21, 31, 8.4, 18.4, (x, y, u, v) => (u * 0.8 + v > 0.8 ? ramps.bark[3] : u * 0.8 + v > 0.45 ? ramps.bark[2] : u * 0.8 + v > 0 ? ramps.bark[1] : '#171214'));
  });
  part(sprite, ramps.bark[0], (layer) => layer.ellipse(66, 31, 6, 5, (x, y, u, v) => (u * u + v * v < 0.3 ? ramps.bark[1] : ramps.bark[u + v < 0 ? 5 : 3])));
  finish(sprite);
  tufts(sprite, 14, 96, 61, { seed: 5, height: 9, step: 8 });
  rosette(sprite, 90, 57, { reach: 12, width: 5, count: 7, seed: 9 });
  return sprite;
}

function branchedLog() {
  const sprite = new Sprite(112, 66);
  const limb = (points, width, seed) => part(sprite, ramps.bark[0], (layer) => bark(layer, points, width, { seed }));
  const cut = (x, y, rx, ry) => part(sprite, ramps.bark[0], (layer) => layer.ellipse(x, y, rx, ry, (px, py, u, v) => woods[u * u + v * v < 0.25 ? 2 : u + v < 0 ? 5 : 4]));
  limb([[78, 32], [86, 16], [97, 8]], (t) => 12 - t * 4, 41);
  cut(98, 7.5, 5, 4);
  limb([[44, 30], [41, 16], [47, 8]], (t) => 12 - t * 4, 42);
  cut(47.5, 6.5, 5, 3.6);
  part(sprite, ramps.bark[0], (layer) => lyingLog(layer, 15, 97, 41, 18, 44));
  moss(sprite, [[60, 24, 13, 5], [66, 28, 5, 5]]);
  part(sprite, ramps.bark[0], (layer) => {
    layer.ellipse(15, 41, 10.5, 18.8, (x, y, u, v) => pick(ramps.bark, 4.4 - (u + v) * 1.1));
    layer.ellipse(15.3, 41, 8.4, 15.8, ringsPaint(8, [0.7, 3.5]));
  });
  limb([[69, 44], [77, 50], [82, 58]], (t) => 11 - t * 3, 45);
  cut(83, 59, 4.6, 4);
  finish(sprite);
  tufts(sprite, 10, 102, 65, { seed: 11, height: 8, step: 8 });
  rosette(sprite, 45, 62, { reach: 10, width: 5, count: 7, seed: 4 });
  return sprite;
}

function deadTree() {
  const sprite = new Sprite(88, 94);
  const limb = (points, from, to, seed) => part(sprite, ramps.bark[0], (layer) => bark(layer, points, (t) => from + (to - from) * t, { seed, contrast: 1.2 }));
  limb([[47, 46], [60, 40], [66, 28], [77, 23]], 10, 2.5, 51);
  limb([[65, 31], [68, 20], [64, 11]], 5, 2, 52);
  limb([[70, 26], [80, 31], [84, 39]], 4, 2, 53);
  limb([[40, 42], [26, 36], [17, 24], [6, 25]], 10, 2.5, 54);
  limb([[20, 28], [19, 16], [10, 9]], 6, 2, 55);
  limb([[19, 18], [26, 11], [25, 4]], 4, 2, 56);
  limb([[44, 30], [54, 18], [51, 5]], 7, 2, 57);
  part(sprite, ramps.bark[0], (layer) => {
    bark(layer, [[45, 87], [40, 68], [47, 52], [39, 36], [42, 22], [34, 11]], (t) => 23 - 19 * t ** 0.8 + 4 * (1 - t) ** 6, { seed: 65, contrast: 1.2 });
  });
  for (const [x, y, w, seed] of [[12, 86, 11, 61], [76, 86, 11, 62], [27, 90, 10, 63], [59, 91, 11, 64], [43, 91, 9, 66]]) {
    // The roots grow out of the trunk: only their lower half gets a line of its own.
    bark(sprite, [[44 + (x - 44) * 0.22, 66], [44 + (x - 44) * 0.45, 80], [x, y]], (t) => w * (1 - t * 0.7), { seed, contrast: 1.2 });
    sprite.stroke([[44 + (x - 44) * 0.22 + 4, 70], [44 + (x - 44) * 0.45 + 4, 82]], 1, ramps.bark[0]);
  }
  part(sprite, ramps.bark[0], (layer) => layer.ellipse(42, 62, 4.4, 6, (x, y, u, v) => (u * u + v * v < 0.5 ? ramps.bark[0] : ramps.bark[u + v < 0 ? 2 : 5])));
  finish(sprite);
  tufts(sprite, 12, 78, 93, { seed: 13, height: 9, step: 8 });
  return sprite;
}

function twigs() {
  const sprite = new Sprite(66, 44);
  const next = random(71);
  for (const [x1, y1, x2, y2, w] of [[8, 26, 57, 12, 7], [10, 11, 58, 29, 7], [20, 37, 40, 5, 6], [5, 35, 60, 21, 7.5], [14, 20, 50, 38, 7]]) {
    part(sprite, ramps.bark[0], (layer) => bark(layer, [[x1, y1], [(x1 + x2) / 2 + next() * 3, (y1 + y2) / 2 - next() * 3], [x2, y2]], () => w, { seed: Math.round(x1 * 3 + y2), contrast: 1.2 }));
    const end = x1 < x2 && y1 > y2 ? [x1, y1] : y2 > y1 ? [x2, y2] : [x1, y1];
    part(sprite, ramps.bark[0], (layer) => layer.ellipse(end[0], end[1], w * 0.42, w * 0.5, (x, y, u, v) => woods[u + v < 0.2 ? 5 : 3]));
  }
  finish(sprite);
  return sprite;
}

function leafPile() {
  const sprite = new Sprite(80, 52);
  const next = random(83);
  const count = 80;
  // A low heap: the leaves in the middle lie higher, and the lower ones lie in front.
  const leaves = Array.from({ length: count }, (_, index) => {
    const [turn, reach] = [index * 2.4, Math.sqrt((index + 0.5) / count)];
    const [u, v] = [Math.cos(turn) * reach, Math.sin(turn) * reach];
    return { u, v, x: 39 + u * 29, y: 36 + v * 10 - (1 - reach * reach) * 18 };
  }).sort((a, b) => a.y - b.y);
  sprite.ellipse(39, 32, 28, 14, fallen[1]);
  for (const { u, v, x, y } of leaves) {
    const turn = Math.atan2(v + 0.5, u) + (next() - 0.5) * 2.4;
    const [dx, dy] = [Math.cos(turn) * 6.5, Math.sin(turn) * 5];
    leaf(sprite, [[x - dx, y - dy], [x + dy * 0.15, y - 1], [x + dx, y + dy]], 8, { ramp: fallen, shade: 3.1 - u * 0.9 - (y - 30) * 0.06 + (next() - 0.5) * 1.4, full: 0.45 });
  }
  finish(sprite);
  return sprite;
}

/** One mushroom with its foot at x, y. dots: white spots on the cap. */
function mushroom(sprite, x, y, width, height, ramp, { dots = false, seed = 1 } = {}) {
  const next = random(seed);
  const [cap, stem] = [height * 0.58, width * 0.3];
  part(sprite, ramps.stone[0], (layer) => {
    layer.stroke([[x + 0.5, y - height * 0.6], [x, y - height * 0.3], [x, y - stem * 0.4]], (t) => stem * (1 + t * 0.35), (px, py, along, across) => pick(ramps.cream, 3.6 - across * 1.7 - (along < 0.35 ? 1.6 : 0)));
  });
  part(sprite, ramp[0], (layer) => {
    const [rx, bottom] = [width / 2, y - height + cap];
    // A dome with a flatter lower edge that shows a little of the underside.
    layer.ellipse(x, bottom - cap * 0.12, rx * 0.9, cap * 0.26, (px, py, u) => ramps.cream[u > 0.3 ? 0 : px % 2 ? 1 : 2]);
    layer.ellipse(x, bottom - cap * 0.28, rx, cap * 0.76, (px, py, u, v) => {
      if (v > 0.42 - u * u * 0.22) return null;
      return pick(ramp, 3.4 - u * 1.1 - v * 1.3 - (v > 0.12 - u * u * 0.2 ? 0.9 : 0));
    });
    if (!dots) {
      // Fine rings of scales instead of spots.
      for (const [u, v, w] of [[-0.5, -0.1, 0.2], [0.05, -0.32, 0.24], [0.5, -0.02, 0.16], [-0.12, 0.08, 0.18], [0.3, -0.6, 0.14]]) {
        layer.rect(x + (u - w / 2) * rx, bottom - cap * 0.28 + v * cap * 0.76, w * rx * 1.6, 1, (px, py) => (layer.has(px, py) ? ramp[u > 0.2 ? 1 : 2] : null));
      }
      return;
    }
    const spots = [[-0.45, -0.38, 1], [0.12, -0.62, 1], [0.52, -0.2, 0.8], [-0.05, -0.08, 1.05], [-0.76, 0.02, 0.6]];
    for (const [u, v, size] of spots.slice(0, width < 16 ? 3 : 5)) {
      const radius = Math.max(1, width * 0.075 * size * (0.9 + next() * 0.2));
      layer.ellipse(x + u * rx, bottom - cap * 0.28 + v * cap * 0.76, radius * 1.15, radius, (px, py, a, b) => (layer.has(px, py) ? whites[a + b > 0.6 ? 2 : 5] : null));
    }
  });
}

function mushrooms(width, height, list, ramp, { dots = false, seed = 1, step = 9 } = {}) {
  const sprite = new Sprite(width, height);
  list.forEach(([x, y, w, h], index) => mushroom(sprite, x, y, w, h, ramp, { dots, seed: seed + index }));
  finish(sprite);
  tufts(sprite, 8, width - 8, height - 1, { seed, height: 6, step });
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

/** A small plant: draw paints it on an empty sprite, the outline and a little grass follow. */
function plant(width, height, draw, { seed = 1, grass = true } = {}) {
  const sprite = new Sprite(width, height);
  draw(sprite, random(seed));
  finish(sprite);
  if (grass) tufts(sprite, width * 0.28, width * 0.72, height - 1, { seed, height: 7, step: 7 });
  return sprite;
}

/** A fan of long leaves that bow outwards. The long ones stand at the back, short ones cover the foot. one(points, size, shade, next) draws a leaf. */
function fan(x, y, { count, height, spread, seed, front = 5 }, one) {
  const next = random(seed);
  const leaves = Array.from({ length: count }, (_, index) => ({ side: ((index + 0.5) / count - 0.5) * 2, size: index % 2 ? 0.8 : 1, row: index % 2 }));
  for (let index = 0; index < front; index += 1) leaves.push({ side: ((index + 0.5) / front - 0.5) * 2, size: 0.5, row: 2 });
  leaves.sort((a, b) => a.row - b.row || Math.abs(a.side) - Math.abs(b.side));
  for (const { side, size, row } of leaves) {
    const turn = side * 1.45 + (next() - 0.5) * 0.12;
    const own = size * (0.92 + next() * 0.14);
    const at = (reach, bow) => [x + side * 3 + Math.sin(turn * bow) * reach * own * spread, y - Math.cos(turn * bow) * reach * own * height];
    one([[x + side * 3, y], at(0.45, 0.55), at(0.8, 0.8), at(1, 1.02)], own, 2.2 + row * 0.75, next);
  }
}

/** A leaf of a real fern: a stalk with small leaves on both sides that get shorter towards the tip. */
function frond(sprite, points, size, shade, ramp) {
  const path = smooth(points);
  const length = path.length / 2;
  part(sprite, ramp[0], (layer) => {
    for (let place = length * 0.2; place < length - 4; place += 4.2) {
      const [x, y, dx, dy] = path[Math.min(path.length - 1, Math.round(place * 2))];
      const reach = 2 + 8 * size * Math.sin(Math.PI * (0.3 + 0.68 * (place / length)));
      for (const side of [1, -1]) {
        const [ox, oy] = [(dx * 0.6 - dy * side) * reach, (dy * 0.6 + dx * side) * reach + reach * 0.15];
        layer.stroke([[x, y], [x + ox, y + oy]], (t) => 3 - t * 1.6, (px, py, along) => pick(ramp, shade + (ox + oy < 0 ? 1 : 0) + (along > 0.5 ? 0.6 : 0)));
      }
    }
    layer.stroke(points, (t) => 2 - t, pick(ramp, shade + 2.4));
  });
}

function lavender(sprite, next) {
  const stems = [[10, 24], [19, 14], [28, 17], [36, 5], [45, 15], [54, 11], [63, 23]];
  for (let index = 0; index < 9; index += 1) blade(sprite, 25 + index * 2.8, 56, 24 + next() * 12, (index - 4) * 6, 4.4, { shade: 2, ramp: ramps.leafBlue });
  for (const [x, top] of stems) {
    const root = 36 + (x - 36) * 0.35;
    sprite.stroke([[root, 56], [(root + x) / 2 - (36 - x) * 0.12, 40], [x, top + 8]], 1.8, (px, py, along, across) => ramps.leaf[across < 0 ? 5 : 2]);
  }
  for (const [x, top] of stems) {
    part(sprite, ramps.purple[0], (layer) => {
      for (let row = 0; row < 5; row += 1) {
        const [y, wide] = [top + 18 - row * 4.2, [2.6, 3, 2.7, 1.8, 0][row]];
        for (const side of wide ? [1, -1] : [0]) layer.ellipse(x + side * wide * 0.85, y, 2.5, 2.4, (px, py, u, v) => ramps.purple[side < 0 || !side ? (u + v < 0 ? 5 : 3) : (u + v < -0.3 ? 4 : 2)]);
        layer.set(Math.floor(x), Math.floor(y + 2), ramps.purple[1]);
      }
    });
  }
  for (let index = 0; index < 8; index += 1) blade(sprite, 25 + index * 3.2, 57, 15 + next() * 8, (index - 3.5) * 6.5, 4.6, { shade: 3 });
}

/** Broad leaves on stalks: [root x, root y, tip x, tip y, width, shade], the ones at the back first. */
function broadLeaves(sprite, leaves) {
  for (const [x0, y0, x, y, width, shade] of leaves) {
    const [mx, my] = [x0 + (x - x0) * 0.35, y0 + (y - y0) * 0.45 - 2];
    sprite.stroke([[x0, y0], [mx, my]], 1.8, ramps.leaf[2]);
    leaf(sprite, [[mx, my], [(mx + x) / 2, (my + y) / 2 - 1.5], [x, y]], width, { shade, full: 0.4 });
  }
}

const bushShape = [[24, 44, 17], [66, 44, 17], [45, 47, 18], [28, 27, 17], [62, 27, 17], [45, 21, 18]];
const tipColors = ['#a5632c', '#d99a45'];
const cattailsLeft = [[24, 22, -9], [31, 6, 2], [37, 18, 11]];
const cattailsRight = [[22, 6, -6], [34, 20, 13]];

const standing = [
  ['bush-1', bush({ width: 90, height: 72, seed: 3, ramp: ramps.leaf, balls: bushShape })],
  ['bush-2', bush({ width: 96, height: 66, seed: 8, ramp: leafDeep, balls: [[20, 42, 15], [73, 42, 15], [36, 44, 17], [60, 44, 17], [32, 26, 16], [64, 25, 16], [48, 21, 18]] })],
  ['bush-3', bush({ width: 92, height: 78, seed: 14, ramp: ramps.leaf, balls: [[24, 50, 17], [68, 50, 17], [46, 53, 18], [26, 32, 17], [66, 32, 17], [46, 22, 20]], extras: blossoms([[45, 12], [28, 23], [64, 22], [46, 31], [17, 40], [34, 46], [59, 43], [77, 41], [23, 58], [49, 60], [70, 58]], pinks, 6.4) })],
  ['bush-4', bush({ width: 90, height: 76, seed: 21, ramp: ramps.leafWillow, balls: [[24, 48, 17], [66, 48, 17], [45, 51, 18], [27, 31, 17], [63, 31, 17], [45, 22, 19]], extras: blossoms([[38, 12], [57, 15], [24, 27], [45, 29], [68, 31], [15, 44], [34, 46], [55, 44], [75, 49], [26, 60], [46, 60], [64, 60]], whites, 6.2) })],
  ['bush-5', bush({ width: 80, height: 62, seed: 27, ramp: leafDeep, leafSize: 9.5, balls: [[20, 40, 14], [60, 40, 14], [40, 42, 15], [29, 25, 15], [51, 25, 15], [40, 20, 15]], extras: blossoms([[40, 11], [25, 22], [55, 22], [40, 30], [16, 38], [64, 38], [30, 46], [50, 45]], whites, 5.6) })],
  ['bush-6', bush({ width: 86, height: 74, seed: 33, ramp: ramps.leafPine, balls: [[23, 47, 17], [63, 47, 17], [43, 50, 17], [26, 30, 17], [60, 30, 17], [43, 21, 18]], extras: berries([[41, 12], [26, 25], [60, 23], [45, 32], [17, 43], [34, 46], [57, 44], [70, 40], [26, 59], [48, 60], [66, 58]]) })],
  ['rock-1', rocks(58, 54, [[29, 51, 44, 48, 1]], { seed: 1, front: 1, plants: [[48, 48, { seed: 2, reach: 11 }]] })],
  ['rock-2', rocks(72, 60, [[34, 55, 42, 52, 2], [16, 57, 26, 24, 3], [56, 57, 25, 27, 4]], { seed: 2 })],
  ['rock-3', rocks(82, 72, [[54, 66, 42, 56, 5], [31, 67, 48, 64, 6], [60, 70, 26, 22, 7]], { seed: 3, front: 1, plants: [[11, 66, { seed: 6 }]] })],
  ['rock-4', rocks(94, 92, [[60, 86, 46, 72, 8], [36, 87, 50, 84, 9], [54, 90, 32, 38, 10], [23, 91, 20, 17, 11]], { seed: 4, plants: [[82, 84, { seed: 7 }], [14, 85, { seed: 8 }]] })],
  ['rock-5', rocks(104, 68, [[75, 62, 46, 58, 12], [40, 63, 58, 54, 13], [68, 66, 30, 27, 14], [18, 66, 24, 20, 15]], { seed: 5, plants: [[93, 61, { seed: 9 }]] })],
  ['rock-6', rocks(114, 104, [[84, 96, 46, 72, 16], [31, 96, 46, 66, 17], [58, 98, 50, 94, 18], [37, 101, 32, 36, 19], [77, 102, 30, 27, 20]], { seed: 6, plants: [[58, 97, { seed: 10 }], [102, 95, { seed: 11 }]] })],
  ['rock-7', rocks(124, 116, [[88, 106, 52, 86, 21], [36, 107, 50, 80, 22], [64, 108, 54, 108, 23], [100, 111, 34, 40, 24], [45, 113, 40, 45, 25], [78, 114, 27, 24, 26]], { seed: 7, front: 3, plants: [[14, 107, { seed: 12, reach: 15 }], [68, 108, { seed: 13 }]] })],
  ['stump', stump()],
  ['log-hollow', hollowLog()],
  ['log-branches', branchedLog()],
  ['dead-tree', deadTree()],
];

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

const small = [
  ['fern-1', plant(82, 68, (s) => fan(41, 64, { count: 13, height: 61, spread: 37, seed: 2, front: 4 }, (points, size, shade, next) => leaf(s, points, 7, { ramp: ramps.leafWillow, shade, full: 0.42, tip: next() > 0.45 ? tipColors : null })), { seed: 2 })],
  ['fern-2', plant(82, 68, (s) => fan(41, 64, { count: 11, height: 61, spread: 37, seed: 6 }, (points, size, shade) => leaf(s, points, 6 + size * 5.5, { shade, full: 0.5 })), { seed: 3 })],
  ['fern-3', plant(82, 68, (s) => fan(41, 64, { count: 9, height: 57, spread: 33, seed: 9, front: 2 }, (points, size, shade) => frond(s, points, size, shade + 0.4, ramps.leaf)), { seed: 4 })],
  ['grass-tall', plant(62, 58, (s, next) => {
    for (let index = 0; index < 11; index += 1) blade(s, 22 + index * 1.8, 55, 40 + next() * 14 - Math.abs(index - 5) * 2.4, (index - 5) * 4, 5, { shade: 2.4 });
    for (let index = 0; index < 9; index += 1) blade(s, 21 + index * 2.4, 56, 23 + next() * 15 - Math.abs(index - 4) * 1.6, (index - 4) * 4.7, 5, { shade: 3.4 });
  }, { seed: 5 })],
  ['grass-blue', plant(62, 54, (s, next) => {
    for (let index = 0; index < 10; index += 1) blade(s, 22 + index * 1.9, 51, 28 + next() * 12, (index - 4.5) * 4.4, 4.6, { shade: 2 });
    const heads = [[10, 21, 0], [21, 10, 1], [32, 7, 0], [44, 11, 1], [53, 21, 0], [27, 23, 1], [40, 24, 0]];
    for (const [x, y] of heads) s.stroke([[31 + (x - 31) * 0.4, 51], [x, y]], 1.6, ramps.leaf[4]);
    for (const [x, y, yellow] of heads) flower(s, x, y, yellow ? 5 : 5.6, yellow ? ramps.yellow : ramps.blue, { heart: yellow ? ramps.orange : ramps.yellow, core: 0.8 });
    for (let index = 0; index < 8; index += 1) blade(s, 22 + index * 2.6, 52, 15 + next() * 8, (index - 3.5) * 5.2, 4.8, { shade: 3 });
  }, { seed: 6 })],
  ['grass-buds', plant(60, 50, (s, next) => {
    for (let index = 0; index < 10; index += 1) blade(s, 21 + index * 1.9, 47, 26 + next() * 12, (index - 4.5) * 4.3, 4.8, { shade: 2, ramp: ramps.leafWillow });
    for (const [x, y] of [[10, 19], [19, 10], [30, 6], [41, 9], [50, 18]]) {
      s.stroke([[30 + (x - 30) * 0.35, 47], [30 + (x - 30) * 0.75, 28], [x, y]], 1.8, ramps.leafWillow[4]);
      part(s, ramps.cream[0], (layer) => leaf(layer, [[x - (x - 30) * 0.06, y + 5], [x, y], [x + (x - 30) * 0.06, y - 5]], 5.5, { ramp: ramps.cream, shade: 3.4, rib: false, full: 0.4 }));
    }
    for (let index = 0; index < 8; index += 1) blade(s, 21 + index * 2.5, 48, 16 + next() * 8, (index - 3.5) * 5, 5, { shade: 3, ramp: ramps.leafWillow });
  }, { seed: 7 })],
  ['lavender', plant(74, 60, lavender, { seed: 8 })],
  ['leafy-1', plant(58, 40, (s) => rosette(s, 29, 27, { count: 12, reach: 25, width: 9, seed: 21, lift: 0.85 }), { seed: 9 })],
  ['leafy-2', plant(58, 40, (s) => rosette(s, 29, 27, { count: 14, reach: 25, width: 7, seed: 23, ramp: ramps.leafBlue, lift: 0.88 }), { seed: 10 })],
  ['leafy-3', plant(58, 40, (s) => broadLeaves(s, [[29, 33, 31, 3, 12, 2.4], [28, 33, 14, 7, 12, 3], [30, 33, 46, 8, 12, 2.6], [27, 34, 4, 19, 12, 3.6], [31, 34, 54, 20, 12, 3], [28, 34, 13, 34, 11, 4], [30, 34, 46, 34, 11, 3.4], [29, 30, 28, 36, 11, 4]]), { seed: 11 })],
  ['sprout-1', plant(38, 26, (s) => rosette(s, 19, 18, { count: 9, reach: 16, width: 6, seed: 25 }), { seed: 12 })],
  ['sprout-2', plant(38, 26, (s, next) => {
    for (let index = 0; index < 9; index += 1) blade(s, 13 + index * 1.4, 23, 22 - Math.abs(index - 4) * 2.4 + next() * 3, (index - 4) * 2.8, 3.6, { shade: index % 2 ? 3.4 : 2.6, ramp: ramps.leafBlue });
  }, { seed: 13 })],
  ['sprout-3', plant(38, 26, (s) => broadLeaves(s, [[19, 23, 21, 3, 9, 2.8], [18, 23, 4, 11, 9.5, 3.6], [20, 23, 34, 12, 9.5, 3], [19, 22, 17, 23, 8, 4]]), { seed: 14 })],
  ['flowers-pink', flowerBed(bed.round, (s, x, y, next) => flower(s, x, y, 7, pinks, { turn: next() * 6 }), { seed: 41 })],
  ['flowers-blue', flowerBed(bed.loose, (s, x, y, next) => flower(s, x, y, 6.2, ramps.blue, { turn: next() * 6 }), { seed: 42 })],
  ['flowers-purple', flowerBed(bed.loose, (s, x, y) => tulip(s, x, y, 6.2, ramps.purple), { seed: 43 })],
  ['flowers-yellow', flowerBed(bed.round, (s, x, y, next) => flower(s, x, y, 7.4, ramps.yellow, { petals: 9, heart: ramps.bark, core: 2, turn: next() * 6 }), { seed: 44 })],
  ['flowers-white', flowerBed(bed.loose, (s, x, y, next) => flower(s, x, y, 6.6, whites, { petals: 8, core: 1.5, turn: next() * 6 }), { seed: 45 })],
  ['flowers-red', flowerBed(bed.round, (s, x, y, next) => flower(s, x, y, 7, ramps.red, { petals: 4, heart: ramps.bark, core: 1.4, turn: next() * 6 }), { seed: 46 })],
  ['pebbles-1', plant(38, 22, (s) => { for (const [x, y, w, h, own] of [[24, 12, 14, 10, 1], [10, 17, 16, 11, 2], [28, 20, 14, 9, 3]]) stone(s, x, y, w, h, 90 + own, { cracks: 0, block: 1.7 }); }, { grass: false })],
  ['pebbles-2', plant(38, 22, (s) => { for (const [x, y, w, h, own] of [[12, 13, 15, 11, 4], [29, 12, 10, 8, 5], [23, 20, 17, 11, 6], [8, 20, 9, 6, 7]]) stone(s, x, y, w, h, 90 + own, { cracks: 0, block: 1.7 }); }, { grass: false })],
  ['twigs', twigs()],
  ['leaf-pile', leafPile()],
  ['mushrooms-red', mushrooms(56, 50, [[45, 41, 17, 20], [22, 46, 35, 42], [42, 48, 20, 22]], ramps.red, { dots: true, seed: 3 })],
  ['mushrooms-red-small', mushrooms(34, 30, [[24, 24, 14, 17], [12, 27, 18, 23], [25, 28, 12, 13]], ramps.red, { dots: true, seed: 6, step: 7 })],
  ['mushrooms-brown', mushrooms(48, 42, [[36, 33, 18, 22], [21, 38, 25, 34], [9, 38, 14, 16], [35, 40, 15, 17]], mushroomBrowns, { seed: 9 })],
  ['reeds-1', reeds(17, cattailsLeft)],
  ['reeds-2', reeds(23, cattailsRight)],
  ['lily-1', lilies([[33, 8, 11, -0.7], [13, 13, 12, 2.4], [33, 18, 13, 0.5]], [[21, 13, 8.5]])],
  ['lily-2', lilies([[14, 8, 12, 2.6], [36, 10, 10, -0.4], [23, 18, 13, 0.9]])],
];

const floats = (name) => name.startsWith('lily');
saveGroup('plants', [...standing, ...small].map(([name, sprite]) => {
  const solid = solids[name];
  const half = solid ? solid[0] : sprite.width * 0.36;
  const depth = solid ? solid[1] * 0.55 : Math.max(3, sprite.width * 0.1);
  return {
    name,
    sprite,
    foot: [Math.round(sprite.width / 2), sprite.height - 1],
    solid: solid ? [[-solid[0], -solid[1], solid[0] * 2, solid[1]]] : [],
    shadow: floats(name) ? [] : [[Math.round(half * 0.14), -Math.round(depth * 0.7), Math.round(half * 1.08), Math.round(depth)]],
  };
}));
