import { accepts, addItem, ALL_PLACES, CARRIED, CHESTS, emptySlots, rodsIn, settle, type Inventory, type Place, type Slots } from '../data/inventory';
import { cropOfSeed, MAX_LEVEL, normalizeFarm, type Farm } from '../data/farm';
import { STONE_HOUSE } from '../data/house';
import { AXES, FISH, FIRST_ROD, isAxe, isItem, isRod, RODS, stackLimit, type ItemId } from '../data/items';

/** What the player owns. Everything that reads or writes it goes through this file, so that it can move to a server later. */
export interface Progress extends Inventory {
  coins: number;
  /** The level of the plot, which decides how much of its land is open. */
  level: number;
  /** The level of the house. */
  house: number;
  /** The beds of all gardens, and what grows there. */
  farm: Farm;
}

export const PROGRESS_KEY = 'pixel-world:progress';
const SCHEMA_VERSION = 7;

const nothing = (): Progress => ({ coins: 0, level: 1, house: 1, farm: {}, bag: emptySlots('bag'), bar: emptySlots('bar'), chest: emptySlots('chest'), chest2: emptySlots('chest2'), rack: emptySlots('rack'), hand: null });
const withFirstRod = (progress: Progress) => addItem(progress, { id: FIRST_ROD, count: 1 }, ['rack']).places;
export const newProgress = (): Progress => withFirstRod(nothing());

const wholeNumber = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);
const fieldsOf = (value: unknown) => (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;

/** Until version 2, a save counted the fish and listed the rods, without slots. What does not fit into the slots is paid out in coins. */
function fromCounts(saved: Record<string, unknown>): Progress {
  const chest = fieldsOf(saved.chest);
  let progress = nothing();
  let coins = wholeNumber(saved.coins);
  const stock = ({ rods, fish }: Record<string, unknown>, places: Place[], rodPlaces: Place[]) => {
    for (const { id } of RODS) {
      if (Array.isArray(rods) && rods.includes(id) && rodsIn(progress, ALL_PLACES).every((other) => other !== id)) progress = addItem(progress, { id, count: 1 }, rodPlaces).places;
    }
    for (const { id, price } of FISH) {
      const added = addItem(progress, { id, count: wholeNumber(fieldsOf(fish)[id]) }, places);
      progress = added.places;
      coins += added.left * price;
    }
  };
  stock(saved, [...CARRIED, 'chest'], ['bar']);
  stock(chest, ['chest', ...CARRIED], ['chest', ...CARRIED]);
  const hand = progress.bar.findIndex((stack) => stack !== null && stack.id === saved.holding);
  return { ...progress, coins, hand: hand < 0 ? null : hand };
}

function normalizeProgress(value: unknown): Progress {
  if (!value || typeof value !== 'object') return newProgress();
  const saved = fieldsOf(value);
  // Every rod and every axe is in one place only.
  const left = new Set<ItemId>([...RODS, ...AXES].map(({ id }) => id));
  const readSlots = (place: Place, slots = saved[place]): Slots => emptySlots(place).map((_empty, index) => {
    const { id, count } = fieldsOf(Array.isArray(slots) ? slots[index] : null);
    const amount = isItem(id) ? Math.min(wholeNumber(count), stackLimit(id)) : 0;
    return isItem(id) && amount && accepts(place, id) && (!(isRod(id) || isAxe(id)) || left.delete(id)) ? { id, count: amount } : null;
  });
  let progress: Progress;
  if (Array.isArray(saved.bag)) {
    const hand = typeof saved.hand === 'number' ? saved.hand : null;
    progress = settle({ ...nothing(), coins: wholeNumber(saved.coins), bar: readSlots('bar'), bag: readSlots('bag'), hand });
    for (const chest of CHESTS) progress = { ...progress, [chest]: readSlots(chest) };
  } else {
    progress = fromCounts(saved);
    for (const id of rodsIn(progress, ALL_PLACES)) left.delete(id);
  }
  // Until version 3, a save only listed the rods on the rack. Each had its own place there.
  const { rack } = saved;
  const listed = Array.isArray(rack) && rack.some((id) => typeof id === 'string');
  progress = { ...progress, rack: readSlots('rack', listed ? RODS.map(({ id }) => (rack.includes(id) ? { id, count: 1 } : null)) : rack) };
  // The first rod is on the rack if it is nowhere else, as for a new player.
  if (left.has(FIRST_ROD)) progress = withFirstRod(progress);
  const level = Math.max(1, Math.min(MAX_LEVEL, wholeNumber(saved.level)));
  const { farm, misplaced } = normalizeFarm(saved.farm, level);
  // Seeds that come out of the ground go into the bag, and are paid out if it is full.
  for (const id of misplaced) {
    const { places, left } = addItem(progress, { id, count: 1 });
    progress = { ...places, coins: places.coins + left * cropOfSeed(id).seedPrice };
  }
  // Until version 6, there was only the first house.
  const house = Math.max(1, Math.min(STONE_HOUSE.level, wholeNumber(saved.house)));
  return { ...progress, level, house, farm };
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
