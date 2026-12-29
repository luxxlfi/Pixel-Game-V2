import type { ItemId } from './items';

export type CropId = 'radish' | 'carrot' | 'champignon' | 'shiitake' | 'corn' | 'sunflower' | 'broccoli' | 'zucchini' | 'melon' | 'pineapple' | 'banana' | 'coconut';
export type SeedId = `seed-${CropId}`;

export type Tier = 1 | 2 | 3;

export interface Crop {
  id: CropId;
  /** In which garden it grows. */
  tier: Tier;
  /** Name of the plant, and of what it gives. */
  label: string;
  produce: string;
  /** Coins for one bag of seeds, and for one piece of the harvest. */
  seedPrice: number;
  price: number;
  /** How many pieces one harvest gives. */
  gives: number;
  /** Experience for one harvest. */
  xp: number;
  /** Seconds from watering to the next step. */
  seconds: number;
  /** The picture for every step. The last one is ripe. */
  steps: number[];
  /** The step to which it goes back after a harvest. null: it is gone. */
  back: number | null;
  /** A tree that only an axe brings down: how much wood it gives in every step. 0: it can still be pulled out. */
  wood?: number[];
}

const once = { tier: 1 as const, gives: 1, steps: [0, 1, 2], back: null };
/** Picture 3 is the plant without its fruit. */
const again = { tier: 2 as const, gives: 3, steps: [0, 1, 3, 2], back: 2 };
/** Trees. Nobody can walk through their trunk. */
const tree = { tier: 3 as const, gives: 5, steps: [0, 1, 2, 3, 4], back: 3 };

/** From the cheapest to the most expensive. */
export const CROPS: Crop[] = [
  { id: 'radish', label: 'Lobak', produce: 'Lobak', seedPrice: 5, price: 9, seconds: 30, xp: 4, ...once },
  { id: 'carrot', label: 'Wortel', produce: 'Wortel', seedPrice: 8, price: 16, seconds: 50, xp: 5, ...once },
  { id: 'champignon', label: 'Jamur Putih', produce: 'Jamur Putih', seedPrice: 12, price: 24, seconds: 75, xp: 6, ...once },
  { id: 'shiitake', label: 'Jamur Cokelat', produce: 'Jamur Cokelat', seedPrice: 18, price: 36, seconds: 100, xp: 8, ...once },
  { id: 'corn', label: 'Jagung', produce: 'Jagung', seedPrice: 25, price: 52, seconds: 140, xp: 10, ...once },
  { id: 'sunflower', label: 'Bunga Matahari', produce: 'Kuaci', seedPrice: 40, price: 85, seconds: 200, xp: 14, ...once },
  { id: 'broccoli', label: 'Brokoli', produce: 'Brokoli', seedPrice: 60, price: 20, seconds: 120, xp: 12, ...again },
  { id: 'zucchini', label: 'Zukini', produce: 'Zukini', seedPrice: 90, price: 28, seconds: 150, xp: 15, ...again },
  { id: 'melon', label: 'Melon', produce: 'Melon', seedPrice: 140, price: 42, seconds: 200, xp: 20, ...again },
  { id: 'pineapple', label: 'Nanas', produce: 'Nanas', seedPrice: 200, price: 60, seconds: 260, xp: 26, ...again },
  { id: 'banana', label: 'Pisang', produce: 'Pisang', seedPrice: 400, price: 110, seconds: 300, xp: 45, ...tree, wood: [0, 0, 1, 2, 2] },
  { id: 'coconut', label: 'Kelapa', produce: 'Kelapa', seedPrice: 600, price: 160, seconds: 400, xp: 60, ...tree, wood: [0, 0, 2, 4, 4] },
];

export const getCrop = (id: CropId) => CROPS.find((crop) => crop.id === id)!;
export const isCrop = (id: unknown): id is CropId => CROPS.some((crop) => crop.id === id);
export const seedOf = (id: CropId): SeedId => `seed-${id}`;
export const isSeed = (id: unknown): id is SeedId => typeof id === 'string' && id.startsWith('seed-') && isCrop(id.slice(5));
export const cropOfSeed = (id: SeedId) => getCrop(id.slice(5) as CropId);

