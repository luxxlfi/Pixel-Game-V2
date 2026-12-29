import { useEffect, useMemo, useState } from 'react';
import { addItem, ALL_PLACES, axesIn, countItem, moveStack, removeItem, rodsIn, sendAll, sendStack, settle, TOOLS_FIRST, type Place, type Places, type SlotRef } from '../data/inventory';
import { bedOf, clearBed, CROPS, cropOfSeed, deedFor, getCrop, getLand, isSeed, isWork, LANDS, removalOf, seedOf, woodOn, workOn, type CropId, type Farm } from '../data/farm';
import { STONE_HOUSE } from '../data/house';
import { CAN_SIZE, FIRST_AXE, FISH, getAxe, getFish, getRod, isAxe, isRod, MATERIALS, priceOf, stackLimit, type AxeId, type FishId, type GoodsId, type ItemId, type RodId } from '../data/items';
import { bonusBetween, FELL_XP, levelOf, WORK_XP } from '../data/level';
import { FINISHED, follow } from '../data/tutorial';
import { editionOfSave } from '../storage/gameSave';
import { readProgress, writeProgress, type Progress } from '../storage/progressStorage';

/** Nothing happens when there is no room, so that nothing gets lost. */
export interface ProgressActions {
  /** Holds what lies in this slot of the bar, or puts away what is in the hand. */
  hold: (slot: number | null) => void;
  /** Moves a stack to another slot. */
  move: (from: SlotRef, to: SlotRef) => void;
  /** Moves a stack to the first of these places with room. */
  send: (from: SlotRef, to: Place[]) => void;
  sendAll: (from: Place, to: Place) => void;
  catchFish: (fish: FishId) => void;
  /** Sells some of one kind, or all that the player carries of a group. */
  sell: (id: GoodsId, count: number) => void;
  sellAll: (group: keyof typeof GOODS) => void;
  buyTool: (tool: RodId | AxeId) => void;
  buySeeds: (crop: CropId, count: number) => void;
  /** Buys the next land. */
  openLand: () => void;
  /** Buys the larger house. */
  upgradeHouse: () => void;
  /** Does what can be done on one cell of the garden: till, plant, water or harvest. */
  work: (cell: string) => void;
  /** Fills the watering can that the player holds. */
  fillCan: () => void;
  /** Pulls out a plant that would stay for ever. */
  pull: (cell: string) => void;
  /** Takes the wood of a tree that this axe has felled. */
  fell: (cell: string, axe: AxeId) => void;
  /** Takes the first axe out of its block, or puts it back. */
  takeAxe: () => void;
  returnAxe: () => void;
  skipTutorial: () => void;
  /** Changes anything. Only for the test menu. */
  change: (step: (now: Progress) => Progress) => void;
}

/** What the wolf, the shop and the smith buy. */
const GOODS: Record<'fish' | 'harvest' | 'wood', { id: GoodsId; price: number }[]> = { fish: FISH, harvest: CROPS, wood: MATERIALS };
/** Coins for all of these goods that the player carries. */
export const worthOf = (places: Places, goods: { id: GoodsId; price: number }[]) => goods.reduce((sum, { id, price }) => sum + countItem(places, id) * price, 0);
/** How much wood a tree gives to this axe. */
export const woodFor = (farm: Farm, cell: string, axe: AxeId, now: number) => {
  const wood = woodOn(farm, cell, now);
  return wood && wood + getAxe(axe).extra;
};
/** Whether all the wood of a tree fits. */
export const canCarryWood = (places: Places, count: number) => addItem(places, { id: 'wood', count }).left === 0;
export const heldItem = ({ bar, hand }: Progress): ItemId | null => (hand === null ? null : bar[hand]?.id ?? null);
export const heldRod = (progress: Progress): RodId | null => {
  const id = heldItem(progress);
  return id !== null && isRod(id) ? id : null;
};
/** Every rod and every axe of the player, wherever it is. */
export const ownedTools = (progress: Progress): ItemId[] => [...rodsIn(progress, ALL_PLACES), ...axesIn(progress, ALL_PLACES)];
export function canBuyTool(progress: Progress, id: RodId | AxeId): boolean {
  const { price, needs } = isRod(id) ? getRod(id) : getAxe(id);
  return progress.coins >= price && levelOf(progress.xp) >= needs && !ownedTools(progress).includes(id) && addItem(progress, { id, count: 1 }, TOOLS_FIRST).left === 0;
}
/** Seeds go where the player can take them in the hand. */
const SEEDS_FIRST = TOOLS_FIRST;
export const canBuySeeds = (progress: Progress, id: CropId, count: number) => progress.coins >= getCrop(id).seedPrice * count && addItem(progress, { id: seedOf(id), count }, SEEDS_FIRST).left === 0;
export const canHarvest = (places: Places) => (id: CropId) => addItem(places, { id, count: getCrop(id).gives }).left === 0;
/** Whether every kind of fish still fits, so that no catch has to go back into the water. */
export const canCarryAnyFish = (places: Places) => FISH.every(({ id }) => addItem(places, { id, count: 1 }).left === 0);

/** Adds experience, and the coins for every level that the player reaches with it. */
export const learn = (now: Progress, xp: number): Progress => ({ ...now, xp: now.xp + xp, coins: now.coins + bonusBetween(levelOf(now.xp), levelOf(now.xp + xp)) });

