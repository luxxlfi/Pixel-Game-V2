import type { Work } from './farm';

/**
 * The level of the player grows with experience (EXP), which comes from fishing, the gardens, and felling trees. It decides what the player may buy:
 * see needs in farm.ts, house.ts, and items.ts. The level of the plot, also in farm.ts, is something else: that one is bought with coins.
 */
export const TOP_LEVEL = 50;
/** Experience from the start of one level to the next: 50, 100, 170, 260, 370, 500... */
const stepAfter = (level: number) => 10 * level * level + 20 * level + 20;
/** The experience with which every level starts, from level 1 on. */
const STARTS = [0];
for (let level = 1; level < TOP_LEVEL; level += 1) STARTS.push(STARTS[level - 1] + stepAfter(level));

/** The experience with which this level starts. */
export const startOf = (level: number) => STARTS[Math.min(level, TOP_LEVEL) - 1];
export const levelOf = (xp: number) => STARTS.filter((start) => start <= xp).length;
/** How far the player is in its level. size: the experience from here to the next level, or null at the top. */
export function standing(xp: number): { level: number; done: number; size: number | null } {
  const level = levelOf(xp);
  return { level, done: xp - startOf(level), size: level < TOP_LEVEL ? stepAfter(level) : null };
}

/** Coins for the first new levels. The first garden costs as many as level 2 brings. */
const FIRST_BONUSES: Record<number, number> = { 2: 1000, 3: 2000, 4: 5000, 5: 10_000 };
/** Coins for reaching this level. */
export const bonusOf = (level: number) => FIRST_BONUSES[level] ?? level * 50;
/** Coins for every level after the first of these, up to the second. */
export const bonusBetween = (from: number, to: number) => {
  let sum = 0;
  for (let level = from + 1; level <= to; level += 1) sum += bonusOf(level);
  return sum;
};

/** Experience for the work in a garden. A harvest and a fish have their own, see farm.ts and items.ts. */
export const WORK_XP: Record<Exclude<Work, 'harvest'>, number> = { till: 1, plant: 1, water: 1 };
/** Experience for a tree that falls. */
export const FELL_XP = 20;