/** A garden for the plants of one tier. It opens with a level of the plot. */
export interface Land {
  tier: Tier;
  label: string;
  level: number;
  /** The level that the player needs for opening it. */
  needs: number;
  /** Coins for opening it, and the seeds that come with it. */
  price: number;
  gift: { id: SeedId; count: number };
  /** How many beds it has, how many cells of the map one of them is wide and deep, and how far it is from one bed to the next. */
  columns: number;
  rows: number;
  size: number;
  pitch: [number, number];
}

/** Side of a cell of the map in world pixels. */
export const CELL = 48;
/** Where the lands lie on the map is in gardens of scripts/world/plot.mjs. */
export const LANDS: Land[] = [
  { tier: 1, label: 'Kebun Tier 1', level: 2, needs: 2, price: 1000, gift: { id: 'seed-radish', count: 5 }, columns: 10, rows: 8, size: 1, pitch: [1, 1] },
  { tier: 2, label: 'Kebun Tier 2', level: 3, needs: 5, price: 5000, gift: { id: 'seed-broccoli', count: 3 }, columns: 4, rows: 4, size: 1, pitch: [3, 3] },
  { tier: 3, label: 'Kebun Tier 3', level: 4, needs: 10, price: 15_000, gift: { id: 'seed-banana', count: 1 }, columns: 6, rows: 2, size: 2, pitch: [4, 3.5] },
];
export const getLand = (tier: Tier) => LANDS.find((land) => land.tier === tier)!;
/** The highest level that a plot can have. */
export const MAX_LEVEL = Math.max(...LANDS.map(({ level }) => level));

/** One bed: a cell of tilled earth in the first garden, and a place that is already prepared in the others. */
export interface Patch {
  crop: CropId | null;
  step: number;
  /** When it was watered, in milliseconds since 1970. null: it is dry, and nothing grows. */
  wet: number | null;
}
/** Every bed that is tilled, by its tier and its place: '1:3,2'. */
export type Farm = Record<string, Patch>;

export const bedKey = (tier: Tier, column: number, row: number) => `${tier}:${column},${row}`;
export function bedOf(key: string): { tier: Tier; column: number; row: number } {
  const [tier, column, row] = key.split(/[:,]/).map(Number);
  return { tier: tier as Tier, column, row };
}
export const isBed = (tier: Tier, column: number, row: number) => {
  const land = LANDS.find((one) => one.tier === tier);
  return land !== undefined && Number.isInteger(column) && Number.isInteger(row) && column >= 0 && row >= 0 && column < land.columns && row < land.rows;
};

const EMPTY: Patch = { crop: null, step: 0, wet: null };
/** The beds that are there when a land opens. In the first garden they are a few cells in the middle, and the player tills the rest. */
export function newBeds(tier: Tier): Farm {
  const { columns, rows } = getLand(tier);
  const all = Array.from({ length: columns * rows }, (_, index) => [index % columns, Math.floor(index / columns)]);
  const ready = tier === 1 ? all.filter(([column, row]) => column >= 3 && column <= 6 && row >= 2 && row <= 4) : all;
  return Object.fromEntries(ready.map(([column, row]) => [bedKey(tier, column, row), EMPTY]));
}

const lastStep = (crop: CropId) => getCrop(crop).steps.length - 1;
export const isRipe = ({ crop, step }: Patch) => crop !== null && step >= lastStep(crop);
/** Seconds until the next step, or null if nothing is growing. */
export const secondsLeft = ({ crop, wet }: Patch, now: number) => (crop === null || wet === null ? null : Math.max(0, getCrop(crop).seconds - Math.max(0, now - wet) / 1000));

/** What has become of a bed by now. Water lasts for one step, also while the game is closed. */
export function grown(patch: Patch, now: number): Patch {
  if (patch.crop === null || isRipe(patch) || secondsLeft(patch, now) !== 0) return patch;
  return { ...patch, step: patch.step + 1, wet: null };
}

/** What can be done with a bed, or why nothing can. */
export type Work = 'till' | 'plant' | 'water' | 'harvest';
export type Deed = Work | 'no-hoe' | 'no-seed' | 'other-tier' | 'no-can' | 'dry-can' | 'growing' | 'full';
export const isWork = (deed: Deed): deed is Work => deed === 'till' || deed === 'plant' || deed === 'water' || deed === 'harvest';

