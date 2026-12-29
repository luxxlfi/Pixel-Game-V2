// The stone house, the home of the player from level 2 on. Positions are in pixels of both pieces of art/stone.png, which show the
// house from outside and its rooms. The furniture is part of the picture: walls lists the ground that it covers, up to its upper
// edge, so that nobody can stand behind it. y is the line on which a thing stands.

/** The name in front of the sprites of this house, and the sprite that says how much of the ground it covers. */
export const [look, building] = ['stone', 'stone-open'];
/** The rooms reach further than the roof, so they only show while that is open. */
export const wideRooms = true;
/** The spot of the picture that stands on the map: the middle of the door. */
export const FOOT = [374, 788];
/** Left, top, width and height: the leaf of the door, the frame around it, the steps in front of it, and the fire in the stove. */
export const LEAF = [330, 637, 89, 140];
export const FRAME = { lintel: [308, 633, 134, 29], posts: [[311, 660, 22, 130], [419, 660, 22, 130]] };
export const STEPS = [300, 785, 151, 42];
export const FIRE = [159, 255, 49, 32];
/** The shed at the side stands further back than the front of the house, so it is a sprite of its own: its corner, and its foot. */
export const SHED = { left: 689, top: 484, foot: [749, 741] };
export const CHIMNEY = [138, 126];
/** The bench beside the house. It is a thing of the plot, because the wall of the open house reaches as far as this. */
export const BENCH = [0, 612, 57, 128];

/** [name, x, y] */
export const furniture = [['stone-fire', 183, 287]];
/** Fades away together with the roof. */
export const fading = [['stone-shed', ...SHED.foot]];
/** The three places on the rack, from the left. */
export const rack = [[588, 553], [615, 553], [644, 553]];
/** What shows while the chests are open. */
export const lids = [['stone-lid', 584, 387], ['stone-lid', 640, 387]];
/** Where the tools for the farm are to be seen: in the shed only. */
export const tools = [];

/** Left, top, width, height: the parts of the ground that count as indoors. */
export const inside = [
  [52, 255, 325, 455], [377, 536, 295, 174], [397, 244, 275, 151], [443, 382, 94, 163], [527, 538, 260, 43], [326, 701, 99, 88],
];
/** Nobody can walk here. */
export const walls = [
  // The walls at the back with everything that stands in front of them, as far up as the roof hides who walks behind the house, the walls between the rooms, and the ones around the house.
  [7, 150, 370, 139], [377, 150, 20, 393], [397, 150, 146, 118], [543, 150, 112, 189], [655, 150, 60, 105], [670, 150, 45, 248],
  [377, 382, 79, 161], [524, 382, 289, 161], [566, 486, 101, 76], [667, 434, 114, 143], [774, 382, 39, 255], [663, 576, 150, 61],
  [670, 575, 39, 213],
  [7, 150, 49, 638], [22, 703, 310, 85], [420, 703, 289, 85],
  // The kitchen, the workshop, the living room, and the bedroom.
  [324, 239, 60, 198], [62, 306, 90, 106], [62, 322, 153, 90], [220, 346, 39, 48], [86, 390, 39, 47], [148, 390, 42, 47],
  [61, 439, 52, 58],
  [56, 481, 166, 137], [65, 575, 51, 57], [61, 640, 51, 70], [109, 645, 111, 65], [220, 668, 49, 42],
  [475, 660, 70, 50], [563, 642, 109, 68], [614, 556, 58, 154], [555, 338, 113, 52], [394, 309, 47, 81],
  // The shed and the pots outside.
  [688, 621, 119, 123], [244, 788, 52, 31], [447, 788, 57, 31],
];
/** Nobody can walk here while the door is closed. */
export const door = [330, 766, 91, 24];
/** What the player can do in the box. */
export const actions = [
  { kind: 'door', box: [322, 788, 104, 93], label: 'Buka pintu' },
  { kind: 'wardrobe', box: [397, 263, 98, 46], label: 'Buka lemari' },
  { kind: 'rack', box: [550, 549, 120, 67], label: 'Rak pancing' },
  { kind: 'chest', box: [482, 320, 84, 80], label: 'Buka kotak' },
];
