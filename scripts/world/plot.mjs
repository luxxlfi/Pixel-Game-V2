// Where everything on the player's own plot stands. Positions are in cells of 48 pixels, from the top left. y is the line on which a thing stands.
import * as home from './home.mjs';
import { random } from './kit.mjs';

export const CELL = 48;
export const [COLUMNS, ROWS] = [54, 45];

/** The fence around the plot, with the gate on the road. */
const [LEFT, TOP, RIGHT, BOTTOM, GATE] = [7, 6, 47, 31, 27];

/** The pond where the player fishes from the first level. */
export const water = [{ points: [[35, 26.1], [38.6, 25.5], [42, 26]], width: 7.2 }];
export const jetties = [[36, 22.1]];
/** Name of the animation of the waves on this water. map.mjs draws it. */
export const waves = 'pond-waves';
/** Fish that swim around below the surface: the middle of the round, and how far it goes to the sides and up and down. */
export const fish = [[35.2, 27.2, 1.9, 1.1], [39.4, 25, 2.1, 1], [42.2, 26.8, 1.8, 1.3], [38.8, 27.8, 2.4, 0.9]];
export const bridge = null;

export const paths = [
  { points: [[27, 13.7], [27, 20], [27, 31], [27, 46.5]], width: 2 },
  // Across the plot, to the four parts of the land.
  { points: [[8.6, 20], [18, 20.1], [27, 20], [36, 20.1], [45.4, 20]], width: 1.7 },
  { points: [[36, 20], [36, 21.8]], width: 1.4 },
  // The road to the city.
  { points: [[27, 35], [36, 35.1], [46, 34.9], [56, 35]], width: 2 },
];
export const laterPaths = [];
export const fields = [];
export const crops = [];

/** Small flowers in the grass: x, y, radius x, radius y, colours. */
export const meadows = [
  [31.4, 17.4, 1.8, 1.2, ['white', 'yellow']], [22.6, 17.2, 1.8, 1.4, ['pink', 'white']], [29.8, 23.4, 1, 1.8, ['blue', 'white']], [43, 21.7, 1.4, 0.6, ['yellow', 'white', 'pink']],
  [15, 34.6, 5, 1.8, ['white', 'yellow', 'pink']], [38, 38.4, 6, 1.4, ['blue', 'white']],
];

/** [name, x, y] */
export const things = [
  // The house.
  ['cabin', 26.2, 13.5], ['pot-pink', 25.3, 14], ['pot-yellow', 28.6, 14], ['barrel-water', 30.1, 14.1], ['firewood-pile', 32, 14.2], ['lantern-post', 29, 16.6], ['mailbox', 25.4, 16.4],
  ['axe-stump', 32.2, 16.4], ['bench', 23, 15.6], ['flower-box', 22.6, 14.1],
  // The pond.
  ['bucket', 34.7, 21.9], ['crate', 38, 21.7], ['willow', 45.6, 22.4], ['reeds-1', 31.7, 24.4], ['reeds-2', 32.4, 29], ['reeds-1', 45.6, 25], ['reeds-2', 41.4, 30.2], ['reeds-1', 36.4, 30.2], ['rock-2', 34, 30.3], ['rock-1', 46.1, 28.4], ['bench', 40.8, 21.7],
  // The gate and the roads.
  ['lamp-post', 25.3, 31.7], ['lamp-post', 28.7, 31.7], ['signpost', 28.9, 33.6], ['lamp-post', 36, 33.6], ['road-barrier', 45.2, 35.5], ['crate', 45.4, 36.5], ['rock-6', 45.4, 33.6], ['rock-7', 45.6, 32.4], ['crate-large', 47.6, 34.4],
  ['lamp-post', 28.7, 38.8], ['bush-4', 24.9, 33.4],
];

function fence() {
  const pieces = [];
  const run = (from, to, y) => {
    for (let x = from; x <= to; x += 1) pieces.push([x === from ? 'fence-end-left' : x === to ? 'fence-end-right' : 'fence', x, y]);
  };
  run(LEFT, RIGHT, TOP);
  run(LEFT, GATE - 2, BOTTOM);
  run(GATE + 2, RIGHT, BOTTOM);
  for (let y = TOP + 1; y <= BOTTOM; y += 1) pieces.push(['fence-side', LEFT, y], ['fence-side', RIGHT, y]);
  return pieces;
}
export const fences = fence();

