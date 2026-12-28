import bagUrl from '../../assets/ui/panels/bag.png';
import { usedSlots } from '../data/inventory';
import type { ProgressActions } from '../hooks/useProgress';
import type { Sorting } from '../hooks/useSorting';
import type { Progress } from '../storage/progressStorage';
import { ItemCard } from './ItemCard';
import { SlotGrid } from './ItemSlot';
import { WorldPanel } from './WorldPanel';

interface BagPanelProps {
  progress: Progress;
  actions: ProgressActions;
  sorting: Sorting;
  onClose: () => void;
}

export function BagPanel({ progress, actions, sorting, onClose }: BagPanelProps) {
  const { bag } = progress;
  return (
    <WorldPanel title="Tas" ribbon="cream" withBar onClose={onClose}>
      <SlotGrid place="bag" slots={bag} sorting={sorting} />
      <p className="slot-count"><img src={bagUrl} alt="" /><span aria-label={`Terisi ${usedSlots(bag)} dari ${bag.length} kotak`}>{usedSlots(bag)}/{bag.length}</span></p>
      <ItemCard progress={progress} actions={actions} sorting={sorting} />
    </WorldPanel>
  );
}
