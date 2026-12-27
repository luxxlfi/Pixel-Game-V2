// Draws the trees of the village: twelve kinds and a sapling. Run: node scripts/world/trees.mjs
import { saveGroup } from './atlas.mjs';
import { NATURE_LINE, Sprite, bark, foliage, ramps, random, tuft } from './kit.mjs';

const [WIDTH, HEIGHT] = [232, 312];
const [X, Y] = [116, 298];
/** Green on top, blue where the light does not reach. */
const deepLeaf = ['#122a38', '#1d4250', '#27594f', '#3f7748', '#5f954b', '#86b257', '#aecb68'];

/** Bark with a dark line around it, so that it stays apart from the bark behind it. */
function limb(sprite, points, width, options) {
  const widthAt = typeof width === 'function' ? width : () => width;
  sprite.stroke(points, (along) => widthAt(along) + 2.4, (options.ramp ?? ramps.bark)[0]);
  bark(sprite, points, width, options);
}

/** Roots that spread over the ground, then the trunk through the given points (from the ground up). */
function trunk(sprite, points, width, { seed, ramp = ramps.bark, spread = 1 }) {
  const [x, y] = points[0];
  const roots = [[-50, -7, 15], [48, -6, 15], [-31, 3, 15], [30, 4, 15], [-2, 7, 17]];
  for (const [dx, dy, thick] of roots) {
    const reach = dx * spread;
    limb(sprite, [[x + reach * 0.12, y - 30], [x + reach * 0.42, y - 13 + dy * 0.3], [x + reach, y + dy]], (along) => thick * (1 - along) * spread + 4, { seed: seed + dx, ramp });
  }
  const flare = (along) => width * (1 - along * 0.4) + width * 0.5 * (1 - along) ** 6;
  bark(sprite, [[x, y - 9], ...points.slice(1)], flare, { seed, ramp });
}

/** Grass between the roots, in front of everything else. */
function grassAround(sprite, x, y, reach, seed) {
  const next = random(seed);
  for (let index = 0; index < 13; index += 1) {
    const place = (index + 0.5) / 13 - 0.5;
    if (Math.abs(place) < 0.4 && index % 3 === 1) continue;
    const front = Math.sqrt(1 - (place * 1.9) ** 2);
    tuft(sprite, x + place * reach * 2, y + front * 9 + next() * 3 - 1, { seed: seed + index, height: 10 + next() * 5, spread: 12, blades: 6 });
  }
}

const roundCrown = [[62, 150, 38], [168, 150, 38], [116, 160, 40], [44, 116, 32], [188, 116, 32], [88, 112, 42], [144, 112, 42], [68, 78, 36], [162, 78, 36], [115, 70, 42], [115, 40, 28], [88, 48, 27], [143, 48, 27]];
const tallCrown = [[58, 164, 34], [174, 164, 34], [92, 172, 34], [142, 172, 34], [46, 134, 28], [186, 134, 28], [82, 128, 40], [150, 128, 40], [116, 138, 38], [70, 92, 32], [162, 92, 32], [116, 88, 40], [92, 54, 28], [140, 54, 28], [116, 34, 24]];
const openCrown = [[52, 158, 32], [182, 158, 32], [84, 146, 34], [150, 146, 34], [40, 128, 27], [192, 128, 27], [74, 110, 36], [158, 110, 36], [116, 118, 38], [76, 76, 32], [156, 76, 32], [116, 72, 38], [98, 44, 26], [136, 44, 26]];

/** A leafy tree with a trunk that forks below the crown. */
function leafyTree({ crown, ramp, seed, leaf = 13, cover = 1.1, bend = 0, low = 0, decorate }) {
  const sprite = new Sprite(WIDTH, HEIGHT);
  limb(sprite, [[X - 2, Y - 48], [X - 20, Y - 84], [X - 50, Y - 116 + low]], (along) => 18 - 8 * along, { seed: seed + 1 });
  limb(sprite, [[X, Y - 44], [X + 20, Y - 80], [X + 50, Y - 112 + low]], (along) => 18 - 8 * along, { seed: seed + 2 });
  trunk(sprite, [[X, Y], [X - 1, Y - 34], [X - 3 + bend, Y - 72], [X + bend, Y - 118]], 34, { seed });
  foliage(sprite, crown, { ramp, leaf, seed: seed + 3, cover, decorate });
  sprite.outline(NATURE_LINE);
  grassAround(sprite, X, Y, 62, seed);
  return sprite;
}

