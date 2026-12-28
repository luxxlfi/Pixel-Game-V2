// Where everything in the village stands. Positions are in cells of 48 pixels, from the top left. y is the line on which a thing stands.
export const CELL = 48;
export const [COLUMNS, ROWS] = [64, 48];

/** The river. */
export const water = [{ points: [[15.2, -2], [14.2, 4], [11, 10], [8.7, 17], [8.9, 24], [9.4, 28.5], [10.5, 34], [9.2, 41], [7.4, 50]], width: 4.5 }];
/** The bridge starts and ends on land. y is its middle. */
export const bridge = { x: 9.4, y: 28.6 };

export const paths = [
  { points: [[2.6, 25.4], [3.9, 27.9], [6.8, 28.6]], width: 1.5 },
  { points: [[12, 28.6], [17, 28.3], [22, 27.6], [28, 26.8], [34, 26]], width: 1.9 },
  { points: [[41, 26], [48, 26.7], [52.6, 28.7], [54, 31.4]], width: 1.8 },
  { points: [[54, 31.4], [54.5, 35.4]], width: 1.6 },
  { points: [[24.3, 14.7], [24.4, 18], [25.6, 22.5], [27.2, 26.6]], width: 1.5 },
  { points: [[41.8, 14.6], [41.5, 18], [40, 21], [38.2, 24]], width: 1.5 },
  { points: [[57.5, 13.9], [56.8, 17.6], [52.6, 21], [48.6, 24], [46.4, 26.2]], width: 1.4 },
  { points: [[28.4, 27], [26.4, 29.3], [24.5, 32.2]], width: 1.3 },
  { points: [[38.4, 28], [38.6, 31.5], [40.9, 34.6]], width: 1.3 },
  // The square around the well.
  { points: [[34.6, 25.7], [40.4, 25.7]], width: 7.6 },
];

/** Tilled earth: x, y, width, height. */
export const fields = [[18.2, 33.5, 5, 8.2], [25.8, 33.5, 5, 8.2], [48.6, 9.7, 4.6, 5.4]];
/** Rows of plants on them: x, y, how many next to each other, and what grows in every row. */
const rows = [
  [18.7, 34.35, 5, ['corn', 'corn', 'zucchini', 'zucchini', 'broccoli', 'carrot', 'radish', 'radish']],
  [26.3, 34.35, 5, ['sunflower', 'sunflower', 'corn', 'pineapple', 'pineapple', 'melon', 'melon', 'broccoli']],
  [49.2, 10.8, 4, ['corn', 'corn', 'corn', 'corn', 'corn']],
];

/** Small flowers in the grass: x, y, radius x, radius y, colours. */
export const meadows = [
  [29.6, 21, 2.6, 2.4, ['white', 'yellow', 'pink']], [46.4, 19.4, 2.4, 1.6, ['yellow', 'white', 'red']], [4.2, 32, 1.8, 2.6, ['blue', 'white', 'pink']],
  [23, 44.4, 6, 1.4, ['white', 'yellow', 'blue']], [38.8, 39.8, 5, 3.4, ['white', 'pink']], [20.4, 20.8, 2.8, 2.4, ['yellow', 'red', 'white']],
  [33.4, 17.6, 2, 1.8, ['blue', 'pink', 'white']], [59.4, 20.6, 2.4, 2, ['yellow', 'white']], [15.6, 41, 2, 2.4, ['pink', 'yellow']],
];

