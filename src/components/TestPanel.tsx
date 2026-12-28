import { useState } from 'react';
import { getCrop, grown, type Farm } from '../data/farm';
import { STONE_HOUSE } from '../data/house';
import { addItem, sendAll } from '../data/inventory';
import type { ProgressActions } from '../hooks/useProgress';
import { newProgress, writeProgress, type Progress } from '../storage/progressStorage';
import { PixelIcon } from './PixelIcon';
import { WorldPanel } from './WorldPanel';

interface TestPanelProps {
  progress: Progress;
  actions: ProgressActions;
  onClose: () => void;
}

const inWords = (coins: number) => coins.toLocaleString('id-ID');

/** Lets every plant grow by some steps, without water. */
const grow = (farm: Farm, steps: number): Farm => Object.fromEntries(Object.entries(farm).map(([key, patch]) => {
  if (patch.crop === null) return [key, patch];
  const last = getCrop(patch.crop).steps.length - 1;
  return [key, { ...patch, step: Math.min(last, grown(patch, Date.now()).step + steps), wet: null }];
}));

/** Shortcuts for whoever builds the game. WorldScreen only loads this while the game runs with "npm run dev", so the game that players get does not contain it. */
export default function TestPanel({ progress, actions, onClose }: TestPanelProps) {
  const [sure, setSure] = useState(false);
  const plants = Object.values(progress.farm).filter(({ crop }) => crop !== null).length;
  const addCoins = (coins: number) => actions.change((now) => ({ ...now, coins: now.coins + coins }));
  const growBy = (steps: number) => actions.change((now) => ({ ...now, farm: grow(now.farm, steps) }));
  /** Back in the cabin, the things from the second chest go where the player can find them, as far as there is room. */
  const changeHouse = () => actions.change((now) => (now.house > 1 ? { ...sendAll(sendAll(now, 'chest2', 'chest'), 'chest2', 'bag'), house: 1 } : { ...now, house: STONE_HOUSE.level }));
  const restart = () => {
    if (!sure) return setSure(true);
    writeProgress(newProgress());
    window.location.reload();
  };
  return (
    <WorldPanel title="Menu Tes" ribbon="green" onClose={onClose}>
      <div className="land test-panel">
        <p>Cuma ada di laptop kamu. Di game online menu ini nggak ada.</p>
        <h3>Koin <span className="price" role="status"><PixelIcon name="coin" />{inWords(progress.coins)}</span></h3>
        <div>
          {[1000, 10_000].map((coins) => <button key={coins} type="button" className="button green" onClick={() => addCoins(coins)}>+{inWords(coins)}</button>)}
          <button type="button" className="button wood" onClick={() => actions.change((now) => ({ ...now, coins: 0 }))}>Jadi 0</button>
        </div>
        <h3>Tanaman <small>{plants ? `${plants} di kebun` : 'belum ada di kebun'}</small></h3>
        <div>
          <button type="button" className="button green" disabled={!plants} onClick={() => growBy(1)}>Tumbuh 1 tahap</button>
          <button type="button" className="button green" disabled={!plants} onClick={() => growBy(Infinity)}>Siap panen</button>
        </div>
        <h3>Kayu</h3>
        <div><button type="button" className="button green" onClick={() => actions.change((now) => addItem(now, { id: 'wood', count: 10 }).places)}>+10 Kayu</button></div>
        <h3>Rumah <small>level {progress.house}</small></h3>
        <div><button type="button" className="button green" onClick={changeHouse}>{progress.house > 1 ? 'Balik ke rumah kayu' : 'Jadi rumah batu'}</button></div>
        <h3>Mulai lagi <small>koin, barang, dan kebun hilang, karakter tetap</small></h3>
        <div><button type="button" className="button wood" onClick={restart}>{sure ? 'Yakin? Tekan sekali lagi' : 'Ulang dari pemain baru'}</button></div>
      </div>
    </WorldPanel>
  );
}
