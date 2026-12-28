import { usedSlots } from '../data/inventory';
import type { ProgressActions } from '../hooks/useProgress';
import type { Sorting } from '../hooks/useSorting';
import type { Progress } from '../storage/progressStorage';
import { ItemCard } from './ItemCard';
import { SlotGrid } from './ItemSlot';
import { WorldPanel } from './WorldPanel';

interface RackPanelProps {
  progress: Progress;
  actions: ProgressActions;
  sorting: Sorting;
  onClose: () => void;
}

/** The rack for rods in the house, above the bag. */
export function RackPanel({ progress, actions, sorting, onClose }: RackPanelProps) {
  const { rack, bag } = progress;
  return (
    <WorldPanel title="Rak pancing" ribbon="green" withBar onClose={onClose}>
      <SlotGrid place="rack" slots={rack} sorting={sorting} />
      <section className="chest-side">
        <header><h3>Tas <small>{usedSlots(bag)}/{bag.length}</small></h3></header>
        <SlotGrid place="bag" slots={bag} sorting={sorting} />
      </section>
      <ItemCard progress={progress} actions={actions} sorting={sorting} />
    </WorldPanel>
  );
}