/** Fruit or flowers at a distance from each other, on bunches that are not in the dark. */
function spaced(distance, chance, paint) {
  const placed = [];
  return (sprite, x, y, light, next) => {
    if (light < 0.3 || light > 0.86 || next() > chance || placed.some(([px, py]) => Math.hypot(px - x, py - y) < distance)) return;
    placed.push([x, y]);
    paint(sprite, Math.round(x), Math.round(y), next);
  };
}

function apple(sprite, x, y) {
  sprite.ellipse(x, y, 8.5, 8.5, deepLeaf[0]);
  sprite.ellipse(x, y, 7.4, 7.4, (px, py, u, v) => ramps.red[Math.max(1, Math.min(4, Math.round(2.9 - (u + v) * 1.5)))]);
  sprite.rect(x - 4, y - 4, 2, 2, ramps.red[5]);
  sprite.rect(x, y - 9, 2, 4, ramps.bark[1]);
  sprite.ellipse(x + 4, y - 8, 3.4, 2, ramps.leaf[5]);
}

function whiteFlower(sprite, x, y, next) {
  const turn = next() * 6.3;
  const petals = Array.from({ length: 5 }, (_, index) => turn + (index * Math.PI * 2) / 5);
  for (const angle of petals) sprite.ellipse(x + Math.cos(angle) * 5.4, y + Math.sin(angle) * 5.4 + 1, 4.8, 4.8, deepLeaf[1]);
  for (const angle of petals) sprite.ellipse(x + Math.cos(angle) * 5.2, y + Math.sin(angle) * 5.2, 3.8, 3.8, (px, py, u, v) => ramps.cream[u + v > 0.5 ? 3 : 5]);
  sprite.ellipse(x + 0.5, y + 0.5, 2.6, 2.6, ramps.yellow[3]);
}

/** Leaves in flat cushions around a trunk. cushions: [[x, y, width, size of its balls], ...], the ones at the back first. */
function cushions(sprite, list, { ramp, leaf, seed }) {
  list.forEach(([x, y, width, size], index) => {
    const count = Math.max(2, Math.round(width / size));
    const balls = Array.from({ length: count }, (_, place) => {
      const across = count === 1 ? 0 : (place / (count - 1)) * 2 - 1;
      return [x + across * (width / 2 - size), y + Math.abs(across) * size * 0.34, size * (1 - Math.abs(across) * 0.22)];
    });
    foliage(sprite, [...balls, [x, y - size * 0.42, size * 0.86]], { ramp, leaf, seed: seed + index * 7, cover: 1.15 });
  });
}

function twistedTree(seed) {
  const sprite = new Sprite(WIDTH, HEIGHT);
  const spine = [[X, Y], [X + 6, Y - 26], [X - 14, Y - 62], [X + 16, Y - 100], [X + 20, Y - 140], [X - 2, Y - 172], [X + 8, Y - 214]];
  limb(sprite, [[X - 8, Y - 66], [X - 34, Y - 72], [X - 62, Y - 84]], (along) => 13 - 7 * along, { seed });
  limb(sprite, [[X + 14, Y - 92], [X + 42, Y - 84], [X + 66, Y - 92]], (along) => 13 - 7 * along, { seed: seed + 1 });
  limb(sprite, [[X + 20, Y - 136], [X - 14, Y - 134], [X - 52, Y - 146]], (along) => 12 - 7 * along, { seed: seed + 2 });
  limb(sprite, [[X + 18, Y - 146], [X + 42, Y - 150], [X + 66, Y - 164]], (along) => 12 - 7 * along, { seed: seed + 3 });
  trunk(sprite, spine, 31, { seed });
  cushions(sprite, [[50, 194, 82, 21], [184, 190, 82, 21], [66, 138, 88, 23], [180, 122, 86, 24], [80, 92, 64, 18], [124, 62, 112, 30]], { ramp: deepLeaf, leaf: 9.5, seed });
  sprite.outline(NATURE_LINE);
  grassAround(sprite, X, Y, 60, seed);
  return sprite;
}

