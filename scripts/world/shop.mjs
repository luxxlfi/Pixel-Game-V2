/** The grocery in the village, and its delivery cart. Run: node scripts/world/shop.mjs */
import { NATURE_LINE, Sprite, THING_LINE, foliage, noise, ramps, random, tone } from './kit.mjs';
import { saveGroup } from './atlas.mjs';
import { apple, awning, ball, baguette, basket, board, carrot, cob, crate, grapes, loaf, orange, piece, priceTag, pumpkin, sack, wheel } from './garden.mjs';
import { blossom, ivy, masonry } from './cottage.mjs';

const { PI, abs, floor, hypot, max, min, round } = Math;
const mauve = ['#3f2830', '#6a464d', '#8a6265', '#a17878', '#b58d8b', '#c8a5a1', '#dcc0ba'];
const slate = ['#25222a', '#37333c', '#4a4650', '#5d5963', '#726e77', '#8b8790'];
const white = ['#6f6468', '#a5979a', '#cabec0', '#ddd3d2', '#ece4e2', '#f7f2ef'];
const wood = ['#26120f', '#3d1d19', '#552a22', '#6d392c', '#874b39', '#a5634b'];
const gold = ['#6b3d1a', '#a8692c', '#d49a4a', '#efc070', '#fbdc97', '#fff0c4'];
const pane = ['#3f3438', '#5b4b4c', '#77645f', '#948078', '#b5a59b', '#ddd3ca'];
const pink = ['#5d2f38', '#8d525a', '#b57a7d', '#d09c9a', '#e4bbb5', '#f5dad3'];
const canvas = ['#7b6257', '#a88d7c', '#cbb09c', '#e2cbb7', '#f0dfce', '#fbf1e4'];
const board3 = ['#101c18', '#1b2f28', '#27433a', '#35584b', '#4d7564', '#86a897'];

/** The building: its walls, and the lines between its floors. The door is as high as the one of the cabin. */
const SIZE = [628, 660];
const [LEFT, RIGHT, GROUND] = [146, 480, 618];
const MIDDLE = 313;
const DOOR = { left: 366, right: 456, top: 440, bottom: 582 };

/** Letters of 5 by 7, only the ones that the signs need. */
const LETTERS = {
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'], G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
  H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'], K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
  N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'], O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'], S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'], U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  V: ['#...#', '#...#', '#...#', '#...#', '.#.#.', '.#.#.', '..#..'], Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
};
/** Writes on a sign, around the middle x. paint: a colour, or a function (x, y, how far down the letter). */
function write(sprite, text, x, y, size, paint, gap = 1) {
  const step = (5 + gap) * size;
  let left = round(x - (text.length * step - gap * size) / 2);
  for (const letter of text) {
    LETTERS[letter]?.forEach((row, j) => [...row].forEach((dot, i) => {
      if (dot === '#') sprite.rect(left + i * size, y + j * size, size, size, typeof paint === 'function' ? (px, py) => paint(px, py, j / 6) : paint);
    }));
    left += step;
  }
}

/** Long bricks in rows. light(x, y) adds to the brightness. */
function bricks(seed, { ramp, row = 13, width = 30, contrast = 1 }) {
  const pick = noise(seed);
  const spots = noise(seed + 1);
  return (x, y, light = 0) => {
    const j = floor(y / row);
    const edge = (i) => round((i + (j & 1) * 0.5 + (pick(i, j * 5) - 0.5) * 0.36) * width);
    let i = floor(x / width) - 2;
    while (edge(i + 1) <= x) i += 1;
    const [left, right, up, down] = [floor(x) - edge(i), edge(i + 1) - 1 - floor(x), floor(y) - j * row, (j + 1) * row - 1 - floor(y)];
    if (right === 0 || down === 0) return ramp[1];
    let index = 3 + (pick(i, j * 5 + 3) - 0.5) * 1.5 * contrast + light + (spots(x / 5, y / 3) - 0.5) * 0.7;
    if (up === 0 || left === 0) index += 1;
    if (down === 1 || right === 1) index -= 0.9;
    return ramp[max(0, min(ramp.length - 1, floor(index)))];
  };
}

