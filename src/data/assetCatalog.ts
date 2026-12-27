import manifest from './character-assets.json';
import type { CosmeticCategory, Direction, Gender } from '../types/character';

const importedPngUrls = import.meta.glob('../../assets/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

/** Box around the artwork inside one body-sheet cell, in source pixels. The feet stand on its bottom line. */
export interface ContentBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface BodyLayout {
  columns: number;
  rows: number;
  directions: Direction[];
  /** Preview pixels per source pixel. */
  scale: number;
  /** Height of the neck above the feet, in source pixels. Changing the character's height leaves everything above it alone. */
  neck: number;
  bounds: Record<Direction, ContentBounds>;
}

/** Preview pixels. x is relative to the body's centre line, y to the top of the head. */
export interface PreviewAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CosmeticAsset {
  id: string;
  label: string;
  asset: string;
  anchor: PreviewAnchor;
  /** Replaces the anchor in directions where the artwork sits elsewhere, e.g. a mouth seen from the side. */
  directionalAnchors?: Partial<Record<Direction, PreviewAnchor>>;
  directions: Direction[];
  url: string;
  directionalUrls: Partial<Record<Direction, string>>;
  /** Drawn behind the body, e.g. long hair falling down the back. */
  behindUrls: Partial<Record<Direction, string>>;
  /** Picture for the option button. */
  iconUrl: string;
  /** Set when the item is made for one character only. The other one cannot wear it. */
  gender?: Gender;
  /** Set for a hat that is pulled over the hair. The hair above its lower edge is hidden. */
  coversHair?: boolean;
  /** Set for hair with skin between the braids: the colour of that skin in the artwork, "#rrggbb". It follows the skin, not the hair. */
  scalp?: string;
  /** The same item with the man's own artwork. Without it, both characters wear the same. */
  male?: CosmeticAsset;
}

interface ManifestCosmetic {
  id: string;
  label: string;
  asset: string;
  anchor: PreviewAnchor;
  directionalAnchors?: Partial<Record<Direction, PreviewAnchor>>;
  directions?: Direction[];
  directionalAssets?: Partial<Record<Direction, string>>;
  behindAsset?: string;
  directionalBehindAssets?: Partial<Record<Direction, string>>;
  iconAsset?: string;
  gender?: Gender;
  /** The pair of characters the artwork was drawn for. The item is not offered while the other pair is in use. */
  bodySet?: string;
  coversHair?: boolean;
  scalp?: string;
  /** What is different on the man. Everything else comes from the item itself. */
  male?: Partial<Omit<ManifestCosmetic, 'male'>>;
}

const allManifestCosmetics = manifest.cosmetics as Record<string, ManifestCosmetic[]>;

function resolveAsset(assetPath: string): string {
  const importKey = `../../${assetPath}`;
  const url = importedPngUrls[importKey];
  if (!url) throw new Error(`PNG asset listed in the manifest was not found: ${assetPath}`);
  return url;
}

function resolveDirections(assets: Partial<Record<Direction, string>>): Partial<Record<Direction, string>> {
  return Object.fromEntries(Object.entries(assets).map(([direction, assetPath]) => [direction, resolveAsset(assetPath)]));
}

function resolveCosmetic({ male, ...item }: ManifestCosmetic): CosmeticAsset {
  return {
    ...item,
    directions: item.directions ?? ['front'],
    url: resolveAsset(item.asset),
    directionalUrls: resolveDirections(item.directionalAssets ?? {}),
    behindUrls: resolveDirections({ ...(item.behindAsset && { front: item.behindAsset }), ...item.directionalBehindAssets }),
    iconUrl: resolveAsset(item.iconAsset ?? item.asset),
    // An ID of its own keeps his textures apart from hers.
    ...(male && { male: resolveCosmetic({ ...item, ...male, id: `${item.id}-male` }) }),
  };
}

/** `bodySet` in the manifest picks the characters in use. The other set is switched off, not deleted. */
const bodies = manifest.bodySets[manifest.bodySet as keyof typeof manifest.bodySets];
if (!bodies) throw new Error(`Unknown bodySet in the manifest: ${manifest.bodySet}`);

export const bodyAssets: Record<Gender, { id: string; label: string; asset: string; url: string; layout: BodyLayout }> = {
  female: {
    ...bodies.female,
    url: resolveAsset(bodies.female.asset),
    layout: { ...bodies.female.layout, directions: bodies.female.layout.directions as Direction[] },
  },
  male: {
    ...bodies.male,
    url: resolveAsset(bodies.male.asset),
    layout: { ...bodies.male.layout, directions: bodies.male.layout.directions as Direction[] },
  },
};

export const cosmeticCatalog = Object.fromEntries(
  Object.entries(allManifestCosmetics).map(([category, items]) => [
    category,
    items.flatMap((item) => {
      if (item.bodySet && item.bodySet !== manifest.bodySet) return [];
      try {
        return [resolveCosmetic(item)];
      } catch {
        return [];
      }
    }),
  ]),
) as Record<CosmeticCategory, CosmeticAsset[]>;

/** Every item of a category, with the man's own versions as separate entries. */
export function allArtwork(category: CosmeticCategory): CosmeticAsset[] {
  return cosmeticCatalog[category].flatMap((item) => (item.male ? [item, item.male] : [item]));
}

/** The items of a category that this character can wear. */
export function cosmeticsFor(category: CosmeticCategory, gender: Gender): CosmeticAsset[] {
  return cosmeticCatalog[category].filter((item) => !item.gender || item.gender === gender);
}

/** The hairstyle a character wears: the given one if they have it, otherwise the first of their own. */
export function hairFor(gender: Gender, id?: string | null): string | null {
  const own = cosmeticsFor('hair', gender);
  return (own.find((item) => item.id === id) ?? own[0])?.id ?? null;
}

/** Pass a gender to get the artwork that character wears: nothing, if the item is made for the other one. */
export function getCosmetic(category: CosmeticCategory, id: string | null | undefined, gender?: Gender): CosmeticAsset | undefined {
  const item = cosmeticCatalog[category].find((candidate) => candidate.id === id);
  if (gender && item?.gender && item.gender !== gender) return undefined;
  return (gender === 'male' && item?.male) || item;
}

export function getCosmeticByLabel(category: CosmeticCategory, label: string | null | undefined): CosmeticAsset | undefined {
  if (!label) return undefined;
  return cosmeticCatalog[category].find((item) => item.label.toLowerCase() === label.toLowerCase());
}
