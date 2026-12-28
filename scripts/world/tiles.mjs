// Puts the supplied ground pictures together: patches with a soft edge, tilled earth, and roads of stones with grass along them.
// Everything here is measured in painted pixels. The ground shows each of them 3 pixels wide.
import { piece } from './art.mjs';

/** Side of the squares the pictures are made of, and of the quarters they are put together from. */
export const TILE = 16;
export const HALF = TILE / 2;

const light = { whole: piece('light'), hole: piece('light-hole') };
const soil = { whole: piece('soil'), hole: piece('soil-hole') };
const road = piece('road');
const edges = Object.fromEntries(['top', 'bottom', 'left', 'right'].map((side) => [side, piece(`road-${side}`)]));

/**
 * Colour of a spot on a patch of light grass, or -1. covered(column, row) tells which squares of 16 the patch covers.
 * The leaves at the edge need a whole square, so a patch has to be at least two squares wide everywhere.
 */
export function lightGrass(x, y, covered) {
  const [column, row] = [Math.floor(x / TILE), Math.floor(y / TILE)];
  if (!covered(column, row)) return -1;
  const [u, v] = [x - column * TILE, y - row * TILE];
  const [left, right, up, down] = [covered(column - 1, row), covered(column + 1, row), covered(column, row - 1), covered(column, row + 1)];
  // The hole in the middle of the picture is a missing corner. It takes the whole square, or only a quarter if there is an edge as well.
  const inside = left && right && up && down;
  const near = ([dx, dy]) => (dx < 0 ? left && u < HALF : right && u >= HALF) && (dy < 0 ? up && v < HALF : down && v >= HALF);
  // Where two patches only touch with their corners, two of them are missing, and each takes its own quarter.
  const missing = [[1, 1], [-1, 1], [1, -1], [-1, -1]].filter((way) => !covered(column + way[0], row + way[1]));
  const corner = missing.find((way) => (inside && missing.length === 1) || near(way));
  if (corner) return light.hole.pixels[((corner[1] < 0 ? TILE : 0) + v) * light.hole.width + (corner[0] < 0 ? TILE : 0) + u];
  return light.whole.pixels[((!up ? 0 : !down ? 2 : 1) * TILE + v) * light.whole.width + (!left ? 0 : !right ? 2 : 1) * TILE + u];
}

/** Colour of a spot on tilled earth, or -1. covered(column, row) tells which squares of 8 are tilled. */
export function tilledEarth(x, y, covered) {
  const [column, row] = [Math.floor(x / HALF), Math.floor(y / HALF)];
  if (!covered(column, row)) return -1;
  const [u, v] = [x - column * HALF, y - row * HALF];
  const inner = (at) => 2 + (((at % 4) + 4) % 4);
  const [left, right, up, down] = [covered(column - 1, row), covered(column + 1, row), covered(column, row - 1), covered(column, row + 1)];
  const from = ({ width, pixels }, i, j) => pixels[(j * HALF + v) * width + i * HALF + u];
  if (left && right && up && down) {
    const corner = [[1, 1, 1, 1], [-1, 1, 6, 1], [1, -1, 1, 6], [-1, -1, 6, 6]].find(([dx, dy]) => !covered(column + dx, row + dy));
    if (corner) return from(soil.hole, corner[2], corner[3]);
  }
  return from(soil.whole, !left ? 0 : !right ? 7 : inner(column), !up ? 0 : !down ? 7 : inner(row));
}

/** Colour of a spot in the middle of a road. The stones repeat after 48 pixels. */
export const roadStones = (x, y) => road.pixels[(y % road.height) * road.width + (x % road.width)];

/** How many rows of an edge of a road lie outside, on the grass. The rest covers the first stones. */
export const EDGE_OUT = 8;
export const EDGE_IN = edges.top.height - EDGE_OUT;
/**
 * The grass along a road. side: top, bottom, left, or right. along: how far along the road. row: 0 is the farthest outside.
 * Returns a colour, -1 for nothing, or ON_STONES where the stones stick out a little.
 */
export const ON_STONES = 1;
export const roadEdge = (side, along, row) => edges[side].pixels[row * edges[side].width + (along % edges[side].width)];