/** Panes in a wooden frame. arched: the upper edge is a bow. */
function panes(sprite, left, top, width, height, { arched = false, dark = 0 } = {}) {
  const inside = (x, y, grow) => {
    const [dx, dy] = [x + 0.5 - left - width / 2, y + 0.5 - top];
    if (abs(dx) > width / 2 + grow || dy < -grow || dy > height + grow) return false;
    const bow = 10;
    return !arched || dy > bow || hypot(dx / (width / 2 + grow), (dy - bow) / (bow + grow)) <= 1;
  };
  const bar = round(top + height * 0.46);
  piece(sprite, wood[0], (part) => part.rect(left - 6, top - 6, width + 12, height + 12, (x, y) => {
    if (!inside(x, y, 5)) return null;
    if (!inside(x, y, 0)) return wood[inside(x + 2, y + 2, 5) && !inside(x - 2, y - 2, 5) ? 5 : !inside(x + 2, y + 2, 5) ? 2 : 4];
    if (!inside(x, y, -1)) return wood[0];
    const middle = x - left - floor(width / 2);
    if (abs(middle) < 3 || (y >= bar && y < bar + 5)) return wood[abs(middle) === 2 || y === bar + 4 ? 1 : 4];
    // The light falls across the glass in slanted bands.
    const band = (((x + y * 0.9 - left) % 30) + 30) % 30;
    return pane[max(0, min(5, floor(1.3 - dark + ((y - top) / height) * 1.2 + (band < 7 ? 2 : band < 11 ? 1 : 0))))];
  }));
}

function roofs(sprite) {
  const tiles = bricks(11, { ramp: slate, row: 13, width: 27 });
  piece(sprite, THING_LINE, (part) => part.polygon([[LEFT - 8, 10], [RIGHT + 8, 10], [RIGHT + 12, 66], [LEFT - 12, 66]], (x, y, u, v) => tiles(x, y - 10, 0.3 - v * 0.7)));
  const wall = bricks(12, { ramp: mauve, row: 14, width: 33 });
  piece(sprite, THING_LINE, (part) => part.polygon([[LEFT - 12, 66], [RIGHT + 12, 66], [RIGHT + 16, 218], [LEFT - 16, 218]], (x, y, u, v) => wall(x, y - 66, (y < 72 ? -1.6 : y < 78 ? -0.7 : 0.35) - max(0, u - 0.86) * 5 - v * 0.2)));
  board(sprite, LEFT - 14, 61, RIGHT - LEFT + 28, 7, { ramp: mauve, seed: 13, base: 0.72, line: THING_LINE });
  for (const x of [230, 394]) {
    piece(sprite, THING_LINE, (part) => part.polygon([[x - 27, 142], [x - 27, 121], [x - 21, 112], [x + 21, 112], [x + 27, 121], [x + 27, 142]], (px, py, u, v) => tone(slate, 0.58 - v * 0.4 - u * 0.16)));
    panes(sprite, x - 18, 132, 36, 56);
    board(sprite, x - 27, 194, 54, 8, { ramp: wood, seed: x, base: 0.66 });
  }
}

