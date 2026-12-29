import { accepts, addItem, ALL_PLACES, CARRIED, CHESTS, countItem, emptySlots, rodsIn, settle, type Inventory, type Place, type Slots } from '../data/inventory';
import { cropOfSeed, LANDS, MAX_LEVEL, normalizeFarm, type Farm } from '../data/farm';
import { STONE_HOUSE } from '../data/house';
import { AXES, CAN_SIZE, FARM_TOOLS, FISH, FIRST_ROD, isItem, RODS, stackLimit, type ItemId } from '../data/items';
import { startOf } from '../data/level';
import { FINISHED } from '../data/tutorial';

/** What the player owns. Everything that reads or writes it goes through this file, so that it can move to a server later. */
export interface Progress extends Inventory {
  coins: number;
  /** Experience, which decides the level of the player: see src/data/level.ts. */
  xp: number;
  /** The level of the plot, which decides how much of its land is open. */
  level: number;
  /** The level of the house. */
  house: number;
  /** The beds of all gardens, and what grows there. */
  farm: Farm;
  /** How many beds the water in the can is still enough for. */
  water: number;
  /** The lesson of the tutorial that comes next: see src/data/tutorial.ts. */
  tutorial: number;
}

export const PROGRESS_KEY = 'pixel-world:progress';
const SCHEMA_VERSION = 10;

const nothing = (): Progress => ({ coins: 0, xp: 0, level: 1, house: 1, farm: {}, bag: emptySlots('bag'), bar: emptySlots('bar'), chest: emptySlots('chest'), chest2: emptySlots('chest2'), rack: emptySlots('rack'), shed: emptySlots('shed'), hand: null, water: CAN_SIZE, tutorial: 0 });
const withFirstRod = (progress: Progress) => addItem(progress, { id: FIRST_ROD, count: 1 }, ['rack']).places;
const withFarmTools = (progress: Progress, ids: ItemId[] = FARM_TOOLS.map(({ id }) => id)) => ids.reduce((now, id) => addItem(now, { id, count: 1 }, ['shed', ...CARRIED]).places, progress);
export const newProgress = (): Progress => withFarmTools(withFirstRod(nothing()));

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

/** The highest level that something the player owns needs. */
const neededLevel = (progress: Progress) => Math.max(
  ...LANDS.filter(({ level }) => level <= progress.level).map(({ needs }) => needs),
  progress.house >= STONE_HOUSE.level ? STONE_HOUSE.needs : 1,
  ...[...RODS, ...AXES].filter(({ id }) => countItem(progress, id, ALL_PLACES)).map(({ needs }) => needs),
);

/** Until version 9, there was no tutorial. Whoever has already done something does not need it. */
const isExperienced = ({ coins, xp, level, house, bag, bar, chest, rack }: Progress) => coins > 0 || xp > 0 || level > 1 || house > 1 || [...bag, ...bar, ...chest].some(Boolean) || rack.filter(Boolean).length > 1;

function normalizeProgress(value: unknown): Progress {
  if (!value || typeof value !== 'object') return newProgress();
  const saved = fieldsOf(value);
  // Every rod, every axe and every tool of the farm is in one place only.
  const single = new Set<ItemId>([...RODS, ...AXES, ...FARM_TOOLS].map(({ id }) => id));
  const left = new Set(single);
  const readSlots = (place: Place, slots = saved[place]): Slots => emptySlots(place).map((_empty, index) => {
    const { id, count } = fieldsOf(Array.isArray(slots) ? slots[index] : null);
    const amount = isItem(id) ? Math.min(wholeNumber(count), stackLimit(id)) : 0;
    return isItem(id) && amount && accepts(place, id) && (!single.has(id) || left.delete(id)) ? { id, count: amount } : null;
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
  // Until version 7, there was no shed.
  progress = { ...progress, shed: readSlots('shed'), water: saved.water === undefined ? CAN_SIZE : Math.min(CAN_SIZE, wholeNumber(saved.water)) };
  // The first rod is on the rack if it is nowhere else, and the tools of the farm are in the shed, as for a new player.
  if (left.has(FIRST_ROD)) progress = withFirstRod(progress);
  progress = withFarmTools(progress, FARM_TOOLS.map(({ id }) => id).filter((id) => left.has(id)));
  const level = Math.max(1, Math.min(MAX_LEVEL, wholeNumber(saved.level)));
  const { farm, misplaced } = normalizeFarm(saved.farm, level);
  // Seeds that come out of the ground go into the bag, and are paid out if it is full.
  for (const id of misplaced) {
    const { places, left } = addItem(progress, { id, count: 1 });
    progress = { ...places, coins: places.coins + left * cropOfSeed(id).seedPrice };
  }
  // Until version 6, there was only the first house.
  const house = Math.max(1, Math.min(STONE_HOUSE.level, wholeNumber(saved.house)));
  progress = { ...progress, level, house, farm };
  // Until version 8, there was no experience. Whoever already owns something starts at the level that it needs now.
  progress = { ...progress, xp: typeof saved.xp === 'number' ? wholeNumber(saved.xp) : startOf(neededLevel(progress)) };
  return { ...progress, tutorial: typeof saved.tutorial === 'number' ? Math.min(FINISHED, wholeNumber(saved.tutorial)) : isExperienced(progress) ? FINISHED : 0 };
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
