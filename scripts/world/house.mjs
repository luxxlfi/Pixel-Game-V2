/** Everything that stands inside the player's house. Run: node scripts/world/house.mjs */
import { Sprite, THING_LINE, noise, ramps, random, tone } from './kit.mjs';
import { saveGroup } from './atlas.mjs';
import { board, clamp, masonry, planks } from './wood.mjs';

const QUILT = ['#1f3a4d', '#2b5470', '#3d7391', '#5a93ab', '#86b6c2', '#b9d9d8'];

/** A flat panel of wood with a dark line around it and light on its upper edge. */
function panel(sprite, left, top, width, height, { ramp = ramps.plank, seed = 1, base = 0.6, upright = false } = {}) {
  const grain = noise(seed);
  sprite.rect(left, top, width, height, (x, y, u, v) => {
    const edge = Math.min(x - left, y - top, left + width - 1 - x, top + height - 1 - y);
    if (edge < 1) return ramp[0];
    const line = upright ? grain(x / 2.4, y / 17) : grain(x / 17, y / 2.4);
    return tone(ramp, clamp(base + (y - top < 3 ? 0.18 : 0) - v * 0.1 - (u > 0.94 ? 0.12 : 0) + (line - 0.5) * 0.32, 0.17));
  });
}

function bed() {
  const sprite = new Sprite(112, 162);
  const cloth = noise(3);
  // The board at the head stands against the wall.
  panel(sprite, 5, 4, 102, 50, { ramp: ramps.beam, seed: 4, upright: true });
  for (const x of [3, 99]) {
    panel(sprite, x, 0, 10, 62, { ramp: ramps.beam, seed: x, base: 0.7, upright: true });
    sprite.ellipse(x + 5, 3, 6, 5, (px, py, u, v) => tone(ramps.beam, 0.7 - u * 0.2 - v * 0.2));
  }
  // The sheet, the pillow and the quilt, which hangs over the side at the foot.
  sprite.rect(8, 34, 96, 100, (x, y, u) => tone(ramps.cream, 0.74 - u * 0.12 + (cloth(x / 9, y / 9) - 0.5) * 0.16));
  sprite.ellipse(56, 50, 36, 15, (x, y, u, v) => (Math.hypot(u, v) > 0.94 ? ramps.cream[0] : tone(ramps.cream, 0.86 - v * 0.24 - u * 0.1 - (Math.abs(u) < 0.5 && v > 0.1 && v < 0.3 ? 0.14 : 0))));
  sprite.rect(6, 70, 100, 80, (x, y) => {
    const [column, row] = [Math.floor((x - 6) / 20), Math.floor((y - 78) / 18)];
    const [across, down] = [(x - 6) % 20, (y - 78 + 180) % 18];
    const hang = y > 132 ? 0.2 : 0;
    if (x < 8 || x > 103 || y > 147) return QUILT[0];
    if (y < 78) return tone(ramps.cream, 0.8 - (y - 70) * 0.03);
    if (across < 1 || down < 1) return QUILT[1];
    const light = 0.5 + (cloth(x / 8, y / 7) - 0.5) * 0.24 - hang - (x > 92 ? 0.12 : 0);
    if ((column + row) % 2) return tone(QUILT, light + 0.12);
    return Math.abs(across - 10) + Math.abs(down - 9) < 5 ? tone(ramps.yellow, light + 0.16) : tone(ramps.red, light + 0.04);
  });
  panel(sprite, 4, 146, 104, 13, { ramp: ramps.beam, seed: 8, base: 0.56 });
  sprite.outline(THING_LINE);
  return sprite;
}

function nightstand() {
  const sprite = new Sprite(48, 88);
  panel(sprite, 5, 34, 38, 15, { ramp: ramps.beam, seed: 11, base: 0.76 });
  panel(sprite, 7, 48, 34, 36, { ramp: ramps.beam, seed: 12, base: 0.5 });
  panel(sprite, 11, 52, 26, 13, { ramp: ramps.beam, seed: 13, base: 0.62 });
  panel(sprite, 11, 67, 26, 13, { ramp: ramps.beam, seed: 14, base: 0.6 });
  for (const y of [57, 72]) sprite.rect(22, y, 4, 3, ramps.yellow[3]);
  // An oil lamp.
  sprite.ellipse(24, 40, 9, 4, ramps.metal[1]);
  sprite.rect(18, 32, 12, 8, (x, y, u) => tone(ramps.orange, 0.5 - u * 0.3));
  sprite.ellipse(24, 23, 8, 11, (x, y, u, v) => (Math.hypot(u, v) > 0.86 ? ramps.yellow[2] : Math.hypot(u * 1.6, v - 0.2) < 0.5 ? '#fffaf0' : ramps.yellow[5]));
  sprite.rect(20, 9, 8, 5, ramps.metal[2]);
  sprite.outline(THING_LINE);
  return sprite;
}

