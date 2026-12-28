import { useState } from 'react';
import { countItem } from '../data/inventory';
import { AXES, itemPictureUrl, MATERIALS } from '../data/items';
import { canBuyTool, ownedTools, worthOf, type ProgressActions } from '../hooks/useProgress';
import type { Progress } from '../storage/progressStorage';
import { PixelIcon } from './PixelIcon';
import { Portrait } from './Portrait';
import { WorldPanel } from './WorldPanel';

interface SmithPanelProps {
  progress: Progress;
  actions: ProgressActions;
  onClose: () => void;
}

const Price = ({ coins }: { coins: number }) => <span className="price"><PixelIcon name="coin" />{coins}</span>;

/** The smith gives coins for wood, and sells axes. */
export function SmithPanel({ progress, actions, onClose }: SmithPanelProps) {
  const goods = MATERIALS.map((material) => ({ ...material, count: countItem(progress, material.id) })).filter(({ count }) => count);
  const [tab, setTab] = useState<'sell' | 'buy'>('sell');
  const talk = tab === 'buy' ? 'Kapak buatanku tajem semua. Makin bagus kapaknya, makin cepet pohonnya tumbang.'
    : goods.length ? 'Nah, ini kayu bagus! Tunguku butuh banyak. Sini, aku beli.'
      : 'Belum bawa kayu ya? Tebang pohon di Kebun Tier 3 kamu, terus bawa kayunya ke sini.';
  return (
    <WorldPanel title="Pandai Besi" ribbon="purple" onClose={onClose}>
      <div className="wolf-top">
        <Portrait person="smith" />
        <p className="shop-talk" role="status">{talk}</p>
      </div>
      <div className="shop-tabs">
        <button type="button" aria-pressed={tab === 'sell'} onClick={() => setTab('sell')}>Jual kayu</button>
        <button type="button" aria-pressed={tab === 'buy'} onClick={() => setTab('buy')}>Beli kapak</button>
        <span className="shop-coins" aria-label={`Koin kamu: ${progress.coins}`}><Price coins={progress.coins} /></span>
      </div>
      {tab === 'sell' ? (
        <>
          <ul className="item-list">
            {goods.map(({ id, label, price, count }) => (
              <li key={id}>
                <img src={itemPictureUrl(id)} alt="" />
                <span><b>{label} ×{count}</b><small>laku <Price coins={price} /> per batang</small></span>
                <button type="button" className="button wood" aria-label={`Jual 1 ${label}`} onClick={() => actions.sell(id, 1)}>Jual 1</button>
              </li>
            ))}
          </ul>
          {goods.length > 0 && <button type="button" className="button green shop-all" onClick={() => actions.sellAll('wood')}>Jual semua<Price coins={worthOf(progress, MATERIALS)} /></button>}
        </>
      ) : (
        <ul className="item-list">
          {AXES.filter(({ price }) => price > 0).map(({ id, label, about, price }) => {
            const owned = ownedTools(progress).includes(id);
            return (
              <li key={id}>
                <img src={itemPictureUrl(id)} alt="" />
                <span><b>{label}</b><small>{about}</small></span>
                <button type="button" className="button green" aria-label={owned ? `${label} sudah punya` : `Beli ${label}`} disabled={!canBuyTool(progress, id)} onClick={() => actions.buyTool(id)}>{owned ? 'Punya' : <Price coins={price} />}</button>
              </li>
            );
          })}
        </ul>
      )}
    </WorldPanel>
  );
}
