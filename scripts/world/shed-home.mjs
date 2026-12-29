// The shed for everything that belongs to the farm, above the first garden. Positions are in pixels of both pieces of art/shed.png,
// which show it from outside and from inside. As in stone-home.mjs, walls lists the ground that things cover, up to their upper
// edge, so that nobody can stand behind them. y is the line on which a thing stands.

/** The name in front of the sprites of this house, and the sprite that says how much of the ground it covers. */
export const [look, building] = ['shed', 'shed-open'];
/** The room reaches further than the walls outside, so it only shows while the roof is open. */
export const wideRooms = true;
/** The spot of the picture that stands on the map: the middle of the door. */
export const FOOT = [288, 485];
/** Left, top, width and height: the leaf of the door, the frame around it, and the steps in front of it. */
export const LEAF = [247, 346, 83, 136];
export const FRAME = { lintel: [226, 341, 124, 23], posts: [[228, 363, 18, 123], [330, 363, 17, 123]] };
export const STEPS = [222, 482, 132, 47];
/** What stands in front of the wall stays there while the roof is open: its outline, and its foot. */
export const YARD = {
  'shed-sacks': { outline: [[86, 467], [103, 468], [107, 452], [120, 448], [150, 449], [157, 454], [156, 470], [160, 500], [163, 510], [146, 517], [131, 517], [122, 530], [92, 530], [72, 522], [83, 494]], foot: [116, 529] },
  'shed-can': { outline: [[352, 480], [362, 479], [374, 492], [378, 475], [390, 472], [408, 484], [406, 498], [401, 503], [399, 518], [374, 518], [372, 506], [360, 496]], foot: [386, 517] },
  'shed-barrow': { outline: [[388, 465], [401, 466], [419, 480], [430, 471], [417, 459], [419, 451], [430, 454], [446, 470], [508, 484], [496, 512], [512, 526], [506, 538], [488, 548], [474, 536], [456, 526], [438, 536], [429, 530], [427, 508], [418, 492], [402, 474], [388, 472]], foot: [462, 546] },
};

/** [name, x, y] */
export const furniture = Object.entries(YARD).map(([name, { foot }]) => [name, ...foot]);
export const [fading, rack, lids] = [[], [], []];
/** Where the tools are to be seen while they are kept here. */
export const tools = [['hoe', 266, 243], ['watering-can', 301, 262]];

/** Left, top, width, height: the parts of the ground that count as indoors. */
export const inside = [[57, 228, 462, 191], [229, 419, 118, 66]];
/** Nobody can walk here. */
export const walls = [
  // The wall at the back with everything that stands in front of it, and the walls at the sides.
  [27, 0, 523, 246], [27, 0, 31, 485], [518, 0, 32, 485], [27, 419, 202, 66], [347, 419, 203, 66],
  // From the left: the bag of potatoes, the box of grain, the bags beside the door, the can, the small bag, the crate, the barrel, and the table.
  [113, 245, 56, 28], [57, 245, 58, 102], [57, 352, 158, 68], [278, 245, 47, 18], [353, 245, 38, 16], [457, 245, 61, 43], [417, 258, 61, 65], [466, 284, 53, 64], [373, 335, 145, 85],
  // Outside: the crates, the barrels and the firewood, the sacks with the tools, the can and the wheelbarrow.
  [7, 430, 72, 69], [522, 395, 84, 97], [73, 485, 138, 45], [355, 485, 55, 33], [390, 485, 122, 61],
];
/** Nobody can walk here while the door is closed. */
export const door = [LEAF[0], 463, LEAF[2], 24];
/** What the player can do in the box. */
export const actions = [
  { kind: 'door', box: [236, 485, 105, 93], label: 'Buka pintu' },
  { kind: 'shed', box: [115, 262, 303, 112], label: 'Buka gudang' },
];