function cupboard() {
  const sprite = new Sprite(108, 176);
  panel(sprite, 3, 4, 102, 12, { seed: 21, base: 0.8 });
  sprite.rect(6, 15, 96, 156, ramps.plank[1]);
  sprite.rect(12, 18, 84, 88, (x, y) => tone(ramps.plank, 0.2 + (y % 29 < 5 ? -0.08 : 0)));
  const next = random(23);
  const jar = (x, y, wide, tall, ramp) => {
    sprite.rect(x, y - tall, wide, tall, (px, py, u, v) => (u < 0.08 || v > 0.93 ? ramp[0] : tone(ramp, 0.74 - u * 0.44)));
    sprite.rect(x + 1, y - tall - 3, wide - 2, 4, (px, py, u) => tone(ramps.plank, 0.86 - u * 0.4));
  };
  const plate = (x, y, size, ramp) => sprite.ellipse(x, y - size, size, size, (px, py, u, v) => (Math.hypot(u, v) > 0.92 ? ramp[0] : Math.hypot(u, v) > 0.6 ? ramp[4] : tone(ramp, 0.7 - u * 0.15 - v * 0.2)));
  const book = (x, y, ramp) => {
    const tall = 17 + Math.floor(next() * 6);
    sprite.rect(x, y - tall, 6, tall, (px, py, u, v) => (u < 0.17 ? ramp[0] : v > 0.2 && v < 0.3 ? ramps.yellow[3] : tone(ramp, 0.62 - u * 0.24)));
  };
  const shelves = [47, 77, 106];
  for (const x of [14, 20, 26, 32, 38]) book(x, shelves[0], [ramps.red, ramps.blue, ramps.leaf, ramps.purple, ramps.orange][(x - 14) / 6]);
  jar(50, shelves[0], 13, 17, ramps.orange);
  plate(82, shelves[0], 11, ramps.cream);
  plate(27, shelves[1], 11, ramps.blue);
  jar(46, shelves[1], 12, 15, ramps.leaf);
  jar(62, shelves[1], 12, 19, ramps.red);
  jar(79, shelves[1], 13, 14, ramps.cream);
  jar(16, shelves[2], 14, 17, ramps.yellow);
  for (const x of [36, 42, 48, 54]) book(x, shelves[2], [ramps.leafBlue, ramps.barnRed, ramps.yellow, ramps.blue][(x - 36) / 6]);
  plate(79, shelves[2], 11, ramps.cream);
  for (const y of shelves) panel(sprite, 11, y - 1, 86, 6, { seed: y, base: 0.72 });
  for (const x of [5, 95]) panel(sprite, x, 14, 8, 158, { seed: x, base: 0.6, upright: true });
  for (const x of [13, 54]) {
    panel(sprite, x, 113, 41, 54, { seed: 40 + x, base: 0.58, upright: true });
    panel(sprite, x + 6, 119, 29, 42, { seed: 50 + x, base: 0.68, upright: true });
  }
  for (const x of [47, 57]) sprite.rect(x, 137, 4, 7, (px, py, u, v) => ramps.metal[v < 0.4 ? 5 : 3]);
  sprite.outline(THING_LINE);
  return sprite;
}

