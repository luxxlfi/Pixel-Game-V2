// The inside of the player's house. Positions are in pixels of the picture of the cabin, as in cabin.mjs, so that everything
// fits below its roof. y is the line on which a thing stands.

/** The name in front of the sprites of this house, and the sprite that says how much of the ground it covers. */
export const [look, building] = ['cabin', 'cabin'];
/** The roof covers the room, which shows through the open door. */
export const wideRooms = false;
/** The spot of the picture that stands on the map. */
export const FOOT = [236, 590];
/** The room behind the door: its floor, from the wall at the back to the wall in front, and the top of the wall at the back. */
export const MAIN = { left: 56, right: 428, top: 126, floor: 246, front: 572 };
/** The corner with the bed, which lies in the wing of the cabin and is open to the main room. */
export const WING = { left: 442, right: 538, top: 206, floor: 326, front: 538 };
/** How thick the walls are at the sides, and how high the wall in front stays when the roof is gone. */
export const [WALL, CUT] = [16, 24];
export const DOORWAY = [228, 320];

/** [name, x, y] */
export const furniture = [
  ['stove', 112, 286], ['stove-fire', 90, 287], ['steam', 88, 286.5], ['wardrobe', 226, 266], ['rod-rack', 354, 270],
  ['bed', 490, 456], ['nightstand', 411, 358], ['chest', 494, 508], ['house-plant', 80, 538],
];
/** What shows while the chest is open. */
export const lids = [['chest-open', 494, 508]];
/** What fades away together with the roof. */
export const fading = [];
/** Where the tools for the farm are to be seen: in the shed only. */
export const tools = [];
/** The three places on the rack, from the left. */
export const rack = [[326, 270], [354, 270], [382, 270]];

/** Left, top, width, height: the parts of the ground that count as indoors. */
export const inside = [[40, 246, 402, 336], [428, 326, 124, 220]];
/** Nobody can walk here. */
export const walls = [
  [28, 200, 418, 46], [28, 200, 28, 392], [428, 200, 18, 126], [428, 280, 138, 46], [538, 280, 28, 276], [446, 538, 120, 18], [428, 538, 18, 54],
  [28, 572, DOORWAY[0] - 28, 20], [DOORWAY[1], 572, 446 - DOORWAY[1], 20],
];
/** Nobody can walk here while the door is closed. */
export const door = [DOORWAY[0], 566, DOORWAY[1] - DOORWAY[0], 26];
/** What the player can do in the box. */
export const actions = [
  { kind: 'door', box: [226, 588, 96, 96], label: 'Buka pintu' },
  { kind: 'wardrobe', box: [178, 262, 96, 64], label: 'Buka lemari' },
  { kind: 'rack', box: [306, 262, 94, 64], label: 'Rak pancing' },
  { kind: 'chest', box: [418, 456, 122, 84], label: 'Buka kotak' },
];