function oldTree(seed) {
  const sprite = new Sprite(WIDTH, HEIGHT);
  limb(sprite, [[X + 4, Y - 40], [X + 38, Y - 54], [X + 62, Y - 58], [X + 76, Y - 74]], (along) => 16 - 9 * along, { seed });
  limb(sprite, [[X - 6, Y - 42], [X - 40, Y - 50], [X - 66, Y - 70]], (along) => 16 - 9 * along, { seed: seed + 1 });
  limb(sprite, [[X + 2, Y - 70], [X + 34, Y - 96], [X + 62, Y - 116]], (along) => 18 - 9 * along, { seed: seed + 2 });
  limb(sprite, [[X, Y - 76], [X - 32, Y - 98], [X - 62, Y - 120]], (along) => 17 - 9 * along, { seed: seed + 3 });
  trunk(sprite, [[X, Y], [X - 2, Y - 36], [X + 4, Y - 80], [X - 2, Y - 126], [X + 4, Y - 190]], 40, { seed, spread: 1.15 });
  const ramp = [...deepLeaf.slice(0, 2), '#2d5b3c', '#4a7a3d', '#6f9a45', '#96b653', '#bccd68'];
  cushions(sprite, [[52, 206, 78, 23], [192, 150, 74, 27], [46, 150, 84, 26], [184, 186, 70, 22], [112, 164, 106, 30], [120, 88, 122, 34], [118, 58, 86, 29]], { ramp, leaf: 11, seed });
  sprite.outline(NATURE_LINE);
  grassAround(sprite, X, Y, 66, seed);
  return sprite;
}

/** Pointed needles that fan out from one spot. direction: angle of the middle one. */
function needles(sprite, x, y, size, direction, shades) {
  const fan = [-0.95, 0.95, -0.5, 0.5, 0].map((turn) => [direction + turn, size * (1 - Math.abs(turn) * 0.26)]);
  const point = (width, paint, dx = 0, dy = 0) => {
    for (const [angle, length] of fan) sprite.stroke([[x + dx, y + dy], [x + Math.cos(angle) * length + dx, y + Math.sin(angle) * length + dy]], (along) => width * (1 - along) + 0.7, paint);
  };
  point(size * 0.62, shades[0], 0.8, 2.4);
  point(size * 0.44, (px, py, along, across) => (across < -0.1 && along > 0.25 ? shades[2] : shades[1]));
}

/** Tiers of hanging needles, the lowest first, so that every tier covers the start of the one below. */
function firTree(seed) {
  const sprite = new Sprite(200, 336);
  const [x, y] = [100, 322];
  const next = random(seed);
  const ramp = ['#12251f', '#1a362e', '#254c39', '#37653c', '#53803f', '#7da148', '#abc257', '#d3dd78'];
  trunk(sprite, [[x, y], [x, y - 40], [x, y - 90]], 27, { seed, spread: 0.72 });
  const tiers = 9;
  for (let tier = 0; tier < tiers; tier += 1) {
    const height = tier / (tiers - 1);
    const reach = 82 * (1 - height) ** 0.9 + 9;
    const base = y - 78 - height * 206;
    sprite.polygon([[x - reach * 0.86, base + 4], [x - reach * 0.3, base - 26], [x, base - 40], [x + reach * 0.3, base - 26], [x + reach * 0.86, base + 4], [x, base + 16]], ramp[1]);
    // Three rows: the upper ones lie in the shade of the next tier, the lowest one catches the light.
    for (const [row, part] of [0.46, 0.72, 0.94].entries()) {
      const count = Math.max(3, Math.round((reach * part) / 4.6));
      const places = Array.from({ length: count }, (_, index) => (index / (count - 1)) * 2 - 1).sort((a, b) => Math.abs(b) - Math.abs(a));
      for (const side of places) {
        const px = x + side * reach * part + (next() - 0.5) * 4;
        const py = base - 24 + row * 11 + Math.sqrt(1 - side * side * 0.9) * (6 + 6 * part) + (next() - 0.5) * 4;
        const light = 0.2 + row * 0.19 - side * 0.2 + height * 0.2 + (next() - 0.5) * 0.12;
        const main = Math.max(1, Math.min(6, Math.round(light * 7)));
        needles(sprite, px, py, 16 - height * 4, Math.PI / 2 - side * 0.95 + (next() - 0.5) * 0.3, [ramp[Math.max(0, main - 2)], ramp[main], ramp[main + 1]]);
      }
    }
  }
  for (const [px, py, direction] of [[x - 2, y - 296, 2.1], [x + 2, y - 296, 1.05], [x, y - 303, 1.6]]) needles(sprite, px, py, 13, direction, [ramp[2], ramp[5], ramp[7]]);
  sprite.stroke([[x, y - 296], [x, y - 314]], (along) => 6 * (1 - along) + 1, (px, py, along, across) => ramp[across < 0 ? 7 : 5]);
  sprite.outline(NATURE_LINE);
  grassAround(sprite, x, y, 48, seed);
  return sprite;
}

