import { makeDefaultAppearance } from '../storage/characterStorage';
import type { CharacterAppearance } from '../types/character';

const base = makeDefaultAppearance();

/** How the people of the village look. They are dressed from the same wardrobe as the player. */
export const people: Record<string, CharacterAppearance> = {
  'fish-buyer': {
    ...base,
    gender: 'male',
    height: 'medium',
    cosmetics: { ...base.cosmetics, hair: 'layer-pendek', mouth: 'smile', shirt: 'kemeja-dasi', pants: 'jeans-panjang', shoes: 'sneakers-biru', hat: 'kupluk-inggris' },
    hairColor: '#a7a39b',
    skinColor: '#c08a5e',
  },
};
