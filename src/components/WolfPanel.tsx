import { useState } from 'react';
import { playSound } from '../audio/sound';
import { countItem, hasRoom, TOOLS_FIRST } from '../data/inventory';
import { FISH, itemPictureUrl, RODS, type FishId } from '../data/items';
import { ownedRods, worthOf, type ProgressActions } from '../hooks/useProgress';
import type { Progress } from '../storage/progressStorage';
import { PixelIcon } from './PixelIcon';
import { WolfPortrait, type Meal } from './WolfPortrait';
import { WorldPanel } from './WorldPanel';

interface WolfPanelProps {
  progress: Progress;
  actions: ProgressActions;
  /** Called with every meal. */
  onFed: () => void;
  onClose: () => void;
}

const Price = ({ coins }: { coins: number }) => <span className="price"><PixelIcon name="coin" />{coins}</span>;

/** The wolf gives coins for the fish that it gets to eat, and swaps rods for coins. */
export function WolfPanel({ progress, actions, onFed, onClose }: WolfPanelProps) {
  const [tab, setTab] = useState<'feed' | 'buy'>('feed');
  const [meal, setMeal] = useState<Meal | null>(null);
  const fish = FISH.map((kind) => ({ ...kind, count: countItem(progress, kind.id) })).filter(({ count }) => count);
  const eat = (first: FishId, coins: number) => {
    setMeal({ count: (meal?.count ?? 0) + 1, fish: first, coins });
    playSound('eat');
    onFed();
  };
  const talk = tab === 'buy' ? 'Serigalanya nyimpen pancing bagus. Mau tuker sama koin kamu?'
    : meal ? `Nyam nyam! Serigalanya seneng, kamu dikasih ${meal.coins} koin.`
      : fish.length ? 'Serigalanya ngendus-ngendus ikan kamu. Kayaknya dia laper!'
        : 'Serigalanya laper, tapi kamu belum bawa ikan. Mancing dulu di kolam rumah kamu.';
  return (
    <WorldPanel title="Serigala Putih" ribbon="blue" onClose={onClose}>
      <div className="wolf-top">
        <WolfPortrait meal={meal} />
        <p className="shop-talk" role="status">{talk}</p>
      </div>
      <div className="shop-tabs">
        <button type="button" aria-pressed={tab === 'feed'} onClick={() => setTab('feed')}>Kasih makan</button>
        <button type="button" aria-pressed={tab === 'buy'} onClick={() => setTab('buy')}>Beli pancing</button>
        <span className="shop-coins" aria-label={`Koin kamu: ${progress.coins}`}><Price coins={progress.coins} /></span>
      </div>
      {tab === 'feed' ? (
        <>
          <ul className="item-list">
            {fish.map(({ id, label, price, count }) => (
              <li key={id}>
                <img src={itemPictureUrl(id)} alt="" />
                <span><b>{label} ×{count}</b><small>dapat <Price coins={price} /> per ekor</small></span>
                <button type="button" className="button wood" aria-label={`Kasih 1 ${label}`} onClick={() => { actions.sell(id, 1); eat(id, price); }}>Kasih 1</button>
              </li>
            ))}
          </ul>
          {fish.length > 0 && <button type="button" className="button green shop-all" onClick={() => { actions.sellAll('fish'); eat(fish[0].id, worthOf(progress, FISH)); }}>Kasih semua<Price coins={worthOf(progress, FISH)} /></button>}
        </>
      ) : (
        <ul className="item-list">
          {RODS.filter(({ price }) => price > 0).map(({ id, label, about, price }) => {
            const owned = ownedRods(progress).includes(id);
            return (
              <li key={id}>
                <img src={itemPictureUrl(id)} alt="" />
                <span><b>{label}</b><small>{about}</small></span>
                <button type="button" className="button green" aria-label={owned ? `${label} sudah punya` : `Beli ${label}`} disabled={owned || progress.coins < price || !hasRoom(progress, id, TOOLS_FIRST)} onClick={() => actions.buyRod(id)}>{owned ? 'Punya' : <Price coins={price} />}</button>
              </li>
            );
          })}
        </ul>
      )}
    </WorldPanel>
  );
}
