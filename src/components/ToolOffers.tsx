import { itemPictureUrl, type Axe, type Rod } from '../data/items';
import { levelOf } from '../data/level';
import { canBuyTool, ownedTools, type ProgressActions } from '../hooks/useProgress';
import type { Progress } from '../storage/progressStorage';
import { PixelIcon } from './PixelIcon';

/** The rods or axes that somebody sells. */
export function ToolOffers({ tools, progress, actions }: { tools: (Rod | Axe)[]; progress: Progress; actions: ProgressActions }) {
  const [owned, level] = [ownedTools(progress), levelOf(progress.xp)];
  return (
    <ul className="item-list">
      {tools.filter(({ price }) => price > 0).map(({ id, label, about, price, needs }) => {
        const [has, tooLow] = [owned.includes(id), level < needs];
        return (
          <li key={id}>
            <img src={itemPictureUrl(id)} alt="" />
            <span><b>{label}</b><small>{about}</small></span>
            <button type="button" className="button green" aria-label={has ? `${label} sudah punya` : tooLow ? `${label} butuh Level ${needs}` : `Beli ${label}`} disabled={!canBuyTool(progress, id)} onClick={() => actions.buyTool(id)}>
              {has ? 'Punya' : tooLow ? `Level ${needs}` : <span className="price"><PixelIcon name="coin" />{price}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
