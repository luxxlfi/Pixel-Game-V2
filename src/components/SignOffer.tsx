import { coinText } from '../data/coins';
import { levelOf } from '../data/level';
import { Price } from './Price';

interface SignOfferProps {
  /** What the button does. */
  label: string;
  price: number;
  /** The level that the player needs. */
  needs: number;
  coins: number;
  xp: number;
  /** Something else that has to be done before. */
  before?: string | false;
  /** Where a new player gets coins and experience. */
  hint?: string | false;
  onBuy: () => void;
}

/** The button on a sign that sells something, and what the player still lacks for it. */
export function SignOffer({ label, price, needs, coins, xp, before, hint, onBuy }: SignOfferProps) {
  const level = levelOf(xp);
  const [tooLow, missing] = [level < needs, price - coins];
  const lacks = [
    tooLow && `Butuh Level ${needs}, kamu masih Level ${level}.`,
    `Koin kamu ${coinText(coins)}${missing > 0 ? `, kurang ${coinText(missing, true)} lagi` : ''}.`,
    (tooLow || missing > 0) && hint,
  ];
  return (
    <>
      <button type="button" className="button green shop-all" disabled={Boolean(before) || tooLow || missing > 0} onClick={onBuy}>{label}<Price coins={price} /></button>
      <p className="land-coins" role="status">{before || lacks.filter(Boolean).join(' ')}</p>
    </>
  );
}
