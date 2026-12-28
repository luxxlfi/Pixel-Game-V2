import { usedSlots, type Place, type Slots } from '../data/inventory';
import type { ProgressActions } from '../hooks/useProgress';
import type { Sorting } from '../hooks/useSorting';
import type { Progress } from '../storage/progressStorage';
import { ItemCard } from './ItemCard';
import { PLACE_NAMES, SlotGrid } from './ItemSlot';
import { WorldPanel } from './WorldPanel';

interface ChestPanelProps {
  progress: Progress;
  actions: ProgressActions;
  sorting: Sorting;
  onClose: () => void;
}

interface SideProps {
  place: Place;
  slots: Slots;
  sorting: Sorting;
  /** The button that empties this side. */
  verb: string;
  onAll: () => void;
}

function Side({ place, slots, sorting, verb, onAll }: SideProps) {
  return (
    <section className="chest-side">
      <header><h3>{PLACE_NAMES[place]} <small>{usedSlots(slots)}/{slots.length}</small></h3><button type="button" className="button wood" disabled={usedSlots(slots) === 0} onClick={onAll}>{verb}</button></header>
      <SlotGrid place={place} slots={slots} sorting={sorting} />
    </section>
  );
}

/** The chest in the house, next to the bag. */
export function ChestPanel({ progress, actions, sorting, onClose }: ChestPanelProps) {
  const all = (from: Place, to: Place) => () => {
    sorting.clear();
    actions.sendAll(from, to);
  };
  return (
    <WorldPanel title="Kotak penyimpanan" ribbon="blue" wide withBar onClose={onClose}>
      <div className="chest-sides">
        <Side place="chest" slots={progress.chest} sorting={sorting} verb="Ambil semua" onAll={all('chest', 'bag')} />
        <Side place="bag" slots={progress.bag} sorting={sorting} verb="Simpan semua" onAll={all('bag', 'chest')} />
      </div>
      <ItemCard progress={progress} actions={actions} sorting={sorting} />
    </WorldPanel>
  );
}
