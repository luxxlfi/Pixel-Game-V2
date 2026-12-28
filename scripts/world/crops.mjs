/** What grows on the farm, the crates full of it, the sign at the closed land, and the woman who trades at the shop. Also draws the pictures of the items in the bag. Run: node scripts/world/crops.mjs */
import { savePng } from '../png.mjs';
import { piece } from './art.mjs';
import { saveGroup } from './atlas.mjs';
import { board } from './garden.mjs';
import { Sprite, THING_LINE, ramps, tone } from './kit.mjs';

const ICONS = 'assets/items';
/** Name in the game, name of the pictures, and how many there are. Trees are drawn larger. */
const FIELD = [
  ['radish', 'radish', 3], ['carrot', 'carrot', 3], ['champignon', 'white', 3], ['shiitake', 'brown', 3], ['corn', 'corn', 3], ['sunflower', 'sunflower', 3],
  ['broccoli', 'broccoli', 4], ['zucchini', 'zucchini', 4], ['melon', 'melon', 4], ['pineapple', 'pineapple', 4],
];
const TREES = [['banana', 5], ['coconut', 5]];

/** Something that grows or stands with its foot at the middle of its lower edge. */
const standing = (name, sprite, rest = {}) => ({ name, sprite, foot: [Math.round(sprite.width / 2), sprite.height - 1], ...rest });
const plants = [
  ...FIELD.flatMap(([name, art, count]) => Array.from({ length: count }, (_, step) => {
    const sprite = piece(`${art}-${step}`, 2);
    return standing(`${name}-${step}`, sprite, { shadow: [[2, -2, Math.round(sprite.width * 0.4), 5]] });
  })),
  ...TREES.flatMap(([name, count]) => Array.from({ length: count }, (_, step) => {
    const sprite = piece(`${name}-${step}`, 3);
    return standing(`${name}-${step}`, sprite, { shadow: [[4, -4, [12, 18, 36, 54, 54][step], [5, 7, 11, 16, 16][step]]] });
  })),
];

const crates = ['zucchini', 'pineapple', 'melon', 'broccoli', 'brown', 'white'].map((art) => {
  const name = { brown: 'shiitake', white: 'champignon' }[art] ?? art;
  const sprite = piece(`crate-${art}`, 2);
  const half = Math.round(sprite.width / 2);
  return standing(`crate-${name}`, sprite, { solid: [[-half, -26, half * 2, 26]], shadow: [[4, -6, half + 4, 11]] });
});

/** A board with two plants on it: this land can become a garden for them. */
function landSign(...plants) {
  const sprite = new Sprite(96, 104);
  for (const x of [20, 69]) sprite.rect(x, 40, 7, 62, (px, y, u) => tone(ramps.beam, 0.62 - u * 0.36));
  board(sprite, 6, 8, 84, 54, { seed: 5, base: 0.62, nails: true });
  sprite.rect(14, 16, 68, 38, (x, y, u, v) => tone(ramps.cream, 0.74 - v * 0.14 - (Math.min(x - 14, y - 16, 81 - x, 53 - y) < 2 ? 0.24 : 0)));
  plants.forEach(([art, scale], index) => {
    const picture = piece(art, scale);
    sprite.draw(picture, Math.round(31.5 + index * 33 - picture.width / 2), Math.round(35 - picture.height / 2));
  });
  sprite.outline(THING_LINE);
  return sprite;
}

/** Her eyes, closed: the skin over them, and the line of the lashes. Boxes in the painted picture. */
const LASHES = '#2b1a1f';
const EYES = { front: [[18, 35, 27, 42], [37, 35, 46, 42]], right: [[44, 35, 51, 41]], left: [[13, 35, 20, 41]], back: [] };
function seller(view) {
  const open = piece(`seller-${view}`);
  const closed = piece(`seller-${view}`);
  for (const [left, top, right, bottom] of EYES[view]) {
    const skin = open.get(Math.round((left + right) / 2), bottom + 2);
    closed.rect(left, top, right - left + 1, bottom - top + 1, (x, y) => (closed.has(x, y) ? skin : null));
    for (let x = left + 1; x < right; x += 1) closed.set(x, bottom - 2 - (x === left + 1 || x === right - 1 ? 1 : 0), LASHES);
  }
  // Breathing out: everything above the hips sinks by one pixel.
  const low = new Sprite(open.width, open.height);
  const hips = 88;
  for (let y = 0; y < open.height; y += 1) for (let x = 0; x < open.width; x += 1) low.set(x, y, open.get(x, y > hips ? y : y - 1));
  return { name: `seller-${view}`, frames: [open, low, closed], foot: [32, open.height - 3], ...(view === 'front' && { solid: [[-20, -12, 40, 14]], shadow: [[4, -2, 24, 8]] }) };
}

/** The ground of the farm, which the game puts together while the player works on it. */
const soil = [['farm-soil', 'soil'], ['farm-soil-hole', 'soil-hole']].map(([name, art]) => ({ name, sprite: piece(art, 3), foot: [0, 0] }));

function hoe() {
  const sprite = new Sprite(48, 60);
  sprite.stroke([[10, 55], [34, 10]], 5, (x, y, along, across) => tone(ramps.beam, 0.66 - across * 0.3));
  sprite.polygon([[30, 5], [38, 8], [46, 24], [40, 26], [31, 14]], (x, y, u, v) => tone(ramps.metal, 0.84 - v * 0.44));
  sprite.outline(THING_LINE);
  return sprite;
}

// ---------------------------------------------------------------- Pictures in the bag

