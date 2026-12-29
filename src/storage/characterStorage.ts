import { CHARACTER_SLOT_PREFIX, LAST_SLOT_KEY, store } from './gameSave';
import { isHexColor } from '../data/hairColors';
import { cosmeticCatalog, getCosmetic, getCosmeticByLabel, hairFor } from '../data/assetCatalog';
import { COSMETIC_CATEGORIES, type CharacterAppearance, type CharacterCosmetics, type CosmeticCategory, type Direction, type Gender, type Height } from '../types/character';

export const CHARACTER_SCHEMA_VERSION = 2;
/** The most letters that fit on the sign above a character. */
export const LONGEST_NAME = 16;
export type CharacterSlot = 1 | 2 | 3;

export interface StoredCharacter {
  schemaVersion?: number;
  name?: unknown;
  gender?: unknown;
  direction?: unknown;
  height?: unknown;
  hairColor?: unknown;
  hairHighlight?: unknown;
  skinColor?: unknown;
  selections?: Record<string, unknown>;
  cosmetics?: Partial<Record<CosmeticCategory, unknown>>;
  outfits?: unknown;
  equipped?: Record<string, unknown>;
}

const validGenders: Gender[] = ['female', 'male'];
const validDirections: Direction[] = ['front', 'right', 'back', 'left'];
const validHeights: Height[] = ['short', 'medium', 'tall'];

/** What a new character wears. It is there in a cut for each of the two. */
const STARTER_CLOTHES: Partial<Record<CosmeticCategory, string>> = { shirt: 'kaos-hitam', pants: 'celana-hitam', shoes: 'sandal-jepit' };

export function slotKey(slot: CharacterSlot): string {
  return `${CHARACTER_SLOT_PREFIX}${slot}`;
}

/** A name in one line, without what cannot be seen, and not too long. */
export const tidyName = (value: unknown) => (typeof value === 'string' ? [...value.replace(/[\p{C}\p{Z}\s]+/gu, ' ').trim()].slice(0, LONGEST_NAME).join('').trim() : '');

export function makeDefaultAppearance(): CharacterAppearance {
  return {
    name: '',
    gender: 'female',
    direction: 'front',
    height: 'medium',
    cosmetics: {
      face: null,
      hair: hairFor('female'),
      eyes: cosmeticCatalog.eyes[0]?.id ?? null,
      mouth: cosmeticCatalog.mouth[0]?.id ?? null,
      skinTone: null,
      shirt: selectKnownCosmetic('shirt', STARTER_CLOTHES.shirt),
      pants: selectKnownCosmetic('pants', STARTER_CLOTHES.pants),
      shoes: selectKnownCosmetic('shoes', STARTER_CLOTHES.shoes),
      hat: null,
      glasses: null,
      accessory: null,
    },
    outfits: {},
    hairColor: null,
    hairHighlight: null,
    skinColor: null,
    equipped: {},
  };
}

function selectKnownCosmetic(category: CosmeticCategory, value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return getCosmetic(category, value)?.id ?? getCosmeticByLabel(category, value)?.id ?? null;
}

function readOutfits(value: unknown): CharacterAppearance['outfits'] {
  const outfits: CharacterAppearance['outfits'] = {};
  for (const gender of validGenders) {
    const saved = (value as Partial<Record<Gender, unknown>> | null | undefined)?.[gender];
    if (!saved || typeof saved !== 'object') continue;
    const items = saved as Partial<Record<CosmeticCategory, unknown>>;
    outfits[gender] = Object.fromEntries(COSMETIC_CATEGORIES.map((category) => [category, selectKnownCosmetic(category, items[category])])) as Record<CosmeticCategory, string | null>;
  }
  return outfits;
}

export function normalizeStoredCharacter(value: unknown): CharacterAppearance | null {
  if (!value || typeof value !== 'object') return null;
  const stored = value as StoredCharacter;
  const gender = stored.gender as Gender;
  if (!validGenders.includes(gender)) return null;
  const fallback = makeDefaultAppearance();
  const selections = stored.selections && typeof stored.selections === 'object' ? stored.selections : {};
  const cosmetics = stored.cosmetics && typeof stored.cosmetics === 'object' ? stored.cosmetics : {};
  const equipped = stored.equipped && typeof stored.equipped === 'object' ? stored.equipped : {};
  const result: CharacterCosmetics = { ...fallback.cosmetics };

  for (const category of Object.keys(result) as CosmeticCategory[]) {
    const fromNewSchema = cosmetics[category];
    const fromLegacySelections = selections[category];
    const fromEquipped = equipped[category];
    const candidate = fromNewSchema ?? fromLegacySelections ?? fromEquipped;
    // Missing or unknown values keep the default, so old or partial saves do not load without hair or a face.
    // Clothes are the exception: whoever was saved without them took them off, or is from before there were starter clothes.
    result[category] = selectKnownCosmetic(category, candidate) ?? (category in STARTER_CLOTHES ? null : fallback.cosmetics[category]);
  }

  return {
    name: tidyName(stored.name),
    gender,
    direction: validDirections.includes(stored.direction as Direction) ? (stored.direction as Direction) : 'front',
    height: validHeights.includes(stored.height as Height) ? (stored.height as Height) : 'medium',
    // Saves from before each character had their own hairstyles can hold one that belongs to the other.
    cosmetics: { ...result, hair: hairFor(gender, result.hair) },
    // Older saves have no outfits. Whoever is not on stage may own what is in `cosmetics`.
    outfits: { female: result, male: result, ...readOutfits(stored.outfits) },
    hairColor: isHexColor(stored.hairColor) ? stored.hairColor : null,
    hairHighlight: isHexColor(stored.hairHighlight) ? stored.hairHighlight : null,
    skinColor: isHexColor(stored.skinColor) ? stored.skinColor : null,
    equipped: { ...equipped },
  };
}

export function readCharacterSlot(slot: CharacterSlot): CharacterAppearance | null {
  try {
    const raw = window.localStorage.getItem(slotKey(slot));
    if (!raw) return null;
    return normalizeStoredCharacter(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function writeCharacterSlot(slot: CharacterSlot, appearance: CharacterAppearance): boolean {
  try {
    const value: StoredCharacter = {
      schemaVersion: CHARACTER_SCHEMA_VERSION,
      name: tidyName(appearance.name),
      gender: appearance.gender,
      direction: appearance.direction,
      height: appearance.height,
      selections: {
        hair: appearance.cosmetics.hair,
        eyes: appearance.cosmetics.eyes,
        mouth: appearance.cosmetics.mouth,
      },
      cosmetics: appearance.cosmetics,
      outfits: appearance.outfits,
      hairColor: appearance.hairColor,
      hairHighlight: appearance.hairHighlight,
      skinColor: appearance.skinColor,
      equipped: appearance.equipped,
    };
    store(slotKey(slot), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

/** The character that was used last. Without a note about that: the one in the first slot that has one. */
export function readLastCharacter(): { slot: CharacterSlot; appearance: CharacterAppearance } | null {
  let last: string | null = null;
  try {
    last = window.localStorage.getItem(LAST_SLOT_KEY);
  } catch { /* Then the slots cannot be read either. */ }
  const slots: CharacterSlot[] = [1, 2, 3];
  for (const slot of [...slots.filter((one) => String(one) === last), ...slots]) {
    const appearance = readCharacterSlot(slot);
    if (appearance) return { slot, appearance };
  }
  return null;
}

export function writeLastSlot(slot: CharacterSlot): void {
  try {
    store(LAST_SLOT_KEY, String(slot));
  } catch { /* The game goes on without it. */ }
}
