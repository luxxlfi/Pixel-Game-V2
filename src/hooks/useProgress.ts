import { useEffect, useMemo, useState } from 'react';
import { getFish, getRod, type FishId, type RodId } from '../data/items';
import { readProgress, writeProgress, type Progress } from '../storage/progressStorage';

export interface ProgressActions {
  /** Adds a rod to the bag. */
  takeRod: (rod: RodId) => void;
  /** Takes a rod in the hand, or puts it away. */
  hold: (rod: RodId | null) => void;
  catchFish: (fish: FishId) => void;
  /** Sells some of one kind of fish, or everything in the bag. */
  sell: (fish: FishId, count: number) => void;
  sellAll: () => void;
  buyRod: (rod: RodId) => void;
}

export const worthOf = (fish: Progress['fish']) => Object.entries(fish).reduce((sum, [id, count]) => sum + getFish(id as FishId).price * count, 0);

export function useProgress(): [Progress, ProgressActions] {
  const [progress, setProgress] = useState(readProgress);
  useEffect(() => writeProgress(progress), [progress]);

  const actions = useMemo<ProgressActions>(() => ({
    takeRod: (rod) => setProgress((now) => (now.rods.includes(rod) ? now : { ...now, rods: [...now.rods, rod] })),
    hold: (rod) => setProgress((now) => (rod && !now.rods.includes(rod) ? now : { ...now, holding: rod })),
    catchFish: (id) => setProgress((now) => ({ ...now, fish: { ...now.fish, [id]: (now.fish[id] ?? 0) + 1 } })),
    sell: (id, count) => setProgress((now) => {
      const owned = now.fish[id] ?? 0;
      const sold = Math.min(owned, count);
      const { [id]: _, ...others } = now.fish;
      return { ...now, coins: now.coins + sold * getFish(id).price, fish: owned > sold ? { ...now.fish, [id]: owned - sold } : others };
    }),
    sellAll: () => setProgress((now) => ({ ...now, coins: now.coins + worthOf(now.fish), fish: {} })),
    buyRod: (id) => setProgress((now) => {
      const { price } = getRod(id);
      if (now.rods.includes(id) || now.coins < price) return now;
      return { ...now, coins: now.coins - price, rods: [...now.rods, id], holding: now.holding ? id : null };
    }),
  }), []);
  return [progress, actions];
}
