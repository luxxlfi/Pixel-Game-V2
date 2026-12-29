import houseUrl from '../../assets/ui/panels/stone-house.png';
import { CROPS, LANDS } from './farm';
import { STONE_HOUSE } from './house';
import { AXES, itemPictureUrl, RODS } from './items';

/** Something that the player may buy from a level on. */
export interface Unlock {
  level: number;
  label: string;
  /** Where it is sold. */
  where: string;
  /** Address of its picture. */
  picture: string;
}

/** From the lowest level to the highest. */
export const UNLOCKS: Unlock[] = [
  ...LANDS.map(({ tier, label, needs }) => ({ level: needs, label, where: 'Papan di halaman rumah', picture: itemPictureUrl(CROPS.find((crop) => crop.tier === tier)!.id) })),
  { level: STONE_HOUSE.needs, label: STONE_HOUSE.label, where: 'Papan di depan rumah', picture: houseUrl },
  ...RODS.filter(({ price }) => price > 0).map(({ id, label, needs }) => ({ level: needs, label, where: 'Serigala Putih di kampung', picture: itemPictureUrl(id) })),
  ...AXES.filter(({ price }) => price > 0).map(({ id, label, needs }) => ({ level: needs, label, where: 'Pandai Besi di kampung', picture: itemPictureUrl(id) })),
].sort((a, b) => a.level - b.level);
