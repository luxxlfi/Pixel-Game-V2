import type { ItemId } from './items';

/** Sizes of the garden in cells. Its place on the map is field in scripts/world/plot.mjs. */
export const FIELD = { columns: 10, rows: 8, cell: 48 };
/** The level of the plot from which there is a garden, what it costs, and the gift for the start. */
export const GARDEN_LEVEL = 2;
export const GARDEN_PRICE = 1000;
export const GARDEN_GIFT = { id: 'seed-radish', count: 5 } as const;

export type CropId = 'radish' | 'carrot' | 'champignon' | 'shiitake' | 'corn' | 'sunflower' | 'broccoli' | 'zucchini' | 'melon' | 'pineapple' | 'banana' | 'coconut';
export type SeedId = `seed-${CropId}`;

export interface Crop {
  id: CropId;
  /** Name of the plant, and of what it gives. */
  label: string;
  produce: string;
  /** Coins for one bag of seeds, and for one piece of the harvest. */
  seedPrice: number;
  price: number;
  /** Seconds from watering to the next step. */
  seconds: number;
  /** The picture for every step. The last one is ripe. */
  steps: number[];
  /** The step to which it goes back after a harvest. null: it is gone. */
  back: number | null;
  /** Trees need room around them, and nobody can walk through their trunk. */
  tree: boolean;
}

const once = { steps: [0, 1, 2], back: null, tree: false };
/** Picture 3 is the plant without its fruit. */
const again = { steps: [0, 1, 3, 2], back: 2, tree: false };
const tree = { steps: [0, 1, 2, 3, 4], back: 3, tree: true };

/** From the cheapest to the most expensive. */
export const CROPS: Crop[] = [
  { id: 'radish', label: 'Lobak', produce: 'Lobak', seedPrice: 5, price: 9, seconds: 30, ...once },
  { id: 'carrot', label: 'Wortel', produce: 'Wortel', seedPrice: 8, price: 16, seconds: 50, ...once },
  { id: 'champignon', label: 'Jamur Putih', produce: 'Jamur Putih', seedPrice: 12, price: 24, seconds: 75, ...once },
  { id: 'shiitake', label: 'Jamur Cokelat', produce: 'Jamur Cokelat', seedPrice: 18, price: 36, seconds: 100, ...once },
  { id: 'corn', label: 'Jagung', produce: 'Jagung', seedPrice: 25, price: 52, seconds: 140, ...once },
  { id: 'sunflower', label: 'Bunga Matahari', produce: 'Kuaci', seedPrice: 40, price: 85, seconds: 200, ...once },
  { id: 'broccoli', label: 'Brokoli', produce: 'Brokoli', seedPrice: 60, price: 20, seconds: 120, ...again },
  { id: 'zucchini', label: 'Zukini', produce: 'Zukini', seedPrice: 90, price: 28, seconds: 150, ...again },
  { id: 'melon', label: 'Melon', produce: 'Melon', seedPrice: 140, price: 42, seconds: 200, ...again },
  { id: 'pineapple', label: 'Nanas', produce: 'Nanas', seedPrice: 200, price: 60, seconds: 260, ...again },
  { id: 'banana', label: 'Pisang', produce: 'Pisang', seedPrice: 400, price: 110, seconds: 300, ...tree },
  { id: 'coconut', label: 'Kelapa', produce: 'Kelapa', seedPrice: 600, price: 160, seconds: 400, ...tree },
];

export const getCrop = (id: CropId) => CROPS.find((crop) => crop.id === id)!;
export const isCrop = (id: unknown): id is CropId => CROPS.some((crop) => crop.id === id);
export const seedOf = (id: CropId): SeedId => `seed-${id}`;
export const isSeed = (id: unknown): id is SeedId => typeof id === 'string' && id.startsWith('seed-') && isCrop(id.slice(5));
export const cropOfSeed = (id: SeedId) => getCrop(id.slice(5) as CropId);

