import { FISH, RODS, type FishId, type RodId } from '../data/items';

/** What the player owns. Everything that reads or writes it goes through this file, so that it can move to a server later. */
export interface Progress {
  coins: number;
  fish: Partial<Record<FishId, number>>;
  rods: RodId[];
  /** The rod in the player's hand. */
  holding: RodId | null;
}

export const PROGRESS_KEY = 'pixel-world:progress';
const SCHEMA_VERSION = 1;

export const newProgress = (): Progress => ({ coins: 0, fish: {}, rods: [], holding: null });

const wholeNumber = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);

function normalizeProgress(value: unknown): Progress {
  if (!value || typeof value !== 'object') return newProgress();
  const saved = value as Partial<Record<keyof Progress, unknown>>;
  const fish = (saved.fish && typeof saved.fish === 'object' ? saved.fish : {}) as Record<string, unknown>;
  const rods = RODS.map(({ id }) => id).filter((id) => Array.isArray(saved.rods) && saved.rods.includes(id));
  return {
    coins: wholeNumber(saved.coins),
    fish: Object.fromEntries(FISH.map(({ id }) => [id, wholeNumber(fish[id])]).filter(([, count]) => count)),
    rods,
    holding: rods.find((id) => id === saved.holding) ?? null,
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