/** A round top with long strands of small leaves that hang down around the trunk. */
function willow(seed) {
  const sprite = new Sprite(252, 312);
  const x = 126;
  const next = random(seed);
  const ramp = ['#16302f', '#1f4a45', '#33663f', '#588a3f', '#82a944', '#a9c253', '#cfd970'];
  limb(sprite, [[x - 4, Y - 62], [x - 34, Y - 96], [x - 62, Y - 130]], (along) => 18 - 8 * along, { seed });
  limb(sprite, [[x + 4, Y - 56], [x + 30, Y - 90], [x + 58, Y - 124]], (along) => 18 - 8 * along, { seed: seed + 1 });
  trunk(sprite, [[x, Y], [x - 2, Y - 40], [x + 2, Y - 80], [x, Y - 140]], 38, { seed, spread: 1.1 });
  const strand = (sx, sy, length, light) => {
    const sway = (next() - 0.5) * 8;
    const main = Math.max(1, Math.min(5, Math.round(light * 6)));
    const path = [[sx, sy], [sx + sway * 0.4, sy + length * 0.5], [sx + sway, sy + length]];
    sprite.stroke([[sx + 1, sy + 1], [sx + sway * 0.4 + 1, sy + length * 0.5], [sx + sway + 1, sy + length + 2]], (along) => 8 * (1 - along * 0.6), ramp[Math.max(0, main - 2)]);
    sprite.stroke(path, (along) => 5.6 * (1 - along * 0.62), (px, py, along, across) => ramp[Math.max(0, Math.min(6, main - (along > 0.55 ? 1 : 0) - (along > 0.85 ? 1 : 0) + (across < -0.2 ? 1 : 0)))]);
    // Leaves stick out on both sides.
    for (let place = 6; place < length - 3; place += 6) {
      const along = place / length;
      const [lx, ly] = [sx + sway * along, sy + place];
      const shade = ramp[Math.max(0, Math.min(6, main - (along > 0.6 ? 1 : 0)))];
      sprite.stroke([[lx, ly], [lx + (place % 12 ? 4.5 : -4.5), ly + 5]], (part) => 3 * (1 - part) + 1, shade);
    }
  };
  // The back row is dark and leaves the trunk free, the rows in front get lighter and shorter.
  for (let index = 0; index < 34; index += 1) {
    const side = (index / 33) * 2 - 1;
    if (Math.abs(side) < 0.2) continue;
    strand(x + side * 106, 112 + side * side * 26, 116 + next() * 34 - side * side * 14, 0.2 - side * 0.08);
  }
  foliage(sprite, [[56, 118, 34], [196, 118, 34], [86, 92, 42], [166, 92, 42], [126, 76, 48], [96, 54, 30], [156, 54, 30], [126, 44, 30]], { ramp, leaf: 9, seed, cover: 1.1 });
  for (const [radius, top, long, bright, count] of [[108, 104, 104, 0.5, 26], [92, 74, 92, 0.68, 22], [62, 52, 76, 0.86, 15]]) {
    for (let index = 0; index < count; index += 1) {
      const side = (index / (count - 1)) * 2 - 1 + (next() - 0.5) * 0.05;
      const free = radius > 100 && Math.abs(side) < 0.26 ? 0.5 : 1;
      strand(x + side * radius, top - 14 + side * side * 34 + next() * 34, long * (0.75 + next() * 0.45) * free, bright - side * 0.17 + (next() - 0.5) * 0.12);
    }
  }
  sprite.outline(NATURE_LINE);
  grassAround(sprite, x, Y, 64, seed);
  return sprite;
}