/** held: what the player has in the hand. water: how often the can still waters a bed. hasRoom: whether a harvest still fits into the bag. */
export function deedFor(farm: Farm, key: string, held: ItemId | null, water: number, hasRoom: (crop: CropId) => boolean, now: number): Deed {
  if (!farm[key]) return held === 'hoe' ? 'till' : 'no-hoe';
  const patch = grown(farm[key], now);
  if (patch.crop === null) {
    if (!isSeed(held)) return 'no-seed';
    return cropOfSeed(held).tier === bedOf(key).tier ? 'plant' : 'other-tier';
  }
  if (isRipe(patch)) return hasRoom(patch.crop) ? 'harvest' : 'full';
  if (patch.wet !== null) return 'growing';
  if (held !== 'watering-can') return 'no-can';
  return water > 0 ? 'water' : 'dry-can';
}

/** The farm after the work on one bed. */
export function workOn(farm: Farm, key: string, deed: Work, held: ItemId | null, now: number): Farm {
  if (deed === 'till') return { ...farm, [key]: EMPTY };
  const patch = farm[key] && grown(farm[key], now);
  if (!patch) return farm;
  if (deed === 'plant' && isSeed(held)) return { ...farm, [key]: { crop: cropOfSeed(held).id, step: 0, wet: null } };
  if (deed === 'water') return { ...farm, [key]: { ...patch, wet: now } };
  if (deed === 'harvest' && patch.crop) {
    const { back } = getCrop(patch.crop);
    return { ...farm, [key]: back === null ? EMPTY : { ...patch, step: back, wet: null } };
  }
  return farm;
}

/** How much wood stands on a bed. */
export function woodOn(farm: Farm, key: string, now: number): number {
  const { crop, step } = farm[key] ? grown(farm[key], now) : EMPTY;
  return crop === null ? 0 : getCrop(crop).wood?.[step] ?? 0;
}
/** How a plant that stays after its harvest can be taken away, to make room for something else. null: it cannot, or there is no such plant. */
export function removalOf(farm: Farm, key: string, now: number): 'pull' | 'chop' | null {
  const crop = farm[key]?.crop;
  if (crop == null || getCrop(crop).back === null) return null;
  return woodOn(farm, key, now) ? 'chop' : 'pull';
}
export const clearBed = (farm: Farm, key: string): Farm => ({ ...farm, [key]: EMPTY });

/**
 * Reads the beds of a plot of this level from a save. Whatever does not make sense is left out.
 * misplaced: seeds of plants that stand in the garden of another tier, from before every tier had its own.
 */
export function normalizeFarm(value: unknown, level: number): { farm: Farm; misplaced: SeedId[] } {
  const open = LANDS.filter((land) => land.level <= level);
  const saved = Object.entries((value && typeof value === 'object' ? value : {}) as Record<string, unknown>);
  const misplaced: SeedId[] = [];
  const farm: Farm = {};
  for (const { tier } of open) {
    // The beds of the higher tiers are always there. The first garden only starts with some if nothing was saved.
    if (tier !== 1 || !value) Object.assign(farm, newBeds(tier));
  }
  for (const [name, patch] of saved) {
    // Until version 5 there was one garden, and its keys had no tier.
    const { tier, column, row } = bedOf(name.includes(':') ? name : `1:${name}`);
    if (!isBed(tier, column, row) || !open.some((land) => land.tier === tier) || !patch || typeof patch !== 'object') continue;
    const { crop, step, wet } = patch as Record<string, unknown>;
    const fits = isCrop(crop) && getCrop(crop).tier === tier;
    if (isCrop(crop) && !fits) misplaced.push(seedOf(crop));
    farm[bedKey(tier, column, row)] = fits
      ? { crop, step: Math.min(lastStep(crop), typeof step === 'number' && step > 0 ? Math.floor(step) : 0), wet: typeof wet === 'number' && Number.isFinite(wet) ? wet : null }
      : EMPTY;
  }
  return { farm, misplaced };
}
