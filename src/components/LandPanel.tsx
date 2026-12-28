import { GARDEN_GIFT, GARDEN_PRICE } from '../data/farm';
import { itemPictureUrl, labelOf } from '../data/items';
import { PixelIcon } from './PixelIcon';
import { WorldPanel } from './WorldPanel';

interface LandPanelProps {
  coins: number;
  onOpen: () => void;
  onClose: () => void;
}

const inWords = (coins: number) => coins.toLocaleString('id-ID');

/** What the sign at the closed land says: the garden, and what it costs. */
export function LandPanel({ coins, onOpen, onClose }: LandPanelProps) {
  const missing = GARDEN_PRICE - coins;
  return (
    <WorldPanel title="Lahan Kebun" ribbon="green" onClose={onClose}>
      <div className="land">
        <p>Bersihin semaknya, terus tanah ini jadi <b>kebun kamu</b>. Rumah kamu naik ke <b>level 2</b>.</p>
        <ul className="item-list">
          <li><img src={itemPictureUrl('radish')} alt="" /><span><b>Bisa nanam sendiri</b><small>Beli bibit dan jual panennya di Toko Sanverse</small></span></li>
          <li><img src={itemPictureUrl(GARDEN_GIFT.id)} alt="" /><span><b>Bonus {GARDEN_GIFT.count} {labelOf(GARDEN_GIFT.id)}</b><small>Biar bisa langsung nanam</small></span></li>
        </ul>
        <button type="button" className="button green shop-all" disabled={missing > 0} onClick={onOpen}>Buka lahan<span className="price"><PixelIcon name="coin" />{inWords(GARDEN_PRICE)}</span></button>
        <p className="land-coins" role="status">{missing > 0 ? `Koin kamu ${inWords(coins)}, kurang ${inWords(missing)} lagi. Kumpulin dari mancing dulu.` : `Koin kamu ${inWords(coins)}.`}</p>
      </div>
    </WorldPanel>
  );
}
