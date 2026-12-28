import { getRod, itemPictureUrl } from '../data/items';
import { ownedRods, type ProgressActions } from '../hooks/useProgress';
import type { Progress } from '../storage/progressStorage';
import { WorldPanel } from './WorldPanel';

interface RackPanelProps {
  progress: Progress;
  actions: ProgressActions;
  onClose: () => void;
}

/** The rack in the house, for a player with more than one rod. */
export function RackPanel({ progress, actions, onClose }: RackPanelProps) {
  const { rack, rods, holding } = progress;
  const near = ownedRods(progress).filter((id) => rack.includes(id) || rods.includes(id));
  return (
    <WorldPanel title="Rak pancing" onClose={onClose}>
      {near.length === 0 && <p className="empty-note">Raknya kosong, dan kamu nggak bawa pancing.</p>}
      <ul className="item-list">
        {near.map((id) => {
          const onRack = rack.includes(id);
          const { label } = getRod(id);
          return (
            <li key={id} className={onRack ? '' : 'held'}>
              <img src={itemPictureUrl(id)} alt="" />
              <span><b>{label}</b><small>{onRack ? 'Di rak' : holding === id ? 'Lagi dipegang' : 'Di tas'}</small></span>
              <button type="button" className={`button ${onRack ? 'green' : 'wood'}`} aria-label={`${onRack ? 'Ambil' : 'Taruh'} ${label}`} onClick={() => (onRack ? actions.takeRod(id) : actions.putRod(id))}>{onRack ? 'Ambil' : 'Taruh'}</button>
            </li>
          );
        })}
      </ul>
    </WorldPanel>
  );
}
