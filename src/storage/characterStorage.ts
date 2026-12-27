import { isHexColor } from '../data/hairColors';
import { cosmeticCatalog, getCosmetic, getCosmeticByLabel } from '../data/assetCatalog';
import type { CharacterAppearance, CharacterCosmetics, CosmeticCategory, Direction, Gender, Height } from '../types/character';

export const CHARACTER_SLOT_PREFIX = 'pixel-world:character-slot:';
export const CHARACTER_SCHEMA_VERSION = 2;
export type CharacterSlot = 1 | 2 | 3;

export interface StoredCharacter {
  schemaVersion?: number;
  gender?: unknown;
  direction?: unknown;
  height?: unknown;
  hairColor?: unknown;
  hairHighlight?: unknown;
  selections?: Record<string, unknown>;
  cosmetics?: Partial<Record<CosmeticCategory, unknown>>;
  equipped?: Record<string, unknown>;
}

const validGenders: Gender[] = ['female', 'male'];
const validDirections: Direction[] = ['front', 'right', 'back', 'left'];
const validHeights: Height[] = ['short', 'medium', 'tall'];

export function slotKey(slot: CharacterSlot): string {
  return `${CHARACTER_SLOT_PREFIX}${slot}`;
}

export function makeDefaultAppearance(): CharacterAppearance {
  return {
    gender: 'female',
    direction: 'front',
    height: 'medium',
    cosmetics: {
      face: null,
      hair: cosmeticCatalog.hair[0]?.id ?? null,
      eyes: cosmeticCatalog.eyes[0]?.id ?? null,
      mouth: cosmeticCatalog.mouth[0]?.id ?? null,
      skinTone: null,
      shirt: null,
      pants: null,
      shoes: null,
      hat: null,
      glasses: null,
      accessory: null,
    },
    hairColor: null,
    hairHighlight: null,
    equipped: {},
  };
}

function selectKnownCosmetic(category: CosmeticCategory, value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return getCosmetic(category, value)?.id ?? getCosmeticByLabel(category, value)?.id ?? null;
}

export function normalizeStoredCharacter(value: unknown): CharacterAppearance | null {
  if (!value || typeof value !== 'object') return null;
  const stored = value as StoredCharacter;
  if (!validGenders.includes(stored.gender as Gender)) return null;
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
    result[category] = selectKnownCosmetic(category, candidate) ?? fallback.cosmetics[category];
  }

  return {
    gender: stored.gender as Gender,
    direction: validDirections.includes(stored.direction as Direction) ? (stored.direction as Direction) : 'front',
    height: validHeights.includes(stored.height as Height) ? (stored.height as Height) : 'medium',
    cosmetics: result,
    hairColor: isHexColor(stored.hairColor) ? stored.hairColor : null,
    hairHighlight: isHexColor(stored.hairHighlight) ? stored.hairHighlight : null,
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
      gender: appearance.gender,
      direction: appearance.direction,
      height: appearance.height,
      selections: {
        hair: appearance.cosmetics.hair,
        eyes: appearance.cosmetics.eyes,
        mouth: appearance.cosmetics.mouth,
      },
      cosmetics: appearance.cosmetics,
      hairColor: appearance.hairColor,
      hairHighlight: appearance.hairHighlight,
      equipped: appearance.equipped,
    };
    window.localStorage.setItem(slotKey(slot), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
