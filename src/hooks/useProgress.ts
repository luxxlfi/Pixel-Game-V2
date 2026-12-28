import { useEffect, useMemo, useState } from 'react';
import { addItem, CARRIED, countItem, moveStack, removeItem, RODS_FIRST, rodsIn, sendAll, sendStack, settle, type Place, type Places, type SlotRef } from '../data/inventory';
import { FISH, getFish, getRod, isRod, RODS, type FishId, type ItemId, type RodId } from '../data/items';
import { readProgress, writeProgress, type Progress } from '../storage/progressStorage';

/** Nothing happens when there is no room, so that nothing gets lost. */
export interface ProgressActions {
  /** Takes a rod from the rack, into the bar if there is room. */
  takeRod: (rod: RodId) => void;
  /** Puts a rod that the player carries on the rack. */
  putRod: (rod: RodId) => void;
  /** Holds what lies in this slot of the bar, or puts away what is in the hand. */
  hold: (slot: number | null) => void;
  /** Moves a stack to another slot. */
  move: (from: SlotRef, to: SlotRef) => void;
  /** Moves a stack to the first of these places with room. */
  send: (from: SlotRef, to: Place[]) => void;
  sendAll: (from: Place, to: Place) => void;
  catchFish: (fish: FishId) => void;
  /** Sells some of one kind of fish, or all that the player carries. */
  sell: (fish: FishId, count: number) => void;
  sellAll: () => void;
  buyRod: (rod: RodId) => void;
}

/** What Pak Jala pays for all fish that the player carries. */
export const worthOfFish = (places: Places) => FISH.reduce((sum, { id, price }) => sum + countItem(places, id) * price, 0);
export const heldItem = ({ bar, hand }: Progress): ItemId | null => (hand === null ? null : bar[hand]?.id ?? null);
export const heldRod = (progress: Progress): RodId | null => {
  const id = heldItem(progress);
  return id !== null && isRod(id) ? id : null;
};
/** Every rod of the player, wherever it is. */
export const ownedRods = (progress: Progress) => sorted([...rodsIn(progress, [...CARRIED, 'chest']), ...progress.rack]);
/** Whether every kind of fish still fits, so that no catch has to go back into the water. */
export const canCarryAnyFish = (places: Places) => FISH.every(({ id }) => addItem(places, { id, count: 1 }).left === 0);

const sorted = (rods: RodId[]) => RODS.map(({ id }) => id).filter((id) => rods.includes(id));

export function useProgress(): [Progress, ProgressActions] {
  const [progress, setProgress] = useState(readProgress);
  useEffect(() => writeProgress(progress), [progress]);

  const actions = useMemo<ProgressActions>(() => {
    const change = (step: (now: Progress) => Progress) => setProgress((now) => settle(step(now)));
    const sellFish = (now: Progress, id: FishId, count: number): Progress => {
      const sold = Math.min(countItem(now, id), count);
      return { ...removeItem(now, { id, count: sold }), coins: now.coins + sold * getFish(id).price };
    };
    return {
      takeRod: (id) => change((now) => {
        const { places, left } = addItem(now, { id, count: 1 }, RODS_FIRST);
        return left || !now.rack.includes(id) ? now : { ...places, rack: now.rack.filter((rod) => rod !== id) };
      }),
      putRod: (id) => change((now) => (countItem(now, id) ? { ...removeItem(now, { id, count: 1 }), rack: sorted([...now.rack, id]) } : now)),
      hold: (hand) => change((now) => ({ ...now, hand })),
      move: (from, to) => change((now) => moveStack(now, from, to)),
      send: (from, to) => change((now) => sendStack(now, from, to)),
      sendAll: (from, to) => change((now) => sendAll(now, from, to)),
      catchFish: (id) => change((now) => addItem(now, { id, count: 1 }).places),
      sell: (id, count) => change((now) => sellFish(now, id, count)),
      sellAll: () => change((now) => FISH.reduce((all, { id }) => sellFish(all, id, Infinity), now)),
      buyRod: (id) => change((now) => {
        const { price } = getRod(id);
        const { places, left } = addItem(now, { id, count: 1 }, RODS_FIRST);
        if (left || ownedRods(now).includes(id) || now.coins < price) return now;
        // Whoever has a rod in the hand goes on with the better one.
        const slot = places.bar.findIndex((stack) => stack?.id === id);
        return { ...places, coins: now.coins - price, hand: heldRod(now) && slot >= 0 ? slot : now.hand };
      }),
    };
  }, []);
  return [progress, actions];
}
