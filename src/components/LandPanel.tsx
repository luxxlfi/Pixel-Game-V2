import { CROPS, type Land } from '../data/farm';
import { itemPictureUrl, labelOf } from '../data/items';
import { SignOffer } from './SignOffer';
import { WorldPanel } from './WorldPanel';

interface LandPanelProps {
  land: Land;
  /** The level that the plot has now. */
  level: number;
  coins: number;
  xp: number;
  onOpen: () => void;
  onClose: () => void;
}

const listed = new Intl.ListFormat('id-ID');

/** What is special about the beds of each garden. */
const BEDS = {
  1: ({ columns, rows }: Land) => `${columns * rows} kotak, satu kotak satu tanaman`,
  2: ({ columns, rows, pitch }: Land) => `${columns * rows} petak siap tanam, jaraknya ${pitch[0] - 1} kotak`,
  3: ({ columns, rows, size }: Land) => `${columns * rows} petak siap tanam, satu pohon ${size * size} kotak`,
};

/** What the sign at a closed land says: which garden it becomes, and what it costs. */
export function LandPanel({ land, level, coins, xp, onOpen, onClose }: LandPanelProps) {
  const { tier, label, price, needs, gift } = land;
  const crops = CROPS.filter((crop) => crop.tier === tier);
  return (
    <WorldPanel title={label} ribbon="green" onClose={onClose}>
      <div className="land">
        <p>Bersihin semaknya, terus tanah ini jadi kebun buat <b>tanaman tier {tier}</b>.</p>
        <ul className="item-list">
          <li><img src={itemPictureUrl(crops[0].id)} alt="" /><span><b>{listed.format(crops.map((crop) => crop.label))}</b><small>{BEDS[tier](land)}</small>{crops[0].back !== null && <small>Bisa dipanen terus, tiap panen dapat {crops[0].gives} buah</small>}</span></li>
          <li><img src={itemPictureUrl(gift.id)} alt="" /><span><b>Bonus {gift.count} {labelOf(gift.id)}</b><small>Biar bisa langsung nanam</small></span></li>
        </ul>
        <SignOffer label="Buka lahan" price={price} needs={needs} coins={coins} xp={xp} before={level + 1 < land.level && `Buka Kebun Tier ${tier - 1} dulu.`} hint={level === 1 && 'Kumpulin dari mancing dulu.'} onBuy={onOpen} />
      </div>
    </WorldPanel>
  );
}
