import { useEffect, useMemo, useState } from 'react';
import { addItem, ALL_PLACES, countItem, moveStack, removeItem, rodsIn, sendAll, sendStack, settle, TOOLS_FIRST, type Place, type Places, type SlotRef } from '../data/inventory';
import { bedOf, clearBed, CROPS, cropOfSeed, deedFor, getCrop, getLand, isSeed, isWork, LANDS, newBeds, removalOf, seedOf, woodOn, workOn, type CropId } from '../data/farm';
import { FIRST_AXE, FISH, getRod, isRod, priceOf, stackLimit, type FishId, type ItemId, type RodId } from '../data/items';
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
  /** Sells some of one kind, or all fish or all of the harvest that the player carries. */
  sell: (id: FishId | CropId, count: number) => void;
  sellAll: (kind: 'fish' | 'harvest') => void;
  buyRod: (rod: RodId) => void;
  buySeeds: (crop: CropId, count: number) => void;
  /** Buys the next land. */
  openLand: () => void;
  /** Does what can be done on one cell of the garden: till, plant, water or harvest. */
  work: (cell: string) => void;
  /** Pulls out a plant that would stay for ever. */
  pull: (cell: string) => void;
  /** Takes the wood of a tree that has fallen. */
  fell: (cell: string) => void;
  /** Takes the first axe out of its block, or puts it back. */
  takeAxe: () => void;
  returnAxe: () => void;
  /** Changes anything. Only for the test menu. */
  change: (step: (now: Progress) => Progress) => void;
}

/** Coins for everything of one kind that the player carries. */
export const worthOf = (places: Places, goods: { id: FishId | CropId; price: number }[]) => goods.reduce((sum, { id, price }) => sum + countItem(places, id) * price, 0);
/** Whether all the wood of a tree fits. */
export const canCarryWood = (places: Places, count: number) => addItem(places, { id: 'wood', count }).left === 0;
export const heldItem = ({ bar, hand }: Progress): ItemId | null => (hand === null ? null : bar[hand]?.id ?? null);
export const heldRod = (progress: Progress): RodId | null => {
  const id = heldItem(progress);
  return id !== null && isRod(id) ? id : null;
};
/** Every rod of the player, wherever it is. */
export const ownedRods = (progress: Progress) => rodsIn(progress, ALL_PLACES);
/** Seeds go where the player can take them in the hand. */
const SEEDS_FIRST = TOOLS_FIRST;
export const canBuySeeds = (progress: Progress, id: CropId, count: number) => progress.coins >= getCrop(id).seedPrice * count && addItem(progress, { id: seedOf(id), count }, SEEDS_FIRST).left === 0;
export const canHarvest = (places: Places) => (id: CropId) => addItem(places, { id, count: getCrop(id).gives }).left === 0;
/** Whether every kind of fish still fits, so that no catch has to go back into the water. */
export const canCarryAnyFish = (places: Places) => FISH.every(({ id }) => addItem(places, { id, count: 1 }).left === 0);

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
  useEffect(() => writeProgress(progress), [progress]);

  const actions = useMemo<ProgressActions>(() => {
    const change = (step: (now: Progress) => Progress) => setProgress((now) => settle(step(now)));
    const sell = (now: Progress, id: FishId | CropId, count: number): Progress => {
      const sold = Math.min(countItem(now, id), count);
      return { ...removeItem(now, { id, count: sold }), coins: now.coins + sold * priceOf(id) };
    };
    return {
      change,
      hold: (hand) => change((now) => ({ ...now, hand })),
      move: (from, to) => change((now) => moveStack(now, from, to)),
      send: (from, to) => change((now) => sendStack(now, from, to)),
      sendAll: (from, to) => change((now) => sendAll(now, from, to)),
      catchFish: (id) => change((now) => addItem(now, { id, count: 1 }).places),
      sell: (id, count) => change((now) => sell(now, id, count)),
      sellAll: (kind) => change((now) => (kind === 'fish' ? FISH : CROPS).reduce<Progress>((all, { id }) => sell(all, id, Infinity), now)),
      buyRod: (id) => change((now) => {
        const { price } = getRod(id);
        const { places, left } = addItem(now, { id, count: 1 }, TOOLS_FIRST);
        if (left || ownedRods(now).includes(id) || now.coins < price) return now;
        // Whoever has a rod in the hand goes on with the better one.
        const slot = places.bar.findIndex((stack) => stack?.id === id);
        return { ...places, coins: now.coins - price, hand: heldRod(now) && slot >= 0 ? slot : now.hand };
      }),
      buySeeds: (id, count) => change((now) => (canBuySeeds(now, id, count) ? { ...addItem(now, { id: seedOf(id), count }, SEEDS_FIRST).places, coins: now.coins - getCrop(id).seedPrice * count } : now)),
      openLand: () => change((now) => {
        const land = LANDS.find(({ level }) => level === now.level + 1);
        if (!land || now.coins < land.price) return now;
        const { places, left } = addItem(now, land.gift, SEEDS_FIRST);
        // Seeds that do not fit are paid out.
        return { ...places, level: land.level, farm: { ...now.farm, ...newBeds(land.tier) }, coins: now.coins - land.price + left * cropOfSeed(land.gift.id).seedPrice };
      }),
      pull: (cell) => change((now) => (removalOf(now.farm, cell, Date.now()) === 'pull' ? { ...now, farm: clearBed(now.farm, cell) } : now)),
      fell: (cell) => {
        const time = Date.now();
        change((now) => {
          const count = woodOn(now.farm, cell, time);
          return count && canCarryWood(now, count) ? { ...addItem(now, { id: 'wood', count }).places, farm: clearBed(now.farm, cell) } : now;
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
      work: (cell) => {
        const time = Date.now();
        change((now) => {
          const held = heldItem(now);
          const deed = deedFor(now.farm, cell, held, canHarvest(now), time);
          if (!isWork(deed) || getLand(bedOf(cell).tier).level > now.level) return now;
          const next = { ...now, farm: workOn(now.farm, cell, deed, held, time) };
          const { crop } = now.farm[cell] ?? {};
          if (deed === 'harvest' && crop) return addItem(next, { id: crop, count: getCrop(crop).gives }).places;
          return deed === 'plant' && isSeed(held) && now.hand !== null ? plantFromHand(next, now.hand, held) : next;
        });
      },
    };
  }, []);
  return [progress, actions];
}
