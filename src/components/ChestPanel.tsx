import { FISH, getFish, getRod, isRod, itemPictureUrl, type ItemId } from '../data/items';
import type { ProgressActions } from '../hooks/useProgress';
import type { Progress } from '../storage/progressStorage';
import { WorldPanel } from './WorldPanel';

interface ChestPanelProps {
  progress: Progress;
  actions: ProgressActions;
  onClose: () => void;
}

interface SideProps {
  title: string;
  place: Progress['chest'];
  empty: string;
  /** What a press on an item does, and the button for all of them. */
  verb: string;
  onMove: (item: ItemId | 'all') => void;
}

function Side({ title, place, empty, verb, onMove }: SideProps) {
  const items: { id: ItemId; count: number }[] = [
    ...place.rods.map((id) => ({ id, count: 1 })),
    ...FISH.filter(({ id }) => place.fish[id]).map(({ id }) => ({ id, count: place.fish[id] ?? 0 })),
  ];
  return (
    <section className="chest-side" aria-label={title}>
      <header><h3>{title}</h3><button type="button" className="button wood" disabled={items.length === 0} onClick={() => onMove('all')}>{verb} semua</button></header>
      {items.length === 0 ? <p className="empty-note">{empty}</p> : (
        <ul className="fish-grid">
          {items.map(({ id, count }) => {
            const { label } = isRod(id) ? getRod(id) : getFish(id);
            return (
              <li key={id}>
                <button type="button" aria-label={`${verb} ${label}`} onClick={() => onMove(id)}>
                  <img src={itemPictureUrl(id)} alt="" />{!isRod(id) && <b className="count">{count}</b>}<span>{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The chest in the house: things go in and out one at a time, or all at once. */
export function ChestPanel({ progress, actions, onClose }: ChestPanelProps) {
  return (
    <WorldPanel title="Kotak penyimpanan" wide onClose={onClose}>
      <p className="empty-note">Tekan barangnya buat mindahin satu.</p>
      <div className="chest-sides">
        <Side title="Di tas" place={progress} empty="Tasnya kosong." verb="Simpan" onMove={actions.store} />
        <Side title="Di kotak" place={progress.chest} empty="Kotaknya masih kosong." verb="Ambil" onMove={actions.fetch} />
      </div>
    </WorldPanel>
  );
}
