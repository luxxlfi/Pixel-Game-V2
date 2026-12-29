import type { ReactNode } from 'react';
import { CHESTS, usedSlots, type Chest, type Place, type Slots } from '../data/inventory';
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
  /** The chest that is open, or the shed. */
  chest: Chest | 'shed';
  onChest: (chest: Chest) => void;
  onClose: () => void;
}

interface SideProps {
  place: Place;
  slots: Slots;
  sorting: Sorting;
  /** The button that empties this side. */
  verb: string;
  onAll: () => void;
  /** In place of the name. */
  heading?: ReactNode;
}

function Side({ place, slots, sorting, verb, onAll, heading }: SideProps) {
  return (
    <section className="chest-side">
      <header>{heading ?? <h3>{PLACE_NAMES[place]} <small>{usedSlots(slots)}/{slots.length}</small></h3>}<button type="button" className="button wood" disabled={usedSlots(slots) === 0} onClick={onAll}>{verb}</button></header>
      <SlotGrid place={place} slots={slots} sorting={sorting} />
    </section>
  );
}

/** The chest in the house or the shed of the farm, next to the bag. The larger house has two chests. */
export function ChestPanel({ progress, actions, sorting, chest, onChest, onClose }: ChestPanelProps) {
  const all = (from: Place, to: Place) => () => {
    sorting.clear();
    actions.sendAll(from, to);
  };
  const inShed = chest === 'shed';
  const chests = progress.house > 1 && !inShed && (
    <div className="chest-tabs">
      {CHESTS.map((one, index) => <button key={one} type="button" aria-pressed={one === chest} onClick={() => onChest(one)}>Kotak {index + 1}<small>{usedSlots(progress[one])}/{progress[one].length}</small></button>)}
    </div>
  );
  return (
    <WorldPanel title={inShed ? 'Gudang pertanian' : 'Kotak penyimpanan'} ribbon={inShed ? 'green' : 'blue'} wide withBar onClose={onClose}>
      <div className="chest-sides">
        <Side place={chest} slots={progress[chest]} sorting={sorting} verb="Ambil semua" onAll={all(chest, 'bag')} heading={chests || undefined} />
        <Side place="bag" slots={progress.bag} sorting={sorting} verb="Simpan semua" onAll={all('bag', chest)} />
      </div>
      <ItemCard progress={progress} actions={actions} sorting={sorting} />
    </WorldPanel>
  );
}