/** What grows wild on a part of the land that is still closed: rows of bushes, stones and wood, close together. */
function wilderness([left, top, width, height], seed) {
  const next = random(seed);
  const high = ['bush-1', 'bush-2', 'bush-3', 'bush-5', 'bush-6', 'rock-3', 'rock-4', 'rock-5', 'stump', 'log-branches', 'log-hollow', 'dead-tree', 'bush-1', 'bush-2'];
  const low = ['grass-tall', 'grass-blue', 'grass-buds', 'fern-1', 'fern-2', 'fern-3', 'mushrooms-brown', 'mushrooms-red'];
  const cover = [];
  let last = '';
  for (let y = top + 0.9, row = 0; y <= top + height; y += 0.95, row += 1) {
    for (let x = left + (row % 2 ? 0.8 : 1.5); x <= left + width - 0.6; x += 1.55) {
      const kinds = (next() < 0.72 ? high : low).filter((kind) => kind !== last);
      last = kinds[Math.floor(next() * kinds.length)];
      cover.push([last, x + (next() - 0.5) * 0.5, y + (next() - 0.5) * 0.3]);
    }
  }
  return cover;
}

/** The parts of the land that open with the level of the plot. Until then nobody can walk there, and cover lies on them. */
const parts = [
  { box: [8.2, 7.6, 11.4, 10.6], level: 2, text: 'Lahan ini masih penuh semak. Baca papannya buat buka kebun.' },
  { box: [34.6, 7.6, 11.4, 10.6], level: 3, text: 'Lahan ini belum terbuka.' },
  { box: [8.2, 21.8, 13.8, 8.2], level: 4, text: 'Lahan ini belum terbuka.' },
];
/** The sign that sells the garden. It goes together with the bushes. */
const SIGN = [17.4, 18.1];
export const areas = parts.map((part, index) => {
  const cover = wilderness(part.box, 60 + index);
  if (part.level !== 2) return { ...part, cover };
  return { ...part, cover: [...cover.filter(([, x, y]) => Math.abs(x - SIGN[0]) > 1.7 || y < SIGN[1] - 1.4), ['land-sign', ...SIGN]] };
});
/** The upper left corner of the garden. FIELD in src/data/farm.ts says how many cells it has. */
export const field = [9, 9];

export const lilies = [['lily-1', 33.2, 25.4], ['lily-2', 33.9, 26.1], ['lily-2', 33.4, 28.2], ['lily-1', 43.6, 28.2], ['lily-2', 44.4, 27.4], ['lily-1', 42.9, 24], ['lily-2', 38.2, 29.1]];
/** [kind, x, y, width, height]: animals walk around in a part of the map. */
export const animals = [['dog', 23.4, 16.8, 2.2, 1.6], ['duck', 28.8, 22.2, 2, 2.6], ['duck', 28.8, 22.2, 2, 2.6], ['rabbit', 11, 33.4, 9, 2.4]];
export const butterflies = [['white', 31.4, 17], ['pink', 22.6, 17], ['blue', 30, 23.4], ['yellow', 43, 21.8], ['white', 15, 34.2]];

/** The player starts in front of the door. */
export const start = { x: 27, y: 15 };

/** The forest around the plot: left, top, width, height and the distance between the trees. */
export const woods = [[-0.4, 1.8, 55, 3.6, 2.4], [-0.6, 5, 6, 36, 2.5], [49, 5, 6, 27, 2.5], [50, 41.6, 5, 5, 2.5], [-0.4, 41.4, 25, 5, 2.4], [30.6, 41.9, 19, 5, 2.4]];
export const treeless = [[20.6, 2.6, 13.4, 9]];
export const [scatter, glints] = [900, 34];

/** Walking into the box of an exit leads to a spot on another map. */
export const exits = [{ box: [25.6, 44.1, 2.8, 1], to: 'village', arrive: [36.4, 3.9], facing: 'front' }];
/** A message that shows while the player is in the box. */
export const notices = [{ box: [40.6, 33.4, 4.8, 3.4], text: 'Jalan ke kota belum dibuka.' }];
/** Closed for the player, besides everything that is solid itself. */
export const walls = [[44.3, 31, 1.2, 14], [47, 29.6, 7, 1]];
/** The cabin above is the house of the player: it opens up when somebody goes in. */
export const house = home;
/** until: only below this level of the plot. */
export const actions = [{ kind: 'land', box: [15.6, 18.2, 3.6, 2.7], label: 'Baca papan', until: 2 }];
export const [laterThings, removed] = [[], []];
export const formerSprites = {};
