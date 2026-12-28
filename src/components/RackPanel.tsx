import { hasRoom, RODS_FIRST, rodsIn } from '../data/inventory';
import { getRod, itemPictureUrl } from '../data/items';
import { heldRod, ownedRods, type ProgressActions } from '../hooks/useProgress';
import type { Progress } from '../storage/progressStorage';
import { WorldPanel } from './WorldPanel';

interface RackPanelProps {
  progress: Progress;
  actions: ProgressActions;
  onClose: () => void;
}

/** The rack in the house, for a player with more than one rod. */
export function RackPanel({ progress, actions, onClose }: RackPanelProps) {
  const { rack } = progress;
  const [carried, holding] = [rodsIn(progress), heldRod(progress)];
  const near = ownedRods(progress).filter((id) => rack.includes(id) || carried.includes(id));
  return (
    <WorldPanel title="Rak pancing" ribbon="green" onClose={onClose}>
      {near.length === 0 && <p className="empty-note">Raknya kosong, dan kamu nggak bawa pancing.</p>}
      <ul className="item-list">
        {near.map((id) => {
          const onRack = rack.includes(id);
          const { label } = getRod(id);
          return (
            <li key={id} className={onRack ? '' : 'held'}>
              <img src={itemPictureUrl(id)} alt="" />
              <span><b>{label}</b><small>{onRack ? 'Di rak' : holding === id ? 'Lagi dipegang' : 'Kamu bawa'}</small></span>
              <button type="button" className={`button ${onRack ? 'green' : 'wood'}`} aria-label={`${onRack ? 'Ambil' : 'Taruh'} ${label}`} disabled={onRack && !hasRoom(progress, id, RODS_FIRST)} onClick={() => (onRack ? actions.takeRod(id) : actions.putRod(id))}>{onRack ? 'Ambil' : 'Taruh'}</button>
            </li>
          );
        })}
      </ul>
    </WorldPanel>
  );
}