/** [name, x, y] */
export const things = [
  // The yard of the smith, see newHouses.
  ['cabin', 23.5, 14.5], ['firewood-pile', 29.2, 14.95], ['crate-coal', 18.1, 15.3], ['sack', 17, 15.5], ['crate-stack', 31.8, 13.5], ['crate-cloth', 34.4, 13.8],
  ['axe-stump', 31.4, 17], ['firewood-split', 33, 17.7], ['drying-net', 17.5, 19], ['rope-crate', 15.6, 16.8], ['rope', 19.9, 19.5], ['barrel-water', 27, 15.05], ['lantern-post', 26.2, 17.1],
  ['mailbox', 22.8, 17], ['pot-yellow', 25.9, 15], ['pot-pink', 22.6, 15], ['stakes-1', 14.6, 18.7], ['stakes-3', 15.8, 19], ['crate-carrots', 30.3, 15.9], ['sack-open', 28.5, 15.7],
  // The garden next to the shop, see newHouses.
  ['cottage', 42.5, 14.5], ['pot-blue', 40.4, 14.95], ['pot-pink', 43.4, 14.95], ['flower-box', 38.9, 14.9], ['flower-box', 45.1, 14.7], ['mailbox', 40.1, 17], ['barrel', 47.6, 14.4],
  ['bench', 44.4, 17.3], ['basket-fruit', 46.2, 16.2], ['watering-can', 38.1, 15.9], ['bush-3', 36.8, 14.6], ['bush-4', 47.9, 16.7], ['lantern-post', 42.8, 18.5],
  // The square with the market.
  ['well', 37.5, 25.5], ['stall-green', 31.9, 23.6], ['stall-red', 44, 23.3], ['fruit-cart', 44.4, 29.5], ['umbrella-table', 33, 30.2], ['umbrella-table', 35.9, 31], ['notice-board', 36.2, 21.7],
  ['lamp-post', 34.1, 22.6], ['lamp-post', 40.9, 24], ['lamp-post', 33.7, 28.1], ['lamp-post', 41.2, 29.2], ['bench', 41, 31.2], ['signpost', 29.6, 29], ['crate', 29.2, 23.2], ['crate-large', 29.6, 22.3],
  ['basket-vegetables', 34.2, 24], ['barrel', 46.8, 23.2], ['barrel', 47.6, 23.8], ['basket-fruit', 41.6, 23.9], ['pot-yellow', 34.8, 22.2], ['pot-blue', 38, 21.9], ['sack', 30.6, 24.3],
  // The vegetable field.
  ['scarecrow-1', 24.5, 42], ['wheelbarrow', 21, 31.9], ['basket-vegetables', 26.6, 32], ['basket-empty', 22.9, 32], ['watering-can', 28.4, 32.1], ['tool-rack', 18.6, 31.8], ['bucket', 23.2, 33.3],
  // The barn, the silo and the pen.
  ['barn', 54, 31.2], ['silo', 60.9, 30.3], ['hay-stack', 49.6, 32], ['hay-round', 47.4, 31], ['hay-round', 46, 32], ['cart', 59, 33], ['milk-can', 51.6, 31.7], ['milk-can', 51, 32], ['bucket', 56.4, 31.8],
  ['grain-sacks', 57.4, 31.9], ['pump', 47.6, 34], ['trough', 50, 38], ['hay-heap', 58.2, 37.6], ['hay-bale', 47.4, 43.4], ['hay-bale', 58.8, 43], ['trough', 56.8, 41.6],
  // The windmill.
  ['windmill', 57.5, 13.8], ['grain-sacks', 60.8, 14.7], ['grain-sack', 54.6, 14.5], ['crate-large', 61.4, 16], ['barrel', 60, 15.6], ['scarecrow-2', 48.6, 12],
  // The orchard.
  ['apple', 34.8, 37.2], ['apple', 38.9, 37.6], ['apple', 43, 37], ['apple', 34.6, 42.2], ['apple', 38.8, 42.6], ['apple', 42.9, 42], ['basket-fruit', 36.7, 38.2], ['basket-fruit', 41, 42.6],
  ['basket-empty', 40.8, 38], ['bench', 36.8, 34.8], ['crate', 44.6, 38.2],
  // Along the river and on the other side of the bridge.
  ['willow', 14.8, 22.6], ['willow', 13.9, 37.6], ['palm', 13.6, 43.2], ['magnolia', 4.3, 23.4], ['bench', 4.6, 25], ['twisted', 3.4, 36.6], ['blossom', 4.6, 15.6], ['mushrooms-red', 2.9, 31], ['mushrooms-red-small', 4.6, 30.5],
  ['mushrooms-red-small', 5.2, 32.4], ['mushrooms-red', 4, 33.4], ['mushrooms-brown', 2.6, 32.7], ['lavender', 5.6, 24], ['lavender', 6, 22.6], ['log-hollow', 3.4, 41.2], ['lamp-post', 13.4, 27.2], ['lamp-post', 5.3, 27],
  ['reeds-1', 12.4, 15.6], ['reeds-2', 11.7, 17.2], ['reeds-1', 6.1, 19.6], ['reeds-2', 6.3, 33], ['reeds-1', 7, 35.4], ['reeds-2', 13.3, 33.4], ['reeds-1', 12.6, 40.6], ['reeds-2', 11.8, 45.6], ['reeds-1', 6.6, 13.6],
  // Trees, stones and wood in the open.
  ['blossom', 33.4, 8.8], ['maple', 49.8, 19.4], ['old', 18.4, 25.2], ['blue', 60.6, 24.2], ['magnolia', 51.6, 25.6], ['sapling', 28.4, 19], ['sapling', 47, 21],
  ['sapling', 20.6, 24], ['rock-7', 60.8, 20.4], ['rock-4', 15.8, 11.6], ['rock-6', 32, 45], ['rock-3', 3.6, 19], ['rock-5', 17.4, 23.2], ['rock-1', 27.8, 30.7], ['rock-2', 43.2, 33.4], ['stump', 21.4, 22.6], ['log-branches', 56, 21.4],
  ['dead-tree', 19.4, 45], ['leaf-pile', 33.9, 21.9], ['leaf-pile', 51.4, 19.9], ['twigs', 20, 26.2], ['rock-3', 45, 44.6],
];