function fireplace() {
  const sprite = new Sprite(140, 184);
  const wall = masonry(61, 17, 27);
  sprite.rect(26, 2, 88, 80, (x, y) => (x < 27 || x > 112 ? ramps.stone[0] : wall(x, y, x > 96 ? 0.16 : 0.04)));
  sprite.rect(12, 84, 116, 92, (x, y) => (x < 13 || x > 126 ? ramps.stone[0] : wall(x + 9, y, x > 108 ? 0.18 : 0)));
  // The opening, black with soot.
  const soot = noise(63);
  const inside = (paint) => {
    sprite.ellipse(70, 126, 36, 27, (x, y, u, v) => (y < 127 ? paint(x, y) : null));
    sprite.rect(34, 126, 72, 48, paint);
  };
  inside(() => ramps.stone[0]);
  sprite.rect(37, 124, 66, 50, (x, y) => (soot(x / 5, y / 5) > 0.6 ? '#2a1f20' : '#1c1517'));
  sprite.ellipse(70, 126, 33, 24, (x, y) => (y < 127 ? (soot(x / 5, y / 5) > 0.6 ? '#2a1f20' : '#1c1517') : null));
  board(sprite, [4, 84], [136, 84], 15, { seed: 64, base: 0.68 });
  // On the shelf: a candle, a clock and a plant in a pot.
  sprite.rect(18, 62, 7, 15, (x, y, u) => tone(ramps.cream, 0.9 - u * 0.4));
  sprite.rect(20, 56, 3, 6, ramps.yellow[4]);
  sprite.ellipse(70, 62, 14, 14, (x, y, u, v) => {
    const reach = Math.hypot(u, v);
    if (reach > 0.74) return tone(ramps.beam, 0.66 - u * 0.2 - v * 0.2);
    return (Math.abs(u) < 0.08 && v < 0.1 && v > -0.55) || (Math.abs(v) < 0.09 && u > -0.1 && u < 0.42) ? ramps.log[0] : ramps.cream[4];
  });
  sprite.rect(109, 66, 13, 11, (x, y, u, v) => (v < 0.24 ? ramps.roofRed[4] : tone(ramps.roofRed, 0.6 - u * 0.3)));
  for (const [x, y] of [[-7, -7], [0, -12], [7, -7], [-4, -3], [4, -3]]) sprite.ellipse(115.5 + x, 65 + y, 5, 4, (px, py, u, v) => tone(ramps.leaf, 0.66 - u * 0.2 - v * 0.3));
  // Flat stones in front.
  sprite.rect(6, 172, 128, 11, (x, y, u, v) => (v < 0.12 || x % 32 === 6 ? ramps.stone[0] : tone(ramps.stone, 0.78 - v * 0.4)));
  // Wood below the fire.
  for (const [x1, y1, x2, y2] of [[48, 170, 86, 162], [92, 170, 54, 162]]) sprite.stroke([[x1, y1], [x2, y2]], 8, (x, y, along, across) => tone(ramps.bark, 0.5 - across * 0.3));
  sprite.outline(THING_LINE);
  return sprite;
}

/** Flames that lick up from the wood. */
function fire() {
  return [0, 1, 2, 3].map((frame) => {
    const sprite = new Sprite(56, 48);
    const flicker = noise(70 + frame);
    const flames = [[14, 22], [27, 38], [40, 26], [21, 29], [34, 32]];
    for (const [ramp, size] of [[ramps.red[3], 1], [ramps.orange[3], 0.78], [ramps.yellow[4], 0.52], ['#fffaf0', 0.24]]) {
      flames.forEach(([x, tall], index) => {
        const high = tall * size * (0.76 + flicker(index * 3, size * 5) * 0.44);
        const lean = (flicker(index * 3 + 1, 9) - 0.5) * 9;
        for (let step = 0; step < high; step += 1) {
          const up = step / high;
          const wide = 8.4 * size * Math.sqrt(1 - up) * (0.65 + up * 0.7);
          sprite.rect(x + lean * up * up - wide, 46 - step, wide * 2, 1, ramp);
        }
      });
    }
    return sprite;
  });
}

function table() {
  const sprite = new Sprite(128, 96);
  for (const x of [12, 106]) panel(sprite, x, 52, 10, 40, { ramp: ramps.beam, seed: x, base: 0.5, upright: true });
  panel(sprite, 8, 50, 112, 13, { ramp: ramps.beam, seed: 82, base: 0.44 });
  // The top, with a cloth across its middle.
  const grain = noise(83);
  sprite.rect(3, 8, 122, 45, (x, y, u, v) => {
    if (x < 4 || x > 123 || y < 9 || y > 51 || (y - 8) % 11 === 0) return ramps.beam[1];
    return tone(ramps.beam, clamp(0.78 - u * 0.1 - v * 0.08 + (grain(x / 19, y / 2.4) - 0.5) * 0.3, 0.3));
  });
  sprite.rect(36, 8, 56, 52, (x, y, u, v) => {
    if (u < 0.03 || u > 0.97 || v > 0.97) return ramps.cream[1];
    const light = y > 52 ? 0.62 : 0.9;
    return Math.abs(u - 0.12) < 0.03 || Math.abs(u - 0.88) < 0.03 ? tone(ramps.red, light - 0.24) : tone(ramps.cream, light);
  });
  // A bowl with fruit, and a mug.
  for (const [x, y, ramp] of [[57, 23, ramps.red], [68, 21, ramps.yellow], [64, 27, ramps.orange]]) sprite.ellipse(x, y, 7, 7, (px, py, u, v) => tone(ramp, 0.64 - u * 0.22 - v * 0.28));
  sprite.ellipse(63, 33, 18, 9, (x, y, u, v) => (y < 31 ? null : Math.hypot(u, v) > 0.9 ? ramps.blue[0] : tone(ramps.blue, 0.72 - u * 0.24 - v * 0.24)));
  sprite.rect(100, 20, 11, 13, (x, y, u, v) => (v < 0.16 ? ramps.log[1] : tone(ramps.leaf, 0.72 - u * 0.3)));
  sprite.rect(111, 23, 3, 7, ramps.leaf[3]);
  sprite.outline(THING_LINE);
  return sprite;
}

