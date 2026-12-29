export type Gender = 'female' | 'male';
export type Direction = 'front' | 'right' | 'back' | 'left';
export type Height = 'short' | 'medium' | 'tall';

export type CosmeticCategory =
  | 'face'
  | 'hair'
  | 'eyes'
  | 'mouth'
  | 'skinTone'
  | 'shirt'
  | 'pants'
  | 'shoes'
  | 'hat'
  | 'glasses'
  | 'accessory';

export interface CharacterCosmetics {
  face: string | null;
  hair: string | null;
  eyes: string | null;
  mouth: string | null;
  skinTone: string | null;
  shirt: string | null;
  pants: string | null;
  shoes: string | null;
  hat: string | null;
  glasses: string | null;
  accessory: string | null;
}

export interface CharacterAppearance {
  /** What the player calls this character. Empty for characters from before they had names. */
  name: string;
  gender: Gender;
  direction: Direction;
  height: Height;
  cosmetics: CharacterCosmetics;
  /** What each character last wore. Items cut for one of them wait here while the other one is on stage. */
  outfits: Partial<Record<Gender, CharacterCosmetics>>;
  /** "#rrggbb", or null for the colours of the original artwork. */
  hairColor: string | null;
  hairHighlight: string | null;
  /** Shared by both characters, like the hair colour. */
  skinColor: string | null;
  /** Keeps unknown legacy/future equipped values intact when reading and saving a slot. */
  equipped: Record<string, unknown>;
}

export const COSMETIC_CATEGORIES: CosmeticCategory[] = [
  'face', 'hair', 'eyes', 'mouth', 'skinTone', 'shirt', 'pants', 'shoes', 'hat', 'glasses', 'accessory',
];