/** Floating leaves, sparkles and waves on the river, all below everything else. */
export const lilies = [['lily-1', 8.2, 20.6], ['lily-2', 9.4, 21.5], ['lily-2', 7.7, 22.2], ['lily-1', 10.6, 37.4], ['lily-2', 9.6, 38.3], ['lily-1', 12.2, 7], ['lily-2', 13.1, 7.8]];

/** [kind, x, y, width, height]: animals walk around in a part of the map. */
export const animals = [
  ['cow', 47, 38.6, 7, 5], ['cow-brown', 53, 38, 6.6, 5.4], ['sheep', 47, 39, 12, 4.6], ['sheep', 47, 39, 12, 4.6], ['sheep', 52, 37, 7, 6], ['pig', 51, 36.6, 5, 3.6], ['pig', 54, 39, 5, 4.4],
  ['hen', 48, 32.9, 5, 1.6], ['hen', 50, 32.9, 7, 1.6], ['hen-brown', 48, 32.9, 9, 1.6], ['rooster', 51, 32.6, 5, 1.8], ['chick', 49, 33.2, 3, 1.2], ['chick', 49.5, 33.2, 3, 1.2], ['chick', 50, 33.2, 3, 1.2],
  ['dog', 26.4, 17.2, 6.4, 2], ['duck', 13.2, 29.8, 1.8, 3], ['duck', 13.2, 29.8, 1.8, 3], ['rabbit', 2.8, 30, 2.8, 3], ['rabbit', 20.4, 43.6, 9, 1.8], ['rabbit', 33.2, 15.6, 3, 2.6],
];
/** [colour, x, y]: every butterfly stays around a spot. */
export const butterflies = [
  ['white', 29.6, 20.4], ['yellow', 28.8, 21.6], ['blue', 4.2, 31.6], ['pink', 46.4, 18.8], ['white', 33.4, 17.2], ['yellow', 23, 43.8], ['pink', 38.8, 39.4], ['blue', 20.4, 20.4], ['white', 45.2, 14], ['yellow', 58.8, 20], ['pink', 15.6, 40.4],
];

/** In front of the door of the cabin. Players start on their plot, this is only used without a known spot. */
export const start = { x: 24.3, y: 15.9 };

/** A plant in every cell. Most of them are ripe, and every fifth is still growing. */
export const crops = rows.flatMap(([left, top, count, kinds]) => kinds.flatMap((kind, row) => Array.from({ length: count }, (_, column) => [`${kind}-${(row * 3 + column) % 5 === 2 ? 1 : 2}`, left + column, top + row])));

