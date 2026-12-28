// Where everything on the player's own plot stands. Positions are in cells of 48 pixels, from the top left. y is the line on which a thing stands.
import * as home from './home.mjs';
import { random } from './kit.mjs';

export const CELL = 48;
export const [COLUMNS, ROWS] = [68, 45];

/** The fence around the plot, with the gate on the road. */
const [LEFT, TOP, RIGHT, BOTTOM, GATE] = [7, 6, 61, 31, 41];

/** The pond where the player fishes from the first level. */
export const water = [{ points: [[49, 26.1], [52.6, 25.5], [56, 26]], width: 7.2 }];
export const jetties = [[50, 22.1]];
/** Name of the animation of the waves on this water. map.mjs draws it. */
export const waves = 'pond-waves';
/** Fish that swim around below the surface: the middle of the round, and how far it goes to the sides and up and down. */
export const fish = [[49.2, 27.2, 1.9, 1.1], [53.4, 25, 2.1, 1], [56.2, 26.8, 1.8, 1.3], [52.8, 27.8, 2.4, 0.9]];
export const bridge = null;

export const paths = [
  { points: [[41, 13.7], [41, 20], [41, 31], [41, 46.5]], width: 2 },
  // Across the plot, to every part of the land.
  { points: [[8.8, 20.1], [15, 19.9], [23, 20], [32, 20.1], [41, 20], [50, 20.1], [59.4, 20]], width: 1.7 },
  { points: [[50, 20], [50, 21.8]], width: 1.4 },
  // The road to the city.
  { points: [[41, 35], [50, 35.1], [60, 34.9], [70, 35]], width: 2 },
];
export const laterPaths = [];
export const fields = [];
export const crops = [];

/** Small flowers in the grass: x, y, radius x, radius y, colours. */
export const meadows = [
  [45.4, 17.4, 1.8, 1.2, ['white', 'yellow']], [36.6, 17.2, 1.8, 1.4, ['pink', 'white']], [43.8, 23.4, 1, 1.8, ['blue', 'white']], [57, 21.7, 1.4, 0.6, ['yellow', 'white', 'pink']],
  [29, 34.6, 5, 1.8, ['white', 'yellow', 'pink']], [13.6, 36, 4, 1.6, ['blue', 'yellow']], [52, 38.4, 6, 1.4, ['blue', 'white']],
];

/** The first axe of the player is stuck in the block in front of the house. */
export const axe = [46.2, 16.4];

const SIGN = [44.2, 18.4];

/** [name, x, y] */
export const things = [
  // The house.
  ['cabin', 40.2, 13.5], ['pot-pink', 39.3, 14], ['pot-yellow', 42.6, 14], ['barrel-water', 44.1, 14.1], ['firewood-pile', 46, 14.2], ['lantern-post', 43, 16.6], ['mailbox', 39.4, 16.4],
  ['chopping-block', ...axe], ['bench', 37, 15.6], ['flower-box', 36.6, 14.1], ['house-sign', ...SIGN],
  // The pond.
  ['bucket', 48.7, 21.9], ['crate', 52, 21.7], ['willow', 59.6, 22.4], ['reeds-1', 45.7, 24.4], ['reeds-2', 46.4, 29], ['reeds-1', 59.6, 25], ['reeds-2', 55.4, 30.2], ['reeds-1', 50.4, 30.2], ['rock-2', 48, 30.3], ['rock-1', 60.1, 28.4], ['bench', 54.8, 21.7],
  // The gate and the roads.
  ['lamp-post', 39.3, 31.7], ['lamp-post', 42.7, 31.7], ['signpost', 42.9, 33.6], ['lamp-post', 50, 33.6], ['road-barrier', 59.2, 35.5], ['crate', 59.4, 36.5], ['rock-6', 59.4, 33.6], ['rock-7', 59.6, 32.4], ['crate-large', 61.6, 34.4],
  ['lamp-post', 42.7, 38.8], ['bush-4', 38.9, 33.4],
];

/** A fence from the left to the right, about one piece for every cell. */
export function fenceRow(from, to, y) {
  const count = Math.round(to - from);
  return Array.from({ length: count + 1 }, (_, index) => [index === 0 ? 'fence-end-left' : index === count ? 'fence-end-right' : 'fence', from + ((to - from) * index) / count, y]);
}
/** The fences at both sides. */
export const fenceSides = (left, right, from, to) => Array.from({ length: to - from + 1 }, (_, index) => [['fence-side', left, from + index], ['fence-side', right, from + index]]).flat();
export const fences = [...fenceRow(LEFT, RIGHT, TOP), ...fenceRow(LEFT, GATE - 2, BOTTOM), ...fenceRow(GATE + 2, RIGHT, BOTTOM), ...fenceSides(LEFT, RIGHT, TOP + 1, BOTTOM)];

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

