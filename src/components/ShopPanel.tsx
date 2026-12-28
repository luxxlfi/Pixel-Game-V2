import { useEffect, useState } from 'react';
import { countItem } from '../data/inventory';
import { itemPictureUrl } from '../data/items';
import { CROPS, LANDS, seedOf, type Crop } from '../data/farm';
import { spriteGroups, worldPictureUrl } from '../data/world';
import { canBuySeeds, worthOf, type ProgressActions } from '../hooks/useProgress';
import type { Progress } from '../storage/progressStorage';
import { PixelIcon } from './PixelIcon';
import { WorldPanel } from './WorldPanel';

interface ShopPanelProps {
  progress: Progress;
  actions: ProgressActions;
  onClose: () => void;
}

const Price = ({ coins }: { coins: number }) => <span className="price"><PixelIcon name="coin" />{coins}</span>;
/** How many bags one press can buy. */
const PACKS = [1, 5];
const { crops: pictures } = spriteGroups;
/** How much of her is in the picture, from the hat down. */
const PORTRAIT = 100;

/** Minutes until the first harvest, for a player who waters in time. */
const ripeIn = ({ seconds, steps }: Crop) => Math.max(1, Math.round((seconds * (steps.length - 1)) / 60));

/** The woman of the shop, who blinks now and then. */
function SellerPortrait() {
  const [blinks, setBlinks] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setBlinks(!blinks), blinks ? 130 : 2600);
    return () => clearTimeout(timer);
  }, [blinks]);
  const [x, y, width] = pictures['seller-front'].frames[blinks ? 2 : 0];
  return <span className="seller-portrait" aria-hidden="true" style={{ width, height: PORTRAIT, backgroundImage: `url("${worldPictureUrl('crops')}")`, backgroundPosition: `${-x}px ${-y}px` }} />;
}

/** The shop in the village: seeds for coins, and coins for the harvest. */
export function ShopPanel({ progress, actions, onClose }: ShopPanelProps) {
  const harvest = CROPS.map((crop) => ({ ...crop, count: countItem(progress, crop.id) })).filter(({ count }) => count);
  const hasGarden = progress.level >= LANDS[0].level;
  const [tab, setTab] = useState<'buy' | 'sell'>(harvest.length ? 'sell' : 'buy');
  const talk = tab === 'sell'
    ? harvest.length ? 'Wah, hasil kebunnya seger-seger! Sini aku beli.' : 'Belum bawa hasil panen ya? Nanti kalau udah panen, jual ke aku aja.'
    : hasGarden ? 'Halo! Mau nanam apa hari ini?' : 'Halo! Kamu belum punya kebun. Buka dulu lahannya, papannya ada di halaman rumah kamu.';
  return (
    <WorldPanel title="Toko Sanverse" ribbon="green" onClose={onClose}>
      <div className="wolf-top">
        <SellerPortrait />
        <p className="shop-talk" role="status">{talk}</p>
      </div>
      <div className="shop-tabs">
        <button type="button" aria-pressed={tab === 'buy'} onClick={() => setTab('buy')}>Beli bibit</button>
        <button type="button" aria-pressed={tab === 'sell'} onClick={() => setTab('sell')}>Jual panen</button>
        <span className="shop-coins" aria-label={`Koin kamu: ${progress.coins}`}><Price coins={progress.coins} /></span>
      </div>
      {tab === 'buy' ? (
        LANDS.map((land) => {
          const open = progress.level >= land.level;
          return (
            <section key={land.tier} className="tier" aria-label={`Tier ${land.tier}`}>
              <h3>Tier {land.tier} <small>{open ? `buat ${land.label}` : `terbuka di level ${land.level}`}</small></h3>
              <ul className="item-list seeds">
                {CROPS.filter(({ tier }) => tier === land.tier).map((crop) => {
                  const owned = countItem(progress, seedOf(crop.id));
                  return (
                    <li key={crop.id}>
                      <img src={itemPictureUrl(seedOf(crop.id))} alt="" />
                      <span>
                        <b>{crop.label}{owned > 0 && <em> punya {owned}</em>}</b>
                        <small>{crop.back === null ? 'Sekali panen' : 'Panen terus'}</small>
                        <small>{ripeIn(crop)} menit, laku <span className="worth">{crop.gives > 1 && `${crop.gives} ×`}<Price coins={crop.price} /></span></small>
                      </span>
                      <div className="packs">
                        {PACKS.map((count) => (
                          <button key={count} type="button" className="button green" aria-label={`Beli ${count} bibit ${crop.label}`} disabled={!open || !canBuySeeds(progress, crop.id, count)} onClick={() => actions.buySeeds(crop.id, count)}>
                            <span>{count}×</span><Price coins={crop.seedPrice * count} />
                          </button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      ) : (
        <>
          <ul className="item-list">
            {harvest.map(({ id, produce, price, count }) => (
              <li key={id}>
                <img src={itemPictureUrl(id)} alt="" />
                <span><b>{produce} ×{count}</b><small>laku <Price coins={price} /> per buah</small></span>
                <button type="button" className="button wood" aria-label={`Jual 1 ${produce}`} onClick={() => actions.sell(id, 1)}>Jual 1</button>
              </li>
            ))}
          </ul>
          {harvest.length > 0 && <button type="button" className="button green shop-all" onClick={() => actions.sellAll('harvest')}>Jual semua<Price coins={worthOf(progress, CROPS)} /></button>}
        </>
      )}
    </WorldPanel>
  );
}
