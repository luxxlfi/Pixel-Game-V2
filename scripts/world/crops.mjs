/** What grows on the farm, the crates full of it, the sign at the closed land, and the woman who trades at the shop. Also draws the pictures of the items in the bag. Run: node scripts/world/crops.mjs */
import { savePng } from '../png.mjs';
import { piece } from './art.mjs';
import { saveGroup } from './atlas.mjs';
import { board } from './garden.mjs';
import { Sprite, THING_LINE, ramps, tone } from './kit.mjs';
import { bladeOf, momentsOf, trails } from './swings.mjs';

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

/** The sign in front of the player's house, with the next house on it. */
function houseSign() {
  const sprite = new Sprite(96, 104);
  for (const x of [20, 69]) sprite.rect(x, 40, 7, 62, (px, y, u) => tone(ramps.beam, 0.62 - u * 0.36));
  board(sprite, 6, 8, 84, 54, { seed: 6, base: 0.62, nails: true });
  sprite.rect(14, 16, 68, 38, (x, y, u, v) => tone(ramps.cream, 0.74 - v * 0.14 - (Math.min(x - 14, y - 16, 81 - x, 53 - y) < 2 ? 0.24 : 0)));
  const [slate, stone] = [ramps.blue, ramps.stone];
  sprite.rect(32, 19, 5, 9, stone[2]);
  sprite.rect(30, 34, 36, 16, (x, y) => ((x + (y % 6 < 3 ? 0 : 3)) % 7 === 0 || y % 3 === 0 ? stone[2] : stone[3]));
  sprite.polygon([[33, 22], [63, 22], [69, 36], [27, 36]], (x, y) => ((x + (y % 4 < 2 ? 0 : 2)) % 5 === 0 || y % 2 === 0 ? slate[1] : slate[2]));
  sprite.polygon([[48, 25], [58, 38], [38, 38]], ramps.beam[3]);
  sprite.polygon([[48, 29], [54, 38], [42, 38]], stone[3]);
  sprite.rect(44, 39, 8, 11, ramps.beam[1]);
  sprite.rect(45, 40, 6, 10, ramps.beam[3]);
  for (const x of [33, 57]) sprite.rect(x, 40, 6, 6, ramps.yellow[4]);
  sprite.outline(THING_LINE);
  return sprite;
}

/** The ground of the farm, which the game puts together while the player works on it. */
const soil = [['farm-soil', 'soil'], ['farm-soil-hole', 'soil-hole']].map(([name, art]) => ({ name, sprite: piece(art, 3), foot: [0, 0] }));

/** The hoe. grip: where the hand is, angle: where the handle points (0 is right, 90 is up). blade: 1 when it is on the right of the handle, -1 on the left. */
function hoe(size, [gripX, gripY], angle, { length, below, blade = 1 }) {
  const sprite = new Sprite(...size);
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), -Math.sin((angle * Math.PI) / 180)];
  /** A spot along the handle, and pixels to the side of the blade. */
  const at = (along, side = 0) => [gripX + cos * along - sin * side * blade, gripY + sin * along + cos * side * blade];
  sprite.stroke([at(-below), at(length)], 5, (x, y, along, across) => tone(ramps.beam, 0.66 - across * 0.3));
  sprite.polygon([at(length + 2, -4), at(length + 3, 5), at(length - 4, 13), at(length - 14, 17), at(length - 16, 12), at(length - 6, 6), at(length - 5, -4)], (x, y, u, v) => tone(ramps.metal, 0.9 - v * 0.44));
  sprite.outline(THING_LINE);
  return sprite;
}
/** The can as the owner of the game painted it, with its spout at the right. */
const can = () => piece('can', 1, 'shed');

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
const tools = [['hoe', hoe([SIZE, SIZE], [14, 34], 56, { length: 29, below: 10 })], ['watering-can', new Sprite(SIZE, SIZE)]];
middle(tools[1][1], can());
for (const [name, sprite] of [...icons, ...tools]) {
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

const hoeing = momentsOf('till').map(([name, { angle, length }, side]) => ({ name: `hoe-${name}`, sprite: hoe([152, 152], [76, 76], angle, { length, below: 16, blade: bladeOf(side) }), foot: [76, 76] }));
/** Dust that rolls away to both sides from where the hoe hits. */
const dust = [[8, 7, 6], [16, 6, 9], [23, 4.5, 12], [28, 2.6, 14]].map(([away, size, up], picture) => {
  const sprite = new Sprite(76, 40);
  for (const side of [-1, 1]) {
    for (const [far, high, part] of [[1, 0, 1], [0.6, 0.55, 0.8], [0.25, 0.2, 0.6]]) {
      if (picture === 3 && part < 0.7) continue;
      const [x, y, radius] = [38 + side * away * far, 30 - up * high * 0.7, size * part];
      sprite.ellipse(x, y, radius, radius * 0.86, (px, py, u, v) => (u * 0.5 + v > 0.35 ? '#a98258' : u * 0.4 + v < -0.3 ? '#ead2a4' : '#cfae7c'));
    }
  }
  return sprite;
});

saveGroup('crops', [
  ...plants,
  ...crates,
  ...[
    [['food-radish', 4], ['food-white', 4]],
    [['food-broccoli', 3], ['food-pineapple', 2]],
    [['food-banana', 3], ['food-coconut', 3]],
  ].map((plants, index) => standing(`land-sign-${index + 1}`, landSign(...plants), { shadow: [[4, -3, 44, 7]] })),
  standing('house-sign', houseSign(), { shadow: [[4, -3, 44, 7]] }),
  ...soil,
  ...held,
  { name: 'hoe', sprite: hoe([56, 96], [16, 92], 84, { length: 80, below: 0 }), foot: [16, 93] },
  ...hoeing,
  ...trails('till', { colors: ['#b9a98a', '#ece2c6', '#fffdf2'] }),
  { name: 'dust', frames: dust, foot: [38, 32], rate: 14 },
  { name: 'held-hoe', sprite: hoe([80, 80], [30, 56], 68, { length: 46, below: 18 }), foot: [30, 56] },
  standing('watering-can', can(), { solid: [[-12, -8, 24, 9]], shadow: [[2, -2, 20, 5]] }),
  // The hand is at the handle on top.
  { name: 'held-watering-can', sprite: can(), foot: [19, 3] },
]);
