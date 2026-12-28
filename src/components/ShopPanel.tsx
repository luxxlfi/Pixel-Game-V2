import { useState } from 'react';
import { countItem, hasRoom, RODS_FIRST } from '../data/inventory';
import { FISH, itemPictureUrl, RODS } from '../data/items';
import { ownedRods, worthOfFish, type ProgressActions } from '../hooks/useProgress';
import type { Progress } from '../storage/progressStorage';
import { PixelIcon } from './PixelIcon';
import { WorldPanel } from './WorldPanel';

interface ShopPanelProps {
  progress: Progress;
  actions: ProgressActions;
  onClose: () => void;
}

const Price = ({ coins }: { coins: number }) => <span className="price"><PixelIcon name="coin" />{coins}</span>;

/** Pak Jala buys fish, and sells rods. */
export function ShopPanel({ progress, actions, onClose }: ShopPanelProps) {
  const [tab, setTab] = useState<'sell' | 'buy'>('sell');
  const fish = FISH.map((kind) => ({ ...kind, count: countItem(progress, kind.id) })).filter(({ count }) => count);
  return (
    <WorldPanel title="Pak Jala" ribbon="purple" onClose={onClose}>
      <p className="shop-talk">{tab === 'buy' ? '“Pancing bagus, ikannya juga bagus.”' : fish.length ? '“Wah, seger-seger! Sini gua beli.”' : '“Belum bawa ikan, ya? Mancing dulu di kolam rumah kamu.”'}</p>
      <div className="shop-tabs">
        <button type="button" aria-pressed={tab === 'sell'} onClick={() => setTab('sell')}>Jual ikan</button>
        <button type="button" aria-pressed={tab === 'buy'} onClick={() => setTab('buy')}>Beli pancing</button>
        <span className="shop-coins" aria-label={`Koin kamu: ${progress.coins}`}><Price coins={progress.coins} /></span>
      </div>
      {tab === 'sell' ? (
        <>
          <ul className="item-list">
            {fish.map(({ id, label, price, count }) => (
              <li key={id}>
                <img src={itemPictureUrl(id)} alt="" />
                <span><b>{label} ×{count}</b><small><Price coins={price} /> per ekor</small></span>
                <button type="button" className="button wood" aria-label={`Jual 1 ${label}`} onClick={() => actions.sell(id, 1)}>Jual 1</button>
              </li>
            ))}
          </ul>
          {fish.length > 0 && <button type="button" className="button green shop-all" onClick={actions.sellAll}>Jual semua<Price coins={worthOfFish(progress)} /></button>}
        </>
      ) : (
        <ul className="item-list">
          {RODS.filter(({ price }) => price > 0).map(({ id, label, about, price }) => {
            const owned = ownedRods(progress).includes(id);
            return (
              <li key={id}>
                <img src={itemPictureUrl(id)} alt="" />
                <span><b>{label}</b><small>{about}</small></span>
                <button type="button" className="button green" aria-label={owned ? `${label} sudah punya` : `Beli ${label}`} disabled={owned || progress.coins < price || !hasRoom(progress, id, RODS_FIRST)} onClick={() => actions.buyRod(id)}>{owned ? 'Punya' : <Price coins={price} />}</button>
              </li>
            );
          })}
        </ul>
      )}
    </WorldPanel>
  );
}
