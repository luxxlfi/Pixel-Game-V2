import { hasRoom, type Place } from '../data/inventory';
import { getFish, getRod, isRod, itemPictureUrl, labelOf } from '../data/items';
import type { ProgressActions } from '../hooks/useProgress';
import type { Sorting } from '../hooks/useSorting';
import type { Progress } from '../storage/progressStorage';
import { PixelIcon } from './PixelIcon';

interface ItemCardProps {
  progress: Progress;
  actions: ProgressActions;
  sorting: Sorting;
}

/** What the button for the shortcut says, by where the things go, and what it says when there is no room. */
const SHORTCUTS: Record<Place, [string, string]> = { bar: ['Taruh di bar', 'Bar penuh'], bag: ['Masukin tas', 'Tas penuh'], chest: ['Simpan', 'Kotak penuh'], rack: ['Taruh di rak', 'Rak penuh'] };

/** Tells about the chosen item, and what can be done with it. */
export function ItemCard({ progress, actions, sorting }: ItemCardProps) {
  const { chosen, chosenStack, shortcut, unfit, clear } = sorting;
  if (!chosen || !chosenStack) {
    return <div className="item-card"><p className="item-help">Tekan barang, terus tekan kotak tujuannya. Bisa juga digeser.</p></div>;
  }
  const { id, count } = chosenStack;
  const to = shortcut(chosen);
  const [verb, full] = chosen.place === 'chest' || chosen.place === 'rack' ? ['Ambil', 'Tas penuh'] : unfit(chosen) ? ['', 'Khusus pancing'] : SHORTCUTS[to[0]];
  const room = hasRoom(progress, id, to);
  const held = chosen.place === 'bar' && progress.hand === chosen.index;
  return (
    <div className="item-card">
      <img src={itemPictureUrl(id)} alt="" />
      <div className="item-about">
        <p><b>{labelOf(id)}</b><span>{isRod(id) ? 'Pancing' : `Ikan ×${count}`}</span></p>
        <p>{isRod(id) ? getRod(id).about : <>Laku <PixelIcon name="coin" />{getFish(id).price} per ekor.</>}</p>
      </div>
      <div className="item-actions">
        {chosen.place === 'bar' && <button type="button" className="button wood" onClick={() => { actions.hold(held ? null : chosen.index); clear(); }}>{held ? 'Lepas' : 'Pegang'}</button>}
        <button type="button" className="button green" disabled={!room} onClick={() => { actions.send(chosen, to); clear(); }}>{room ? verb : full}</button>
      </div>
    </div>
  );
}
