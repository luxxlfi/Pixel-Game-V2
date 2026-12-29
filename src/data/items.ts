import { cropOfSeed, getCrop, getLand, isCrop, isSeed, type CropId, type SeedId } from './farm';

const pictureUrls = import.meta.glob('../../assets/items/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export type RodId = 'rod-wood' | 'rod-bamboo' | 'rod-steel';
export type AxeId = 'axe-old' | 'axe-iron' | 'axe-steel';
export type FarmToolId = 'hoe' | 'watering-can';
export type MaterialId = 'wood';
export type FishId = 'mujair' | 'lele' | 'nila' | 'gurame' | 'koi';

export interface Rod {
  id: RodId;
  label: string;
  about: string;
  /** Coins. The first rod is not for sale. */
  price: number;
  /** The level that the player needs for buying it. */
  needs: number;
  /** World pixels that the float can fly. */
  reach: number;
  /** How much wider the green part of the game gets. */
  ease: number;
  /** How much more often rare fish bite. */
  luck: number;
}

export interface Axe {
  id: AxeId;
  label: string;
  about: string;
  /** Coins. The first axe is not for sale. */
  price: number;
  /** The level that the player needs for buying it. */
  needs: number;
  /** How often it has to hit until a tree falls. */
  hits: number;
  /** Pieces of wood that every tree gives on top. */
  extra: number;
}

export interface Fish {
  id: FishId;
  label: string;
  /** Coins that the wolf gives for it. */
  price: number;
  /** Experience for pulling it in. */
  xp: number;
  /** How often it bites, compared to the others. */
  chance: number;
  rare: boolean;
  /** The game: how often the player has to hit, the width of the green part (1 is the whole bar), and how often per second the mark crosses the bar. */
  hits: number;
  width: number;
  speed: number;
}

/** From the simplest to the best. */
export const RODS: Rod[] = [
  { id: 'rod-wood', label: 'Pancing Kayu', about: 'Pancing pertama kamu.', price: 0, needs: 1, reach: 210, ease: 1, luck: 1 },
  { id: 'rod-bamboo', label: 'Pancing Bambu', about: 'Lempar lebih jauh, narik lebih gampang.', price: 150, needs: 2, reach: 250, ease: 1.25, luck: 1.6 },
  { id: 'rod-steel', label: 'Pancing Baja', about: 'Paling jauh, ikan langka lebih sering nyambar.', price: 600, needs: 4, reach: 290, ease: 1.5, luck: 2.6 },
];

/** The rod that waits on the rack in the house of a new player. */
export const FIRST_ROD: RodId = 'rod-wood';

/** From the simplest to the best. The first is stuck in the block in front of the house of a new player, the smith sells the others. */
export const AXES: Axe[] = [
  { id: 'axe-old', label: 'Kapak Tua', about: 'Pohon tier 3 tumbang dalam 4 tebasan.', price: 0, needs: 1, hits: 4, extra: 0 },
  { id: 'axe-iron', label: 'Kapak Besi', about: '3 tebasan, tiap pohon dapat 1 kayu lebih.', price: 400, needs: 10, hits: 3, extra: 1 },
  { id: 'axe-steel', label: 'Kapak Baja', about: '2 tebasan, tiap pohon dapat 2 kayu lebih.', price: 1500, needs: 13, hits: 2, extra: 2 },
];
export const FIRST_AXE: AxeId = 'axe-old';

/** How many beds one filling of the watering can is enough for. */
export const CAN_SIZE = 10;
/** They are kept in the shed above the first garden. */
export const FARM_TOOLS: { id: FarmToolId; label: string; about: string }[] = [
  { id: 'hoe', label: 'Cangkul', about: `Pegang, terus cangkul tanah di ${getLand(1).label}.` },
  { id: 'watering-can', label: 'Penyiram', about: `Sekali isi cukup buat ${CAN_SIZE} kali siram. Isi ulang di kolam.` },
];

/** price: coins that the smith gives for one piece. */
export const MATERIALS: { id: MaterialId; label: string; price: number }[] = [
  { id: 'wood', label: 'Kayu', price: 30 },
];

export const FISH: Fish[] = [
  { id: 'mujair', label: 'Mujair', price: 5, xp: 4, chance: 40, rare: false, hits: 2, width: 0.27, speed: 0.75 },
  { id: 'lele', label: 'Lele', price: 8, xp: 5, chance: 30, rare: false, hits: 2, width: 0.24, speed: 0.85 },
  { id: 'nila', label: 'Nila', price: 15, xp: 8, chance: 18, rare: false, hits: 3, width: 0.22, speed: 0.95 },
  { id: 'gurame', label: 'Gurame', price: 40, xp: 18, chance: 10, rare: true, hits: 3, width: 0.19, speed: 1.05 },
  { id: 'koi', label: 'Koi Emas', price: 150, xp: 50, chance: 2, rare: true, hits: 4, width: 0.16, speed: 1.15 },
];

/** What was harvested has the name of its plant. */
export type ItemId = RodId | AxeId | FarmToolId | FishId | MaterialId | SeedId | CropId;
export const isRod = (id: ItemId): id is RodId => RODS.some((rod) => rod.id === id);
export const isAxe = (id: ItemId): id is AxeId => AXES.some((axe) => axe.id === id);
export const isFarmTool = (id: ItemId): id is FarmToolId => FARM_TOOLS.some((tool) => tool.id === id);
export const isMaterial = (id: ItemId): id is MaterialId => MATERIALS.some((material) => material.id === id);
export const isFish = (id: ItemId): id is FishId => FISH.some((fish) => fish.id === id);
export const getRod = (id: RodId) => RODS.find((rod) => rod.id === id)!;
export const getAxe = (id: AxeId) => AXES.find((axe) => axe.id === id)!;
export const getFarmTool = (id: FarmToolId) => FARM_TOOLS.find((tool) => tool.id === id)!;
export const getMaterial = (id: MaterialId) => MATERIALS.find((material) => material.id === id)!;
export const getFish = (id: FishId) => FISH.find((fish) => fish.id === id)!;
const THINGS = [...RODS, ...AXES, ...FARM_TOOLS, ...FISH, ...MATERIALS];
export const labelOf = (id: ItemId) => (isSeed(id) ? `Bibit ${cropOfSeed(id).label}` : isCrop(id) ? getCrop(id).produce : THINGS.find((thing) => thing.id === id)!.label);
export const isItem = (id: unknown): id is ItemId => THINGS.some((thing) => thing.id === id) || isCrop(id) || isSeed(id);
/** What somebody buys from the player: fish, the harvest, and wood. */
export type GoodsId = FishId | CropId | MaterialId;
/** Coins for one piece, from the wolf, in the shop, or from the smith. */
export const priceOf = (id: GoodsId) => (isCrop(id) ? getCrop(id) : isMaterial(id) ? getMaterial(id) : getFish(id)).price;
/** How many of an item fit into one slot. */
export const stackLimit = (id: ItemId) => (isRod(id) || isAxe(id) || isFarmTool(id) ? 1 : isFish(id) ? 10 : 20);

/** Which fish bites. roll: a number from 0 to 1. */
export function fishFor(rod: RodId, roll = Math.random()): FishId {
  const { luck } = getRod(rod);
  const chances = FISH.map(({ chance, rare }) => chance * (rare ? luck : 1));
  let left = roll * chances.reduce((sum, chance) => sum + chance, 0);
  const index = chances.findIndex((chance) => (left -= chance) < 0);
  return FISH[index < 0 ? 0 : index].id;
}

export function itemPictureUrl(id: ItemId): string {
  const url = pictureUrls[`../../assets/items/${id}.png`];
  if (!url) throw new Error(`Missing picture of an item: ${id}`);
  return url;
}