function whiteFloor(sprite) {
  const wear = noise(21);
  const brick = bricks(22, { ramp: white, row: 17, width: 44, contrast: 0.4 });
  piece(sprite, THING_LINE, (part) => part.rect(LEFT, 219, RIGHT - LEFT, 134, (x, y, u) => {
    const shadow = (y < 228 ? -1.9 : y < 233 ? -0.9 : 0) - (u > 0.94 ? 0.9 : 0) - (y > 344 ? 0.5 : 0);
    // Bare bricks show where the plaster has come off.
    if (wear(x / 34, y / 17) > 0.7) return brick(x, y, shadow);
    return white[max(0, min(5, floor(4.6 + shadow + (wear(x / 9 + 40, y / 6) - 0.5) * 1.1)))];
  }));
  for (const x of [204, MIDDLE, 422]) {
    panes(sprite, x - 23, 266, 46, 66, { arched: true });
    // A bow of cut stones above the window.
    piece(sprite, pink[0], (part) => {
      for (let y = 236; y < 280; y += 1) {
        for (let px = x - 42; px < x + 42; px += 1) {
          const [dx, dy] = [px + 0.5 - x, (y + 0.5 - 283) * 1.05];
          const reach = hypot(dx, dy * 1.05);
          if (reach > 41 || reach < 27 || dy > -10) continue;
          const place = (Math.atan2(-dy, dx) / PI) * 9 + 0.5;
          part.set(px, y, place % 1 < 0.1 ? pink[1] : pink[max(1, min(5, floor(3.6 + (reach - 34) / 8 - dx / 40)))]);
        }
      }
    });
    board(sprite, x - 32, 338, 64, 9, { ramp: wood, seed: x + 1, base: 0.7 });
  }
}

/** The dark front of the ground floor with the name of the shop. */
function front(sprite) {
  piece(sprite, THING_LINE, (part) => part.rect(LEFT, 410, RIGHT - LEFT, GROUND - 410, (x, y) => tone(wood, 0.3 + (((x - LEFT) % 24) < 2 ? -0.2 : 0) + (y % 5 === 0 ? 0.05 : 0))));
  board(sprite, LEFT - 10, 354, RIGHT - LEFT + 20, 62, { ramp: wood, seed: 31, base: 0.4, line: THING_LINE });
  board(sprite, LEFT - 14, 349, RIGHT - LEFT + 28, 9, { ramp: wood, seed: 32, base: 0.74, line: THING_LINE });
  board(sprite, LEFT - 14, 411, RIGHT - LEFT + 28, 9, { ramp: wood, seed: 33, base: 0.6, line: THING_LINE });
  sprite.rect(LEFT - 2, 364, RIGHT - LEFT + 4, 42, (x, y, u, v) => (min(x - LEFT + 2, RIGHT + 1 - x) < 2 || v < 0.05 || v > 0.95 ? gold[1] : null));
  const letters = (x, y, v) => gold[v < 0.2 ? 5 : v < 0.7 ? 4 : 3];
  write(sprite, 'TOKO SANVERSE', MIDDLE + 21 + 2, 377, 3, wood[0]);
  write(sprite, 'TOKO SANVERSE', MIDDLE + 21, 375, 3, letters);
  // A plate with an apple in front of the name.
  piece(sprite, gold[0], (part) => part.ellipse(LEFT + 32, 385, 24, 17, (x, y, u, v) => (u * u + v * v > 0.78 ? gold[u + v < 0 ? 4 : 2] : wood[1])));
  apple(sprite, LEFT + 32, 387, 8);
}