/** Takes one seed out of the hand. When the last one is gone, the hand takes the same seeds from the rest of the bar and the bag. */
function plantFromHand(progress: Progress, hand: number, seed: ItemId): Progress {
  const bar = progress.bar.map((stack, index) => (index !== hand || !stack ? stack : stack.count > 1 ? { ...stack, count: stack.count - 1 } : null));
  const next = { ...progress, bar };
  if (bar[hand]) return next;
  const more = Math.min(stackLimit(seed), countItem(next, seed));
  if (!more) return next;
  const rest = removeItem(next, { id: seed, count: more }, ['bag', 'bar']);
  return { ...rest, bar: rest.bar.map((stack, index) => (index === hand ? { id: seed, count: more } : stack)) };
}

export function useProgress(): [Progress, ProgressActions] {
  const [progress, setProgress] = useState(readProgress);
  const [edition] = useState(editionOfSave);
  useEffect(() => { if (edition === editionOfSave()) writeProgress(progress); }, [edition, progress]);

  const actions = useMemo<ProgressActions>(() => {
    const change = (step: (now: Progress) => Progress) => setProgress((now) => follow(settle(step(now)), now));
    const sell = (now: Progress, id: GoodsId, count: number): Progress => {
      const sold = Math.min(countItem(now, id), count);
      return { ...removeItem(now, { id, count: sold }), coins: now.coins + sold * priceOf(id) };
    };
    return {
      change,
      hold: (hand) => change((now) => ({ ...now, hand })),
      move: (from, to) => change((now) => moveStack(now, from, to)),
      send: (from, to) => change((now) => sendStack(now, from, to)),
      sendAll: (from, to) => change((now) => sendAll(now, from, to)),
      catchFish: (id) => change((now) => learn(addItem(now, { id, count: 1 }).places, getFish(id).xp)),
      sell: (id, count) => change((now) => sell(now, id, count)),
      sellAll: (group) => change((now) => GOODS[group].reduce<Progress>((all, { id }) => sell(all, id, Infinity), now)),
      buyTool: (id) => change((now) => {
        if (!canBuyTool(now, id)) return now;
        const [{ price }, isSame, held] = [isRod(id) ? getRod(id) : getAxe(id), isRod(id) ? isRod : isAxe, heldItem(now)];
        const { places } = addItem(now, { id, count: 1 }, TOOLS_FIRST);
        // Whoever has a rod or an axe in the hand goes on with the better one.
        const slot = places.bar.findIndex((stack) => stack?.id === id);
        return { ...places, coins: now.coins - price, hand: held !== null && isSame(held) && slot >= 0 ? slot : now.hand };
      }),
      buySeeds: (id, count) => change((now) => (canBuySeeds(now, id, count) ? { ...addItem(now, { id: seedOf(id), count }, SEEDS_FIRST).places, coins: now.coins - getCrop(id).seedPrice * count } : now)),
      openLand: () => change((now) => {
        const land = LANDS.find(({ level }) => level === now.level + 1);
        if (!land || now.coins < land.price || levelOf(now.xp) < land.needs) return now;
        const { places, left } = addItem(now, land.gift, SEEDS_FIRST);
        // Seeds that do not fit are paid out.
        return { ...places, level: land.level, coins: now.coins - land.price + left * cropOfSeed(land.gift.id).seedPrice };
      }),
      upgradeHouse: () => change((now) => (now.house >= STONE_HOUSE.level || now.coins < STONE_HOUSE.price || levelOf(now.xp) < STONE_HOUSE.needs ? now : { ...now, house: STONE_HOUSE.level, coins: now.coins - STONE_HOUSE.price })),
      fillCan: () => change((now) => (heldItem(now) === 'watering-can' ? { ...now, water: CAN_SIZE } : now)),
      pull: (cell) => change((now) => (removalOf(now.farm, cell, Date.now()) === 'pull' ? { ...now, farm: clearBed(now.farm, cell) } : now)),
      fell: (cell, axe) => {
        const time = Date.now();
        change((now) => {
          const count = woodFor(now.farm, cell, axe, time);
          return count && canCarryWood(now, count) ? learn({ ...addItem(now, { id: 'wood', count }).places, farm: clearBed(now.farm, cell) }, FELL_XP) : now;
        });
      },
      takeAxe: () => change((now) => {
        const { places, left } = addItem(now, { id: FIRST_AXE, count: 1 }, TOOLS_FIRST);
        if (left || countItem(now, FIRST_AXE, ALL_PLACES)) return now;
        // An empty hand takes it right away.
        const slot = places.bar.findIndex((stack) => stack?.id === FIRST_AXE);
        return { ...places, hand: now.hand ?? (slot < 0 ? null : slot) };
      }),
      returnAxe: () => change((now) => removeItem(now, { id: FIRST_AXE, count: 1 })),
      skipTutorial: () => change((now) => ({ ...now, tutorial: FINISHED })),
      work: (cell) => {
        const time = Date.now();
        change((now) => {
          const held = heldItem(now);
          const deed = deedFor(now.farm, cell, held, now.water, canHarvest(now), time);
          if (!isWork(deed) || getLand(bedOf(cell).tier).level > now.level) return now;
          const done = { ...now, farm: workOn(now.farm, cell, deed, held, time), water: now.water - (deed === 'water' ? 1 : 0) };
          const { crop } = now.farm[cell] ?? {};
          if (deed === 'harvest') return crop ? learn(addItem(done, { id: crop, count: getCrop(crop).gives }).places, getCrop(crop).xp) : done;
          const next = learn(done, WORK_XP[deed]);
          return deed === 'plant' && isSeed(held) && now.hand !== null ? plantFromHand(next, now.hand, held) : next;
        });
      },
    };
  }, []);
  return [progress, actions];
}