/** A fence around a rectangle of cells, with an opening of one cell in its upper side. */
export function fenceAround(left, top, columns, rows, opening) {
  const pieces = [];
  const run = (from, to, y) => {
    for (let x = from; x <= to; x += 1) pieces.push([x === from ? 'fence-end-left' : x === to ? 'fence-end-right' : 'fence', x, y]);
  };
  run(left, opening - 1, top);
  run(opening + 1, left + columns, top);
  run(left, left + columns, top + rows);
  for (let y = top + 1; y <= top + rows; y += 1) pieces.push(['fence-side', left, y], ['fence-side', left + columns, y]);
  return pieces;
}
export const fences = [...fenceAround(17.5, 32.6, 14, 10, 24.5), ...fenceAround(45.5, 35.5, 15, 9, 54.5)];

/** The forest around the village: left, top, width, height and the distance between the trees. */
export const woods = [[-0.4, 1.6, 65, 3.4, 2.5], [-0.6, 5, 2.4, 43, 2.5], [62.6, 5, 2.2, 43, 2.5], [-0.4, 48.4, 65, 3.4, 2.3], [2, 5, 4, 6.5, 2.7], [15.6, 5.4, 1.6, 4.4, 2.4], [30, 5, 7, 2, 2.8], [47.8, 4.6, 5, 2.6, 2.8]];
/** No trees behind the cabin, where they would not be seen. */
export const treeless = [[18.4, 3.2, 10.2, 10.8]];
/** How often a small plant is tried at a random spot, and the number of sparkles on the water. */
export const [scatter, glints] = [1500, 90];

/** The road from the player's plot, made after the village was finished. */
export const laterPaths = [{ points: [[36.4, -1], [36.5, 6], [36.6, 13], [36.9, 17], [38.2, 20], [39.4, 21.8]], width: 1.4 }, { points: [[41.7, 16.6], [42.7, 15.8], [43.3, 14.7]], width: 1.4 }];
/** Walking into the box of an exit leads to a spot on another map. */
export const exits = [{ box: [34.8, 0, 3.2, 2.7], to: 'plot', facing: 'back' }];
export const arrivals = { plot: [36.4, 3.9] };
export const [jetties, walls, notices, areas] = [[], [], [], []];
export const [waves, gardens] = [null, []];
export const fish = [];
/**
 * The houses of the smith and the grocer took the place of two older ones. Plants and trees are still placed around the
 * older ones and what stood in front of them, so that they stay where they always were. After that these go.
 */
export const formerSprites = { cottage: {frames: [[0, 0, 472, 472]], solid: [[-217, -164, 300, 150], [83, -164, 136, 136]], shadow: []} };
export const removed = [['cabin', 23.5, 14.5], ['cottage', 42.5, 14.5], ['bush-3', 36.8, 14.6], ['flower-box', 38.9, 14.9], ['pot-blue', 40.4, 14.95], ['pot-pink', 43.4, 14.95], ['flower-box', 45.1, 14.7], ['bench', 44.4, 17.3], ['mailbox', 40.1, 17], ['watering-can', 38.1, 15.9]];
const newHouses = [['smithy', 24.3, 14.5], ['shop', 41.3, 14.5], ['wagon', 45.7, 18.4]];
/** The woman who trades for the shop, and what she sells. */
const market = [['seller-front', 41.1, 16.5], ['crate-pineapple', 39.75, 15.95], ['crate-melon', 38.7, 16], ['crate-zucchini', 38.5, 16.75], ['crate-broccoli', 39.45, 16.7], ['crate-champignon', 47.1, 19.15], ['crate-shiitake', 48, 18.95]];
/** The smith, who buys wood and sells axes, in front of his anvil. */
const forge = [['smith-front', 19.95, 16.6], ['axe-rack', 21.5, 16.3]];
/** The wolf that gives coins for fish. Like the houses it is placed after everything else. */
export const laterThings = [...newHouses, ...market, ...forge, ['wolf', 43.2, 25.3], ['coin-crate', 44.75, 25.35], ['fish-sign', 46.35, 25.2]];
/** What the player can do in the box: kind, and what the button says. */
export const actions = [{ kind: 'wolf', box: [42.1, 24.6, 3.8, 2.4], label: 'Kasih makan serigala' }, { kind: 'shop', box: [39.4, 16, 3.4, 2.3], label: 'Belanja di toko' }, { kind: 'smith', box: [18.5, 16, 3.9, 2.5], label: 'Temui pandai besi' }];
export const [house, axe] = [null, null];