/** The open window with the goods, below the awning. */
function counter(sprite) {
  const [left, right, top, bottom] = [LEFT + 14, 348, 436, 540];
  const back = noise(41);
  piece(sprite, THING_LINE, (part) => part.rect(left, top, right - left, bottom - top, (x, y, u, v) => tone(pane, 0.24 + v * 0.16 + (back(x / 8, y / 20) - 0.5) * 0.14)));
  // A shelf at the back with bread, and sausages on a rail.
  board(sprite, left + 2, 492, 100, 5, { ramp: wood, seed: 42, base: 0.6 });
  for (const x of [178, 203, 228]) loaf(sprite, x, 484, 21, 13);
  sprite.rect(left, 456, right - left, 2, ramps.metal[1]);
  for (const [x, count] of [[276, 3], [292, 4], [308, 3], [324, 4]]) {
    for (let index = 0; index < count; index += 1) ball(sprite, x, 464 + index * 11, 4, 6, ramps.red, { base: 0.42 });
  }
  basket(sprite, 187, 512, 52, 28, (part) => { for (const [x, turn] of [[172, -0.36], [202, 0.36], [180, -0.12], [194, 0.14]]) cob(part, x, 514, -PI / 2 + turn, 25, 11); });
  basket(sprite, 304, 516, 62, 24, (part) => { for (const [x, turn] of [[284, 0.3], [296, 0.1], [310, -0.1], [322, -0.3]]) carrot(part, x + 6, 510, PI / 2 + turn, 20, 10); for (const [x, turn] of [[290, -0.5], [304, 0], [318, 0.5]]) baguette(part, x, 512, -PI / 2 + turn, 22, 7); });
  pumpkin(sprite, 232, 530, 15, 11);
  pumpkin(sprite, 254, 533, 11, 8);
  // The crates in front.
  const goods = [
    { ramp: ramps.red, things: (s, x, y) => apple(s, x, y, 7) },
    { ramp: ramps.orange, things: (s, x, y) => orange(s, x, y, 7) },
    { ramp: ramps.yellow, things: (s, x, y) => apple(s, x, y, 7, ramps.yellow) },
    { ramp: ramps.purple, things: (s, x, y) => ball(s, x, y, 6.4, 6, ramps.purple) },
  ];
  board(sprite, LEFT - 2, 542, 214, 70, { ramp: wood, seed: 43, base: 0.34, line: THING_LINE });
  goods.forEach(({ ramp, things }, index) => {
    const x = LEFT + 2 + index * 52;
    crate(sprite, x, 541, 50, { columns: 3, depth: 24, front: 13, seed: 44 + index, ramp: wood, things, tag: ramp });
    crate(sprite, x, 578, 50, { columns: 3, depth: 20, front: 13, seed: 54 + index, ramp: wood, things: goods[(index + 2) % 4].things });
  });
  for (const x of [LEFT, 346]) board(sprite, x, 418, 12, x === LEFT ? 124 : 194, { ramp: wood, seed: x, base: 0.6, line: THING_LINE });
}

function entrance(sprite) {
  const { left, right, top, bottom } = DOOR;
  // Steps up to the door.
  for (const [y, grow] of [[600, 10], [584, 4]]) piece(sprite, THING_LINE, (part) => part.rect(left - 4 - grow, y, right - left + 8 + grow * 2, 17, (x, py, u, v) => tone(pink, (v < 0.45 ? 0.86 : 0.5) - u * 0.12)));
  board(sprite, left - 6, 420, right - left + 12, bottom - 420 + 2, { ramp: wood, seed: 61, base: 0.24, line: THING_LINE });
  // A small board above the door.
  board(sprite, left - 2, 422, right - left + 4, 20, { ramp: board3, seed: 62, base: 0.34 });
  write(sprite, 'BUKA', (left + right) / 2, 425, 2, gold[4]);
  board(sprite, left + 6, top + 6, right - left - 12, bottom - top - 6, { ramp: wood, seed: 63, base: 0.62, line: wood[0] });
  panes(sprite, left + 21, top + 21, 48, 48, { dark: 0.4 });
  sprite.rect(left + 15, top + 86, right - left - 30, 4, (x, y, u, v) => gold[v < 0.5 ? 4 : 2]);
  for (const [x, wide] of [[left + 17, 25], [left + 48, 25]]) piece(sprite, wood[1], (part) => part.rect(x, top + 98, wide, 32, (px, py, u, v) => wood[v < 0.08 || u < 0.08 ? 2 : 4]));
  ball(sprite, right - 18, top + 82, 3.4, 3.4, gold);
  piece(sprite, canvas[1], (part) => part.rect(left + 24, top + 60, 24, 15, canvas[4]));
  for (const y of [64, 68]) sprite.rect(left + 27, top + y, 17, 1, wood[4]);
  board(sprite, RIGHT - 18, 418, 15, GROUND - 420, { ramp: wood, seed: 64, base: 0.54, line: THING_LINE });
}