const SIZE = 48;
/** What is harvested: the painted picture and how large it is shown. There is no single carrot, so the whole plant takes its place. */
const PRODUCE = {
  radish: ['food-radish', 5], carrot: ['carrot-2', 2], champignon: ['food-white', 4], shiitake: ['food-brown', 4], corn: ['food-corn', 3], sunflower: ['food-sunflower', 3],
  broccoli: ['food-broccoli', 3], zucchini: ['food-zucchini', 3], melon: ['food-melon', 2], pineapple: ['food-pineapple', 2], banana: ['food-banana', 3], coconut: ['food-coconut', 4],
};
const middle = (icon, sprite, x = SIZE / 2, y = SIZE / 2) => icon.draw(sprite, Math.round(x - sprite.width / 2), Math.round(y - sprite.height / 2));

const CLOTH = ['#7d5a34', '#a57c48', '#c79d62', '#dfbb80', '#efd6a2'];
/** A small bag tied at the top, with a picture of what will grow from it. */
function seedBag([art, scale, part]) {
  const icon = new Sprite(SIZE, SIZE);
  icon.polygon([[14, 13], [34, 13], [42, 26], [42, 40], [37, 45], [11, 45], [6, 40], [6, 26]], (x, y, u, v) => tone(CLOTH, 0.86 - u * 0.36 - v * 0.24));
  icon.polygon([[13, 3], [20, 6], [24, 3], [28, 6], [35, 3], [32, 13], [16, 13]], (x, y, u, v) => tone(CLOTH, 0.9 - u * 0.3 - v * 0.3));
  icon.rect(14, 11, 20, 4, (x, y, u) => ramps.red[u < 0.4 ? 4 : 3]);
  icon.ellipse(24, 30, 15, 13, (x, y, u, v) => (u * u + v * v > 0.8 ? CLOTH[1] : '#fbf1d6'));
  const picture = piece(art, scale);
  if (part) {
    const [left, top, width, height] = part.map((value) => value * scale);
    const cut = new Sprite(width, height);
    cut.draw(picture, -left, -top);
    middle(icon, cut, 24, 30);
  } else middle(icon, picture, 24, 30);
  icon.outline(THING_LINE);
  return icon;
}
/** On the bag: the painted picture as small as it fits, or a part of it: left, top, width, height. */
const ON_BAG = {
  radish: ['food-radish', 2], carrot: ['carrot-2', 2, [2, 13, 10, 11]], champignon: ['food-white', 2], shiitake: ['food-brown', 2], corn: ['corn-2', 1], sunflower: ['sunflower-2', 2, [0, 0, 12, 13]],
  broccoli: ['food-broccoli', 2], zucchini: ['food-zucchini', 1], melon: ['food-melon', 1], pineapple: ['food-pineapple', 1], banana: ['food-banana', 1], coconut: ['food-coconut', 2],
};
const icons = Object.entries(PRODUCE).flatMap(([name, [art, scale]]) => {
  const icon = new Sprite(SIZE, SIZE);
  middle(icon, piece(art, scale));
  return [[name, icon], [`seed-${name}`, seedBag(ON_BAG[name])]];
});
for (const [name, sprite] of icons) {
  const data = Buffer.alloc(SIZE * SIZE * 4);
  sprite.pixels.forEach((value, pixel) => { if (value >= 0) data.writeUInt32BE(((value << 8) | 255) >>> 0, pixel * 4); });
  savePng(`${ICONS}/${name}.png`, { width: SIZE, height: SIZE, data }, { small: true });
}

/** What the player holds up: the harvest a little larger than in life, and a small bag with a spot in the colour of its plant. */
const HELD = { radish: 3, carrot: 2, champignon: 3, shiitake: 2, corn: 2, sunflower: 2, broccoli: 2, zucchini: 2, melon: 2, pineapple: 2, banana: 2, coconut: 2 };
const SPOT = { radish: '#c8324a', carrot: '#d9762b', champignon: '#d9d6cb', shiitake: '#6b3b34', corn: '#e8c24a', sunflower: '#f0a92e', broccoli: '#3f8a45', zucchini: '#8fae35', melon: '#f0b03c', pineapple: '#a8703c', banana: '#e6cf55', coconut: '#4a3b38' };
function smallBag(spot) {
  const sprite = new Sprite(24, 28);
  sprite.polygon([[7, 9], [17, 9], [21, 15], [21, 23], [18, 26], [6, 26], [3, 23], [3, 15]], (x, y, u, v) => tone(CLOTH, 0.86 - u * 0.36 - v * 0.24));
  sprite.polygon([[6, 2], [10, 4], [14, 4], [18, 2], [16, 8], [8, 8]], (x, y, u) => tone(CLOTH, 0.9 - u * 0.4));
  sprite.rect(7, 7, 10, 2, ramps.red[3]);
  sprite.ellipse(12, 17.5, 5, 4.5, spot);
  sprite.outline(THING_LINE);
  return sprite;
}
const inHand = (name, sprite) => ({ name: `held-${name}`, sprite, foot: [Math.round(sprite.width / 2), Math.round(sprite.height / 2)] });
const held = Object.keys(PRODUCE).flatMap((name) => [inHand(name, piece(PRODUCE[name][0], HELD[name])), inHand(`seed-${name}`, smallBag(SPOT[name]))]);

saveGroup('crops', [
  ...plants,
  ...crates,
  ...[
    [['food-radish', 4], ['food-white', 4]],
    [['food-broccoli', 3], ['food-pineapple', 2]],
    [['food-banana', 3], ['food-coconut', 3]],
  ].map((plants, index) => standing(`land-sign-${index + 1}`, landSign(...plants), { shadow: [[4, -3, 44, 7]] })),
  ...['front', 'right', 'left', 'back'].map(seller),
  ...soil,
  ...held,
  { name: 'hoe', sprite: hoe(), foot: [10, 55] },
]);
