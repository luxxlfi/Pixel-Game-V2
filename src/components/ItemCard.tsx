import { coinText } from '../data/coins';
import { CARRIED, hasRoom, type Place } from '../data/inventory';
import { cropOfSeed, getCrop, getLand, isCrop, isSeed } from '../data/farm';
import { CAN_SIZE, getAxe, getFarmTool, getFish, getMaterial, getRod, isAxe, isFarmTool, isMaterial, isRod, itemPictureUrl, labelOf, stackLimit, type ItemId } from '../data/items';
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
const SHORTCUTS: Record<Place, [string, string]> = { bar: ['Taruh di bar', 'Bar penuh'], bag: ['Masukin tas', 'Tas penuh'], chest: ['Simpan', 'Kotak penuh'], chest2: ['Simpan', 'Kotak penuh'], rack: ['Taruh di rak', 'Rak penuh'], shed: ['Simpan', 'Gudang penuh'] };

/** The kind of an item, and what it is good for. */
function describe(id: ItemId, water: number) {
  const worth = (price: number) => <><PixelIcon name="coin" />{coinText(price)}</>;
  if (isRod(id)) return { kind: 'Pancing', about: getRod(id).about };
  if (isAxe(id)) return { kind: 'Kapak', about: getAxe(id).about };
  if (id === 'watering-can') return { kind: `Air ${water}/${CAN_SIZE}`, about: getFarmTool(id).about };
  if (isFarmTool(id)) return { kind: 'Alat kebun', about: getFarmTool(id).about };
  if (isMaterial(id)) return { kind: 'Bahan', about: <>Laku {worth(getMaterial(id).price)} di Pandai Besi.</> };
  if (isSeed(id)) return { kind: 'Bibit', about: `Tier ${cropOfSeed(id).tier}. Pegang, terus tanam di ${getLand(cropOfSeed(id).tier).label}.` };
  if (isCrop(id)) return { kind: 'Panen', about: <>Laku {worth(getCrop(id).price)} di Toko Sanverse.</> };
  return { kind: 'Ikan', about: <>Laku {worth(getFish(id).price)} per ekor.</> };
}

/** Tells about the chosen item, and what can be done with it. */
export function ItemCard({ progress, actions, sorting }: ItemCardProps) {
  const { chosen, chosenStack, shortcut, unfit, clear } = sorting;
  if (!chosen || !chosenStack) {
    return <div className="item-card"><p className="item-help">Tekan barang, terus tekan kotak tujuannya. Bisa juga digeser.</p></div>;
  }
  const { id, count } = chosenStack;
  const { kind, about } = describe(id, progress.water);
  const to = shortcut(chosen);
  const [verb, full] = !CARRIED.includes(chosen.place) ? ['Ambil', 'Tas penuh'] : unfit(chosen) ? ['', to[0] === 'shed' ? 'Khusus kebun' : 'Khusus pancing'] : SHORTCUTS[to[0]];
  const room = hasRoom(progress, id, to);
  const held = chosen.place === 'bar' && progress.hand === chosen.index;
  return (
    <div className="item-card">
      <img src={itemPictureUrl(id)} alt="" />
      <div className="item-about">
        <p><b>{labelOf(id)}</b><span>{stackLimit(id) === 1 ? kind : `${kind} ×${count}`}</span></p>
        <p>{about}</p>
      </div>
      <div className="item-actions">
        {chosen.place === 'bar' && <button type="button" className="button wood" onClick={() => { actions.hold(held ? null : chosen.index); clear(); }}>{held ? 'Lepas' : 'Pegang'}</button>}
        <button type="button" className="button green" disabled={!room} onClick={() => { actions.send(chosen, to); clear(); }}>{room ? verb : full}</button>
      </div>
    </div>
  );
}