/** The sign that hangs out on the right, away from the road. */
function hangingSign(sprite) {
  const middle = 552;
  piece(sprite, THING_LINE, (part) => {
    part.rect(RIGHT, 344, 602 - RIGHT, 5, (x, y, u, v) => tone(slate, 0.6 - v * 0.4));
    part.ellipse(601, 350, 5, 5, slate[2]);
    part.stroke([[RIGHT + 12, 376], [RIGHT + 34, 362], [RIGHT + 48, 348]], 3.4, slate[2]);
    for (const x of [-20, 18]) part.rect(middle + x, 348, 3, 78, slate[3]);
  });
  piece(sprite, THING_LINE, (part) => part.ellipse(middle, 391, 45, 25, (x, y, u, v) => {
    const rim = u * u + v * v;
    if (rim > 0.86) return tone(slate, 0.56 - (u + v) * 0.24);
    return rim > 0.62 && rim < 0.72 ? gold[u + v < 0 ? 4 : 3] : slate[0];
  }));
  write(sprite, 'BUAH', middle, 384, 2, gold[4]);
  piece(sprite, THING_LINE, (part) => part.polygon([[-56, 430], [56, 430], [48, 441], [56, 453], [-56, 453], [-48, 441]].map(([x, y]) => [middle + x, y]), (x, y, u, v) => tone(slate, 0.44 - v * 0.24)));
  write(sprite, 'SAYUR', middle, 435, 2, gold[4]);
}

function vines(sprite) {
  const leaves = new Sprite(...SIZE);
  ivy(leaves, [
    [[[286, 52], [304, 58], [318, 74], [312, 96]], 9], [[[312, 60], [330, 52], [342, 58]], 7],
    [[[380, 54], [410, 48], [440, 56], [472, 50], [494, 62]], 10], [[[448, 58], [454, 84], [450, 110], [456, 132]], 8], [[[488, 58], [494, 84], [490, 108]], 7], [[[398, 54], [404, 72]], 6],
  ], 71);
  for (const [x, y, ramp] of [[304, 62, ramps.leafPink], [318, 84, ramps.cream], [402, 58, ramps.leafPink], [430, 52, ramps.cream], [452, 78, ramps.leafPink], [478, 60, ramps.leafPink], [454, 118, ramps.cream], [492, 92, ramps.cream]]) blossom(leaves, x, y, 5, ramp);
  leaves.outline(NATURE_LINE);
  sprite.draw(leaves, 0, 0);
}

function street(sprite) {
  // A round little tree in a pot next to the door.
  board(sprite, 474, 588, 46, 32, { ramp: wood, seed: 81, base: 0.6, line: THING_LINE });
  piece(sprite, THING_LINE, (part) => {
    part.polygon([[482, 566], [512, 566], [507, 589], [487, 589]], (x, y, u, v) => tone(ramps.orange, 0.5 - u * 0.24 - (v > 0.2 && v < 0.3 ? 0.2 : 0)));
    part.rect(494, 546, 6, 22, (x, y, u) => tone(ramps.bark, 0.6 - u * 0.3));
  });
  const crown = new Sprite(...SIZE);
  foliage(crown, [[497, 528, 25]], { ramp: ramps.leafAutumn.map((color, index) => ramps.leaf[index] ?? color), leaf: 7, seed: 82 });
  crown.outline(NATURE_LINE);
  sprite.draw(crown, 0, 0);
  // Sacks with rice, corn and beans.
  const fill = (ramp, x, y, wide) => (part) => { const next = random(x); for (let index = 0; index < 46; index += 1) { const [u, v] = [(next() - 0.5) * 2, next()]; part.ellipse(x + u * wide * (1 - v * 0.3), y + 3 - v * 6 * (1 - u * u), 1.9, 1.5, ramp[2 + floor(next() * 3)]); } };
  sack(sprite, 154, 588, 44, 40, fill(ramps.cream, 154, 590, 16));
  sack(sprite, 194, 582, 46, 50, fill(ramps.yellow, 194, 584, 17));
  sack(sprite, 232, 606, 40, 34, fill(ramps.log, 232, 608, 14));
  priceTag(sprite, 188, 611, ramps.orange);
  // The board with today's offers.
  for (const x of [264, 328]) board(sprite, x, 596, 5, 50, { ramp: wood, seed: x, base: 0.56 });
  board(sprite, 262, 594, 73, 42, { ramp: wood, seed: 85, base: 0.62, line: THING_LINE });
  const chalk = noise(86);
  sprite.rect(267, 599, 63, 32, (x, y) => tone(board3, 0.36 + (chalk(x / 9, y / 5) - 0.5) * 0.2));
  write(sprite, 'SEGAR', 293, 603, 1, ramps.cream[5]);
  for (const [y, from, to] of [[615, 274, 308], [620, 274, 320], [625, 274, 298]]) for (let x = from; x < to; x += 1) if (x % 7) sprite.set(x, y, ramps.cream[4]);
  apple(sprite, 319, 610, 4);
}

