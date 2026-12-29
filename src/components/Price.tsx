import { coinText } from '../data/coins';
import { PixelIcon } from './PixelIcon';

/** An amount of coins, with the coin in front. */
export const Price = ({ coins }: { coins: number }) => <span className="price"><PixelIcon name="coin" />{coinText(coins)}</span>;
