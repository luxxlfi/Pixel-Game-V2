import houseUrl from '../../assets/ui/panels/stone-house.png';
import { STONE_HOUSE } from '../data/house';
import { SLOT_COUNT } from '../data/inventory';
import { PixelIcon } from './PixelIcon';
import { SignOffer } from './SignOffer';
import { WorldPanel } from './WorldPanel';

interface HousePanelProps {
  coins: number;
  xp: number;
  onUpgrade: () => void;
  onClose: () => void;
}

/** What the sign in front of the house says: what the next house is like, and what it costs. */
export function HousePanel({ coins, xp, onUpgrade, onClose }: HousePanelProps) {
  const { label, level, price, needs } = STONE_HOUSE;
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
        <SignOffer label="Upgrade rumah" price={price} needs={needs} coins={coins} xp={xp} onBuy={onUpgrade} />
      </div>
    </WorldPanel>
  );
}
