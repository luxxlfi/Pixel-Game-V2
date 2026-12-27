import type { WorldMap } from '../data/world';

/** The part of the ground that the player takes up. Its spot is the middle of the front edge. */
export const PLAYER_FOOT = { halfWidth: 13, depth: 10 };

/** Whether a foot of this size would stand on something that nobody can walk through, or outside the map. */
export function isSolid({ step, solid }: Pick<WorldMap, 'step' | 'solid'>, x: number, y: number, { halfWidth, depth }: typeof PLAYER_FOOT): boolean {
  for (let row = Math.floor((y - depth) / step); row <= Math.floor(y / step); row += 1) {
    for (let column = Math.floor((x - halfWidth) / step); column <= Math.floor((x + halfWidth) / step); column += 1) {
      const digit = solid[row]?.[column >> 2];
      if (digit === undefined || (parseInt(digit, 16) >> (3 - (column & 3))) & 1) return true;
    }
  }
  return false;
}