function shop() {
  const sprite = new Sprite(...SIZE);
  roofs(sprite);
  whiteFloor(sprite);
  front(sprite);
  counter(sprite);
  entrance(sprite);
  const [red, cream] = [ramps.red, ramps.cream];
  awning(sprite, { left: LEFT - 8, right: 364, top: 418, bottom: 446, inset: 4, drop: 12, stripes: Array.from({ length: 13 }, (_, index) => (index % 2 ? cream : red)) });
  hangingSign(sprite);
  vines(sprite);
  street(sprite);
  sprite.outline(THING_LINE);
  return sprite;
}

/** A covered wagon that brings the goods to the houses. */
function wagon() {
  const sprite = new Sprite(196, 190);
  piece(sprite, wood[0], (part) => part.stroke([[30, 142], [14, 152], [4, 158]], 6, (x, y, along, across) => tone(wood, 0.66 - across * 0.24)));
  const cloth = noise(91);
  piece(sprite, THING_LINE, (part) => part.rect(24, 8, 160, 134, (x, y, u, v) => {
    if (v < 0.06 && min(x - 24, 183 - x) < 5 - (y - 8)) return null;
    const hem = v > 0.42 && v < 0.45;
    return tone(canvas, (v < 0.42 ? 0.94 - v * 0.3 : 0.62) - (hem ? 0.4 : 0) - u * 0.1 + (cloth(x / 7, y / 60) - 0.5) * 0.2);
  }));
  piece(sprite, canvas[0], (part) => part.ellipse(104, 88, 25, 16, (x, y, u, v) => (u * u + v * v > 0.76 ? canvas[1] : canvas[4])));
  apple(sprite, 104, 90, 8);
  write(sprite, 'TOKO', 104, 112, 3, wood[2]);
  board(sprite, 18, 138, 170, 11, { ramp: wood, seed: 92, base: 0.62, line: THING_LINE, nails: true });
  for (const x of [22, 176]) board(sprite, x, 74, 8, 68, { ramp: wood, seed: x, base: 0.56 });
  wheel(sprite, 56, 158, 25);
  wheel(sprite, 150, 156, 28);
  sprite.outline(THING_LINE);
  return sprite;
}

saveGroup('shop', [
  { name: 'shop', sprite: shop(), foot: [MIDDLE, GROUND], solid: [[LEFT - MIDDLE, -150, RIGHT - LEFT, 150], [-180, -10, 120, 32], [-52, -4, 76, 24], [152, -20, 58, 22]], shadow: [[14, -16, 200, 40], [-118, 14, 66, 12], [-12, 22, 46, 8]], door: [(DOOR.left + DOOR.right) / 2 - MIDDLE, 0] },
  { name: 'wagon', sprite: wagon(), foot: [100, 182], solid: [[-78, -30, 166, 30]], shadow: [[8, -8, 92, 18]] },
]);
