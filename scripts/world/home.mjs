// The inside of the player's house. Positions are in cells of 48 pixels, from the top left. y is the line on which a thing stands.
import { FLOOR, paintRoom } from './room.mjs';

export const CELL = 48;
export const [COLUMNS, ROWS] = [15, 12];
/** Paints the ground instead of grass and paths. */
export const paint = paintRoom;

const [left, right, top, bottom, doorLeft, doorRight] = [FLOOR.left, FLOOR.right, FLOOR.top, FLOOR.bottom, ...FLOOR.door].map((pixels) => pixels / CELL);

/** [name, x, y] */
export const things = [
  ['bed', 2.3, 7], ['nightstand', 3.95, 4.72], ['fireplace', 7.5, 4.5], ['fire', 7.5, 4.52], ['cupboard', 12.2, 4.4], ['house-plant', 13.5, 4.75],
  ['rod-stand', 9.95, 4.55],
  ['table', 11.3, 8.6], ['stool', 9.5, 8.3], ['stool', 11.9, 9.35], ['chest', 2.05, 9], ['barrel', 1.6, 10.7], ['sack', 2.7, 10.75],
];
/** The rod stands here until the player takes it. */
export const rod = [9.95, 4.56];

export const start = { x: 7.5, y: 10.3 };
export const exits = [{ box: [doorLeft, bottom - 0.12, doorRight - doorLeft, 1], to: 'plot', arrive: [27, 14.75], facing: 'front', door: true }];
export const actions = [{ kind: 'rod', box: [9.1, 4.4, 1.7, 1.6], label: 'Ambil pancing' }];
export const walls = [[0, 0, COLUMNS, top], [0, 0, left, ROWS], [right, 0, COLUMNS - right, ROWS], [0, bottom, doorLeft, ROWS - bottom], [doorRight, bottom, COLUMNS - doorRight, ROWS - bottom]];

export const [water, paths, laterPaths, fields, crops, meadows, fences, areas, lilies, animals, butterflies, woods, treeless, jetties, notices, fish, laterThings, people] = Array.from({ length: 18 }, () => []);
export const [scatter, glints, bridge, waves] = [0, 0, null, null];