/** One big leaf: a rib that bends down, with a row of leaflets on both sides that leave small gaps between them. */
function frond(sprite, x, y, angle, length, ramp, next) {
  const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
  const fall = length * (0.3 + Math.abs(dx) * 0.3);
  const at = (along) => [x + dx * length * along, y + dy * length * along * (1 - along * 0.35) + fall * along * along];
  const count = Math.round(length / 7);
  const light = 0.6 - dx * 0.18 - dy * 0.14;
  const leaflets = Array.from({ length: count }, (_, index) => {
    const along = (index + 1) / count;
    const [[bx, by], [px, py]] = [at(along - 1 / count), at(along)];
    const step = Math.hypot(px - bx, py - by);
    return { along, px, py, tx: (px - bx) / step, ty: (py - by) / step, reach: length * 0.27 * Math.sin(Math.PI * (0.2 + along * 0.7)) + 3, tint: (next() - 0.5) * 0.6 };
  });
  for (const pass of [0, 1]) {
    for (const { px, py, tx, ty, reach, tint } of leaflets) {
      for (const side of [-1, 1]) {
        const upper = side * tx < 0;
        const main = Math.max(1, Math.min(5, Math.round((light + (upper ? 0.15 : -0.13)) * 6 + tint)));
        const tip = [px + tx * reach * 0.9 - ty * side * reach * 0.72, py + ty * reach * 0.9 + tx * side * reach * 0.72 + reach * 0.16];
        sprite.stroke([[px, py], tip], (along) => (pass ? 7 : 10.5) * (1 - along * 0.86), pass ? (qx, qy, along) => ramp[main + (along > 0.55 ? 1 : 0)] : ramp[0]);
      }
    }
  }
  sprite.stroke([at(0), at(0.35), at(0.7), at(1)], (along) => 3.4 - 2 * along, ramp[6]);
}

function palm(seed) {
  const sprite = new Sprite(236, 300);
  const [x, y] = [118, 286];
  const next = random(seed);
  const ramp = ['#14302b', '#1f4c3b', '#2f6b43', '#4a8a47', '#6fa94d', '#97c257', '#c3d873'];
  const rings = ['#3a2620', '#5b3b2b', '#7d5637', '#9d7547', '#bb945c', '#d3b178'];
  const star = (sx, sy, size, angles) => angles.forEach((angle) => frond(sprite, sx, sy, angle, size * (0.92 + next() * 0.16), ramp, next));
  star(56, y - 52, 46, [-1.6, -2.4, -0.7, 2.9, 0.2]);
  star(182, y - 48, 42, [-1.5, -2.5, -0.8, 3, 0.15]);
  const segment = (sx, base, tall, wide) => {
    const count = Math.round(tall / 13);
    for (let index = 0; index < count; index += 1) {
      const place = index / count;
      const width = wide * (1 - place * 0.22) * (index ? 1 : 1.16);
      const top = base - (index + 1) * (tall / count);
      sprite.ellipse(sx, top + tall / count, width / 2 + 1, 5, rings[0]);
      sprite.rect(sx - width / 2, top, width, tall / count + 1, (px, py, u, v) => rings[Math.max(1, Math.min(5, Math.round(4.6 - u * 3.4 - (v > 0.78 ? 1 : 0) + (v < 0.2 ? 0.6 : 0) + (next() - 0.5) * 0.7)))]);
    }
  };
  segment(56, y - 4, 50, 22);
  segment(182, y - 4, 46, 21);
  segment(x, y + 3, 196, 36);
  star(56, y - 50, 40, [-2, -1.1]);
  star(182, y - 46, 38, [-2, -1.1]);
  star(x, y - 196, 100, [-2.05, -1.1, -2.62, -0.52, 3.05, 0.09]);
  star(x, y - 194, 74, [-1.57, 2.5, 0.64]);
  sprite.outline(NATURE_LINE);
  grassAround(sprite, x, y, 84, seed);
  return sprite;
}