/**
 * The parts of the land that open with the level of the plot. Until then nobody can walk there, and cover lies on them.
 * tier: the part becomes a garden, from this upper left corner. LANDS in src/data/farm.ts says how many beds it has, and at which level it opens.
 * sign: what sells it stands here, and goes together with the bushes. reach: from here the player can read it.
 */
const SIGN_TEXT = 'Lahan ini masih penuh semak. Baca papannya buat buka kebun.';
const parts = [
  { box: [22.2, 7.6, 11.4, 10.6], level: 2, tier: 1, corner: [23, 9], sign: [31.4, 18.1], reach: [29.6, 18.2, 3.6, 2.7] },
  { box: [8.2, 7.6, 12.8, 10.6], level: 3, tier: 2, corner: [10, 8], sign: [14.6, 18.1], reach: [12.8, 18.2, 3.6, 2.7] },
  { box: [8.2, 21.8, 27.8, 8.2], level: 4, tier: 3, corner: [11, 24.5], sign: [22, 23.2], reach: [20.2, 19.2, 3.6, 2.7] },
  // For animals, later.
  { box: [48.6, 7.6, 11.4, 10.6], level: 5, text: 'Lahan ini belum terbuka.' },
];
export const areas = parts.map(({ box, level, tier, sign, text = SIGN_TEXT }, index) => {
  const cover = wilderness(box, 60 + index);
  if (!sign) return { box, level, text, cover };
  const beside = ([, x, y]) => Math.abs(x - sign[0]) < 1.7 && Math.abs(y - sign[1]) < 1.4;
  return { box, level, text, cover: [...cover.filter((thing) => !beside(thing)), [`land-sign-${tier}`, ...sign]] };
});
const forSale = parts.filter(({ tier }) => tier);
/** The upper left corners of the gardens, by their tier. */
export const gardens = forSale.map(({ corner }) => corner);

export const lilies = [['lily-1', 47.2, 25.4], ['lily-2', 47.9, 26.1], ['lily-2', 47.4, 28.2], ['lily-1', 57.6, 28.2], ['lily-2', 58.4, 27.4], ['lily-1', 56.9, 24], ['lily-2', 52.2, 29.1]];
/** [kind, x, y, width, height]: animals walk around in a part of the map. */
export const animals = [['dog', 37.4, 16.8, 2.2, 1.6], ['duck', 42.8, 22.2, 2, 2.6], ['duck', 42.8, 22.2, 2, 2.6], ['rabbit', 25, 33.4, 9, 2.4]];
export const butterflies = [['white', 45.4, 17], ['pink', 36.6, 17], ['blue', 44, 23.4], ['yellow', 57, 21.8], ['white', 29, 34.2]];

/** The player starts in front of the door. */
export const start = { x: 41, y: 15 };

/** The forest around the plot: left, top, width, height and the distance between the trees. */
export const woods = [[-0.4, 1.8, 69, 3.6, 2.4], [-0.6, 5, 6, 36, 2.5], [63, 5, 6, 27, 2.5], [64, 41.6, 5, 5, 2.5], [-0.4, 41.4, 39, 5, 2.4], [44.6, 41.9, 19, 5, 2.4]];
export const treeless = [[34.6, 2.6, 13.4, 9]];
export const [scatter, glints] = [1130, 34];

/** Walking into the box of an exit leads to another map. */
export const exits = [{ box: [39.6, 44.1, 2.8, 1], to: 'village', facing: 'front' }];
/** Where the player stands who comes from that map. */
export const arrivals = { village: [41, 42.9] };
/** A message that shows while the player is in the box. */
export const notices = [{ box: [54.6, 33.4, 4.8, 3.4], text: 'Jalan ke kota belum dibuka.' }];
/** Closed for the player, besides everything that is solid itself. */
export const walls = [[58.3, 31, 1.2, 14], [61, 29.6, 7, 1]];
/** The cabin above is the house of the player: it opens up when somebody goes in. */
export const house = home;
export const axeActions = ([x, y]) => [{ kind: 'axe', box: [x - 1.6, y - 1.9, 3.2, 3.1], label: 'Ambil kapak' }];
/** until: only below this level of the plot. */
export const landActions = forSale.map(({ tier, level, reach }) => ({ kind: 'land', tier, box: reach, label: 'Baca papan', until: level }));
/** The sign in front of the house, which sells the next one. plot-2.mjs is the plot after that. */
export const actions = [...axeActions(axe), { kind: 'house', box: [SIGN[0] - 1.5, SIGN[1] - 0.6, 3, 2.4], label: 'Baca papan' }, ...landActions];
export const [laterThings, removed] = [[], []];
export const formerSprites = {};