function stool() {
  const sprite = new Sprite(40, 42);
  for (const x of [8, 27]) sprite.rect(x, 16, 6, 23, (px, py, u) => tone(ramps.beam, 0.5 - u * 0.3));
  sprite.ellipse(20, 17, 17, 9, ramps.beam[1]);
  sprite.ellipse(20, 13, 17, 9, (x, y, u, v) => tone(ramps.beam, 0.8 - u * 0.12 - v * 0.1 - (Math.floor(Math.hypot(u, v * 1) * 6) % 2 ? 0.12 : 0)));
  sprite.outline(THING_LINE);
  return sprite;
}

function chest() {
  const sprite = new Sprite(84, 68);
  planks(sprite, 5, 32, 74, 32, 5, { seed: 91, base: 0.5 });
  sprite.rect(4, 6, 76, 28, (x, y, u, v) => (u < 0.015 || u > 0.985 || v < 0.05 || v > 0.94 ? ramps.plank[0] : tone(ramps.plank, 0.86 - v * 0.34 - ((y - 6) % 9 === 0 ? 0.3 : 0))));
  for (const x of [13, 63]) sprite.rect(x, 6, 8, 58, (px, py, u, v) => tone(ramps.metal, 0.66 - u * 0.3 - v * 0.1));
  sprite.rect(35, 28, 14, 14, (x, y, u, v) => (Math.min(u, v) < 0.08 || Math.max(u, v) > 0.92 ? ramps.yellow[0] : tone(ramps.yellow, 0.74 - v * 0.3)));
  sprite.rect(40, 34, 4, 5, ramps.yellow[0]);
  sprite.outline(THING_LINE);
  return sprite;
}

function plant() {
  const sprite = new Sprite(64, 104);
  for (const [x, y, lean] of [[32, 70, -21], [32, 70, 22], [32, 70, -11], [32, 70, 12], [32, 70, 0]]) {
    const tall = 62 - Math.abs(lean) * 0.9;
    sprite.stroke([[x, y], [x + lean * 0.4, y - tall * 0.6], [x + lean, y - tall]], (t) => 3 + Math.sin(Math.PI * Math.min(1, t * 1.02)) * 11, (px, py, along, across) => (Math.abs(across) < 0.14 ? ramps.leaf[5] : tone(ramps.leaf, 0.58 - across * 0.22 * (lean < 0 ? 1 : -1) + along * 0.12)));
  }
  sprite.polygon([[15, 68], [49, 68], [44, 99], [20, 99]], (x, y, u) => tone(ramps.roofRed, 0.7 - u * 0.36));
  sprite.rect(12, 64, 40, 9, (x, y, u) => tone(ramps.roofRed, 0.84 - u * 0.36));
  sprite.outline(THING_LINE);
  return sprite;
}

const items = [
  { name: 'bed', sprite: bed(), foot: [56, 160], solid: [[-54, -128, 108, 128]] },
  { name: 'nightstand', sprite: nightstand(), foot: [24, 85], solid: [[-20, -30, 40, 30]] },
  { name: 'cupboard', sprite: cupboard(), foot: [54, 172], solid: [[-51, -30, 102, 30]] },
  { name: 'fireplace', sprite: fireplace(), foot: [70, 182], solid: [[-66, -40, 132, 40]] },
  { name: 'fire', frames: fire(), foot: [28, 58], rate: 8 },
  { name: 'table', sprite: table(), foot: [64, 92], solid: [[-60, -42, 120, 42]] },
  { name: 'stool', sprite: stool(), foot: [20, 39], solid: [[-16, -16, 32, 16]] },
  { name: 'chest', sprite: chest(), foot: [42, 65], solid: [[-39, -28, 78, 28]] },
  { name: 'house-plant', sprite: plant(), foot: [32, 99], solid: [[-17, -16, 34, 16]] },
];
const shadowOf = ({ name, solid = [] }) => (name === 'fire' ? [] : solid.map(([left, top, width, height]) => [left + width / 2 + 4, top + height * 0.72, width / 2 + 5, height * 0.42 + 3].map(Math.round)));
saveGroup('house', items.map((item) => ({ ...item, shadow: shadowOf(item) })));