/** One cell of tilled earth. */
export interface Patch {
  crop: CropId | null;
  step: number;
  /** When it was watered, in milliseconds since 1970. null: it is dry, and nothing grows. */
  wet: number | null;
}
/** Every cell that is tilled, by its place in the garden. */
export type Farm = Record<string, Patch>;

export const cellKey = (column: number, row: number) => `${column},${row}`;
export const cellOf = (key: string) => key.split(',').map(Number) as [number, number];
export const isInField = (column: number, row: number) => Number.isInteger(column) && Number.isInteger(row) && column >= 0 && row >= 0 && column < FIELD.columns && row < FIELD.rows;

const EMPTY: Patch = { crop: null, step: 0, wet: null };
/** Where the last owner has already tilled the ground. */
export const newFarm = (): Farm => Object.fromEntries([2, 3, 4].flatMap((row) => [3, 4, 5, 6].map((column) => [cellKey(column, row), EMPTY])));

const lastStep = (crop: CropId) => getCrop(crop).steps.length - 1;
export const isRipe = ({ crop, step }: Patch) => crop !== null && step >= lastStep(crop);
/** Seconds until the next step, or null if nothing is growing. */
export const secondsLeft = ({ crop, wet }: Patch, now: number) => (crop === null || wet === null ? null : Math.max(0, getCrop(crop).seconds - Math.max(0, now - wet) / 1000));

/** What has become of a cell by now. Water lasts for one step, also while the game is closed. */
export function grown(patch: Patch, now: number): Patch {
  if (patch.crop === null || isRipe(patch) || secondsLeft(patch, now) !== 0) return patch;
  return { ...patch, step: patch.step + 1, wet: null };
}

/** Trees do not stand closer than this many cells. */
const TREE_ROOM = 2;
const isCrowded = (farm: Farm, key: string, crop: Crop) => {
  const [column, row] = cellOf(key);
  return crop.tree && Object.entries(farm).some(([other, patch]) => {
    const [x, y] = cellOf(other);
    return other !== key && patch.crop !== null && getCrop(patch.crop).tree && Math.abs(x - column) <= TREE_ROOM && Math.abs(y - row) <= TREE_ROOM;
  });
};

/** What can be done with a cell, or why nothing can. */
export type Work = 'till' | 'plant' | 'water' | 'harvest';
export type Deed = Work | 'no-seed' | 'crowded' | 'growing' | 'full';
export const isWork = (deed: Deed): deed is Work => deed === 'till' || deed === 'plant' || deed === 'water' || deed === 'harvest';

/** held: what the player has in the hand. hasRoom: whether something still fits into the bag. */
export function deedFor(farm: Farm, key: string, held: ItemId | null, hasRoom: (crop: CropId) => boolean, now: number): Deed {
  if (!farm[key]) return 'till';
  const patch = grown(farm[key], now);
  if (patch.crop === null) {
    if (!isSeed(held)) return 'no-seed';
    return isCrowded(farm, key, cropOfSeed(held)) ? 'crowded' : 'plant';
  }
  if (isRipe(patch)) return hasRoom(patch.crop) ? 'harvest' : 'full';
  return patch.wet === null ? 'water' : 'growing';
}

/** The farm after the work on one cell. */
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

/** Reads a farm from a save. Whatever does not make sense is left out. */
export function normalizeFarm(value: unknown): Farm {
  if (!value || typeof value !== 'object') return {};
  const farm: Farm = {};
  for (const [key, saved] of Object.entries(value as Record<string, unknown>)) {
    const [column, row] = cellOf(key);
    if (!isInField(column, row) || !saved || typeof saved !== 'object') continue;
    const { crop, step, wet } = saved as Record<string, unknown>;
    farm[cellKey(column, row)] = isCrop(crop)
      ? { crop, step: Math.min(lastStep(crop), typeof step === 'number' && step > 0 ? Math.floor(step) : 0), wet: typeof wet === 'number' && Number.isFinite(wet) ? wet : null }
      : EMPTY;
  }
  return farm;
}
