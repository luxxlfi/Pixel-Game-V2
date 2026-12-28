import { FISH, getRod, itemPictureUrl, type RodId } from '../data/items';
import type { Progress } from '../storage/progressStorage';
import { WorldPanel } from './WorldPanel';

interface BagPanelProps {
  progress: Progress;
  onHold: (rod: RodId | null) => void;
  onClose: () => void;
}

export function BagPanel({ progress, onHold, onClose }: BagPanelProps) {
  const { rods, holding } = progress;
  const fish = FISH.filter(({ id }) => progress.fish[id]);
  return (
    <WorldPanel title="Tas" onClose={onClose}>
      <h3>Pancing</h3>
      {rods.length === 0 && <p className="empty-note">Belum punya pancing. Ada satu di dalam rumah kamu.</p>}
      <ul className="item-list">
        {rods.map((id) => (
          <li key={id} className={holding === id ? 'held' : ''}>
            <img src={itemPictureUrl(id)} alt="" />
            <span><b>{getRod(id).label}</b><small>{holding === id ? 'Lagi dipegang' : getRod(id).about}</small></span>
            <button type="button" className={`button ${holding === id ? 'wood' : 'green'}`} onClick={() => onHold(holding === id ? null : id)}>{holding === id ? 'Simpan' : 'Pegang'}</button>
          </li>
        ))}
      </ul>
      <h3>Ikan</h3>
      {fish.length === 0 && <p className="empty-note">Belum ada ikan. Pegang pancing, terus tekan air di kolam.</p>}
      <ul className="fish-grid">
        {fish.map(({ id, label }) => (
          <li key={id}><img src={itemPictureUrl(id)} alt="" /><b className="count">{progress.fish[id]}</b><span>{label}</span></li>
        ))}
      </ul>
    </WorldPanel>
  );
}
