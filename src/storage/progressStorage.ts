import { FISH, FIRST_ROD, RODS, type FishId, type RodId } from '../data/items';

export type FishCount = Partial<Record<FishId, number>>;

/** What the player owns. Everything that reads or writes it goes through this file, so that it can move to a server later. */
export interface Progress {
  coins: number;
  /** In the bag. */
  fish: FishCount;
  /** In the bag, also the one in the player's hand. From the simplest to the best, like everywhere below. */
  rods: RodId[];
  holding: RodId | null;
  /** On the rack in the house. */
  rack: RodId[];
  /** In the chest in the house. */
  chest: { fish: FishCount; rods: RodId[] };
}

export const PROGRESS_KEY = 'pixel-world:progress';
const SCHEMA_VERSION = 2;

export const newProgress = (): Progress => ({ coins: 0, fish: {}, rods: [], holding: null, rack: [FIRST_ROD], chest: { fish: {}, rods: [] } });

const wholeNumber = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);

function countFish(value: unknown): FishCount {
  const fish = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return Object.fromEntries(FISH.map(({ id }) => [id, wholeNumber(fish[id])]).filter(([, count]) => count));
}

function normalizeProgress(value: unknown): Progress {
  if (!value || typeof value !== 'object') return newProgress();
  const saved = value as Partial<Record<keyof Progress, unknown>>;
  const chest = (saved.chest && typeof saved.chest === 'object' ? saved.chest : {}) as Partial<Record<keyof Progress['chest'], unknown>>;
  // Every rod is in one place only. The first one is on the rack if it is nowhere else, as for a new player.
  const left = new Set(RODS.map(({ id }) => id));
  const take = (list: unknown) => RODS.map(({ id }) => id).filter((id) => Array.isArray(list) && list.includes(id) && left.delete(id));
  const [rods, stored, onRack] = [take(saved.rods), take(chest.rods), take(saved.rack)];
  return {
    coins: wholeNumber(saved.coins),
    fish: countFish(saved.fish),
    rods,
    holding: rods.find((id) => id === saved.holding) ?? null,
    rack: left.has(FIRST_ROD) ? [FIRST_ROD, ...onRack] : onRack,
    chest: { fish: countFish(chest.fish), rods: stored },
  };
}

export function readProgress(): Progress {
  try {
    return normalizeProgress(JSON.parse(window.localStorage.getItem(PROGRESS_KEY) ?? 'null'));
  } catch {
    return newProgress();
  }
}

export function writeProgress(progress: Progress): void {
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify({ schemaVersion: SCHEMA_VERSION, ...progress }));
  } catch {
    // Without storage the game goes on, it only forgets everything when it is closed.
  }
}
