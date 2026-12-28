import { useEffect, useMemo, useState } from 'react';
import { getFish, getRod, isRod, RODS, type FishId, type ItemId, type RodId } from '../data/items';
import { readProgress, writeProgress, type FishCount, type Progress } from '../storage/progressStorage';

export interface ProgressActions {
  /** Takes a rod from the rack into the bag. */
  takeRod: (rod: RodId) => void;
  /** Puts a rod from the bag on the rack. */
  putRod: (rod: RodId) => void;
  /** Takes a rod in the hand, or puts it away. */
  hold: (rod: RodId | null) => void;
  /** Puts one of these from the bag into the chest, or all that is in the bag. */
  store: (item: ItemId | 'all') => void;
  /** Takes one of these from the chest into the bag, or all that is in the chest. */
  fetch: (item: ItemId | 'all') => void;
  catchFish: (fish: FishId) => void;
  /** Sells some of one kind of fish, or everything in the bag. */
  sell: (fish: FishId, count: number) => void;
  sellAll: () => void;
  buyRod: (rod: RodId) => void;
}

export const worthOf = (fish: FishCount) => Object.entries(fish).reduce((sum, [id, count]) => sum + getFish(id as FishId).price * count, 0);
/** Every rod of the player, wherever it is. */
export const ownedRods = ({ rods, rack, chest }: Progress) => sorted([...rods, ...rack, ...chest.rods]);

const sorted = (rods: RodId[]) => RODS.map(({ id }) => id).filter((id) => rods.includes(id));
const without = (rods: RodId[], rod: RodId) => rods.filter((id) => id !== rod);

function addFish(fish: FishCount, id: FishId, count: number): FishCount {
  const { [id]: owned = 0, ...others } = fish;
  return owned + count > 0 ? { ...fish, [id]: owned + count } : others;
}

type Place = Progress['chest'];

/** Moves one of an item, or everything, from one place to the other. */
function move(from: Place, to: Place, item: ItemId | 'all'): [Place, Place] {
  if (item === 'all') return [{ fish: {}, rods: [] }, { fish: Object.entries(from.fish).reduce((all, [id, count]) => addFish(all, id as FishId, count), to.fish), rods: sorted([...to.rods, ...from.rods]) }];
  if (isRod(item)) return from.rods.includes(item) ? [{ ...from, rods: without(from.rods, item) }, { ...to, rods: sorted([...to.rods, item]) }] : [from, to];
  return from.fish[item] ? [{ ...from, fish: addFish(from.fish, item, -1) }, { ...to, fish: addFish(to.fish, item, 1) }] : [from, to];
}

export function useProgress(): [Progress, ProgressActions] {
  const [progress, setProgress] = useState(readProgress);
  useEffect(() => writeProgress(progress), [progress]);

  const actions = useMemo<ProgressActions>(() => {
    /** The rod in the hand is one of those in the bag. */
    const withBag = (now: Progress, { fish, rods }: Place, chest: Place): Progress => ({ ...now, fish, rods, chest, holding: now.holding && rods.includes(now.holding) ? now.holding : null });
    return {
      takeRod: (rod) => setProgress((now) => (now.rack.includes(rod) ? { ...now, rack: without(now.rack, rod), rods: sorted([...now.rods, rod]) } : now)),
      putRod: (rod) => setProgress((now) => (now.rods.includes(rod) ? { ...now, rods: without(now.rods, rod), rack: sorted([...now.rack, rod]), holding: now.holding === rod ? null : now.holding } : now)),
      hold: (rod) => setProgress((now) => (rod && !now.rods.includes(rod) ? now : { ...now, holding: rod })),
      store: (item) => setProgress((now) => withBag(now, ...move(now, now.chest, item))),
      fetch: (item) => setProgress((now) => {
        const [chest, bag] = move(now.chest, now, item);
        return withBag(now, bag, chest);
      }),
      catchFish: (id) => setProgress((now) => ({ ...now, fish: addFish(now.fish, id, 1) })),
      sell: (id, count) => setProgress((now) => {
        const sold = Math.min(now.fish[id] ?? 0, count);
        return { ...now, coins: now.coins + sold * getFish(id).price, fish: addFish(now.fish, id, -sold) };
      }),
      sellAll: () => setProgress((now) => ({ ...now, coins: now.coins + worthOf(now.fish), fish: {} })),
      buyRod: (id) => setProgress((now) => {
        const { price } = getRod(id);
        if (ownedRods(now).includes(id) || now.coins < price) return now;
        return { ...now, coins: now.coins - price, rods: sorted([...now.rods, id]), holding: now.holding ? id : null };
      }),
    };
  }, []);
  return [progress, actions];
}