function sapling(seed) {
  const sprite = new Sprite(92, 128);
  limb(sprite, [[46, 116], [44, 92], [47, 60]], (along) => 11 - 5 * along, { seed });
  limb(sprite, [[45, 88], [56, 74], [64, 62]], (along) => 7 - 3 * along, { seed: seed + 1 });
  foliage(sprite, [[26, 58, 17], [66, 58, 17], [46, 62, 19], [34, 36, 17], [58, 36, 17], [46, 24, 15]], { ramp: ramps.leaf, leaf: 9, seed, cover: 1.1 });
  sprite.outline(NATURE_LINE);
  grassAround(sprite, 46, 114, 20, seed);
  return sprite;
}

const tree = (name, sprite, foot = [X, Y], reach = 84) => ({ name, sprite, foot, solid: [[-24, -16, 48, 18]], shadow: [[reach * 0.5, -10, reach, reach * 0.38], [0, -2, 44, 14]] });

saveGroup('trees', [
  tree('oak', leafyTree({ crown: roundCrown, ramp: ramps.leaf, seed: 3 })),
  tree('elm', leafyTree({ crown: tallCrown, ramp: ['#122a38', '#1d4a4c', '#2a634c', '#3d7d4a', '#569249', '#79ab52', '#a2c463'], seed: 14, leaf: 12 })),
  tree('oak-2', leafyTree({ crown: roundCrown.map(([x, y, r], index) => [x + (index % 3) * 5 - 5, y + (index % 2) * 8, r - (index % 4)]), ramp: ['#1a3330', '#28503f', '#3a6c3d', '#548a43', '#74a34c', '#97bc58', '#bad36c'], seed: 131, bend: 5 })),
  tree('elm-2', leafyTree({ crown: openCrown, ramp: ['#122a38', '#1d4a4c', '#2a634c', '#3d7d4a', '#569249', '#79ab52', '#a2c463'], seed: 142, leaf: 12, bend: -6 })),
  tree('maple', leafyTree({ crown: tallCrown, ramp: ramps.leafAutumn, seed: 27, leaf: 13 })),
  tree('blossom', leafyTree({ crown: openCrown, ramp: ramps.leafPink, seed: 35, leaf: 12, bend: 4, low: 6 })),
  tree('blue', leafyTree({ crown: tallCrown, ramp: ramps.leafBlue, seed: 41, leaf: 13 })),
  tree('apple', leafyTree({ crown: roundCrown, ramp: deepLeaf, seed: 52, leaf: 11, decorate: spaced(38, 0.5, apple) })),
  tree('magnolia', leafyTree({ crown: openCrown, ramp: ['#1f3a2c', '#33553a', '#4d7440', '#6c9247', '#8dad52', '#adc561', '#cbd97c'], seed: 63, leaf: 11, bend: -5, low: 8, decorate: spaced(31, 0.55, whiteFlower) })),
  tree('twisted', twistedTree(74)),
  tree('old', oldTree(85)),
  tree('fir', firTree(96), [100, 322], 66),
  tree('fir-2', firTree(153), [100, 322], 66),
  tree('willow', willow(107), [126, Y], 92),
  tree('palm', palm(118), [118, 286], 84),
  { name: 'sapling', sprite: sapling(129), foot: [46, 114], solid: [[-9, -8, 18, 10]], shadow: [[14, -4, 30, 11]] },
]);
