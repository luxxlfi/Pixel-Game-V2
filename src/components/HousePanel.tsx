import houseUrl from '../../assets/ui/panels/stone-house.png';
import { STONE_HOUSE } from '../data/house';
import { SLOT_COUNT } from '../data/inventory';
import { PixelIcon } from './PixelIcon';
import { WorldPanel } from './WorldPanel';

interface HousePanelProps {
  coins: number;
  onUpgrade: () => void;
  onClose: () => void;
}

const inWords = (coins: number) => coins.toLocaleString('id-ID');

/** What the sign in front of the house says: what the next house is like, and what it costs. */
export function HousePanel({ coins, onUpgrade, onClose }: HousePanelProps) {
  const { label, level, price } = STONE_HOUSE;
  const missing = price - coins;
  return (
    <WorldPanel title={label} ribbon="blue" onClose={onClose}>
      <div className="land">
        <div className="house-offer">
          <img src={houseUrl} alt="Rumah batu dari depan" />
          <div>
            <p>Rumah kayu kamu dibangun ulang jadi <b>rumah batu</b>. Rumah kamu naik ke <b>level {level}</b>.</p>
            <ul>
              <li><PixelIcon name="home" />Lebih luas, ruangannya lebih banyak</li>
              <li><PixelIcon name="plus" />Kotak penyimpanan jadi 2, tambah {SLOT_COUNT.chest2} tempat</li>
              <li><PixelIcon name="check" />Halaman ikut melebar, kebun dan barang kamu tetap ada</li>
            </ul>
          </div>
        </div>
        <button type="button" className="button green shop-all" disabled={missing > 0} onClick={onUpgrade}>Upgrade rumah<span className="price"><PixelIcon name="coin" />{inWords(price)}</span></button>
        <p className="land-coins" role="status">{missing > 0 ? `Koin kamu ${inWords(coins)}, kurang ${inWords(missing)} lagi.` : `Koin kamu ${inWords(coins)}.`}</p>
      </div>
    </WorldPanel>
  );
}
