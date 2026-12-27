import Phaser from 'phaser';
import { allArtwork, bodyAssets, cosmeticCatalog, getCosmetic, type CosmeticAsset } from '../data/assetCatalog';
import { measureHairTones, tintHair, type HairTones } from './hairTint';
import type { CharacterAppearance, CosmeticCategory, Direction, Gender, Height } from '../types/character';

export const PREVIEW_WIDTH = 375;
/** Leaves headroom above the body for tall characters and high hairstyles. */
export const PREVIEW_HEIGHT = 440;
const CENTER_X = PREVIEW_WIDTH / 2;
const FEET_Y = 430;
/** Preview pixels added between neck and feet. The head keeps its size and only moves up or down. */
const BODY_GROWTH: Record<Height, number> = { short: -41, medium: 0, tall: 27 };
/** Worn below the neck, so these stretch with the body. Everything else is worn on the head. */
const BODY_WEAR: CosmeticCategory[] = ['shoes', 'pants', 'shirt', 'accessory'];
/** Bottom to top. The face stays below the hair, so fringes fall in front of the eyes. */
const PREVIEW_CATEGORIES: CosmeticCategory[] = [
  'shoes', 'pants', 'shirt', 'accessory', 'face', 'eyes', 'mouth', 'hair', 'hat', 'glasses',
];

function bodyImageKey(gender: Gender): string {
  return `pixel-body-${gender}`;
}

/** Head top relative to the feet; differs per body sheet. */
function headTop(gender: Gender): number {
  const { scale, bounds } = bodyAssets[gender].layout;
  return -(bounds.front.bottom - bounds.front.top) * scale;
}

/** Preview pixels between the feet and the neck at medium height. */
function neckHeight(gender: Gender): number {
  const { scale, neck } = bodyAssets[gender].layout;
  return Math.round(neck * scale);
}

function cosmeticImageKey(category: CosmeticCategory, item: CosmeticAsset, direction?: Direction): string {
  return `pixel-cosmetic-${category}-${item.id}${direction ? `-${direction}` : ''}`;
}

function behindImageKey(category: CosmeticCategory, item: CosmeticAsset, direction: Direction): string {
  return `${cosmeticImageKey(category, item, direction)}-behind`;
}

export class CharacterPreviewScene extends Phaser.Scene {
  private appearance: CharacterAppearance | null = null;
  private body: Phaser.GameObjects.Image | null = null;
  private stageLayers: Phaser.GameObjects.Container | null = null;
  private readonly cosmeticLayers = new Map<CosmeticCategory, Phaser.GameObjects.Image>();
  private readonly behindLayers = new Map<CosmeticCategory, Phaser.GameObjects.Image>();
  private readonly hairTones = new Map<string, HairTones>();
  private tintedKeys = new Set<string>();
  private ready = false;

  constructor() {
    super({ key: 'CharacterPreviewScene' });
  }

  preload(): void {
    for (const gender of ['female', 'male'] as const) {
      this.load.image(bodyImageKey(gender), bodyAssets[gender].url);
    }
    for (const category of PREVIEW_CATEGORIES) {
      for (const item of allArtwork(category)) {
        this.load.image(cosmeticImageKey(category, item), item.url);
        for (const [direction, url] of Object.entries(item.directionalUrls)) {
          this.load.image(cosmeticImageKey(category, item, direction as Direction), url);
        }
        for (const [direction, url] of Object.entries(item.behindUrls)) {
          this.load.image(behindImageKey(category, item, direction as Direction), url);
        }
      }
    }
  }

  create(): void {
    // Layers are placed relative to the point between the feet.
    this.stageLayers = this.add.container(CENTER_X, FEET_Y);
    this.body = this.add.image(-CENTER_X, -FEET_Y, this.bodyFrame('female', 'front', 'medium')).setOrigin(0);
    for (const category of PREVIEW_CATEGORIES) {
      if (!allArtwork(category).some((item) => Object.keys(item.behindUrls).length > 0)) continue;
      const layer = this.add.image(0, 0, this.body.texture.key).setVisible(false);
      this.stageLayers.add(layer);
      this.behindLayers.set(category, layer);
    }
    this.stageLayers.add(this.body);

    for (const category of PREVIEW_CATEGORIES) {
      const firstItem = cosmeticCatalog[category][0];
      if (!firstItem) continue;
      const layer = this.add.image(0, 0, cosmeticImageKey(category, firstItem)).setVisible(false);
      this.stageLayers.add(layer);
      this.cosmeticLayers.set(category, layer);
    }

    this.ready = true;
    if (this.appearance) this.applyAppearance(this.appearance);
  }

  setAppearance(appearance: CharacterAppearance): void {
    this.appearance = appearance;
    if (this.ready) this.applyAppearance(appearance);
  }

  /** Texture key for the body in one direction and height, painted on first use. */
  private bodyFrame(gender: Gender, direction: Direction, height: Height): string {
    const key = `pixel-frame-${gender}-${direction}-${height}`;
    if (this.textures.exists(key)) return key;
    const frameTexture = this.textures.createCanvas(key, PREVIEW_WIDTH, PREVIEW_HEIGHT);
    if (!frameTexture) throw new Error(`Could not create preview frame for ${gender}/${direction}/${height}.`);
    const { context } = frameTexture;
    context.imageSmoothingEnabled = false;

    if (height === 'medium') {
      const source = this.textures.get(bodyImageKey(gender)).getSourceImage() as HTMLImageElement;
      const { columns, rows, directions, scale, bounds: { [direction]: bounds } } = bodyAssets[gender].layout;
      const index = directions.indexOf(direction);
      const width = Math.floor(source.naturalWidth / columns);
      const heightInSheet = Math.floor(source.naturalHeight / rows);
      const column = index % columns;
      const row = Math.floor(index / columns);
      const sourceX = column === columns - 1 ? source.naturalWidth - width : column * width;
      const sourceY = row === rows - 1 ? source.naturalHeight - heightInSheet : row * heightInSheet;
      // Artwork sits at a different spot in every cell; align it so turning does not shift the character.
      const x = Math.round(CENTER_X - ((bounds.left + bounds.right) / 2) * scale);
      const y = Math.round(FEET_Y - bounds.bottom * scale);
      context.drawImage(source, sourceX, sourceY, width, heightInSheet, x, y, width * scale, heightInSheet * scale);
    } else {
      const medium = this.textures.get(this.bodyFrame(gender, direction, 'medium')).getSourceImage() as HTMLCanvasElement;
      const growth = BODY_GROWTH[height];
      const neck = neckHeight(gender);
      const neckY = FEET_Y - neck;
      const copyRows = (fromY: number, rows: number, toY: number, toRows = rows) => (
        context.drawImage(medium, 0, fromY, PREVIEW_WIDTH, rows, 0, toY, PREVIEW_WIDTH, toRows)
      );
      copyRows(0, neckY, -growth);
      copyRows(neckY, neck, neckY - growth, neck + growth);
      copyRows(FEET_Y, PREVIEW_HEIGHT - FEET_Y, FEET_Y);
    }
    frameTexture.refresh();
    return key;
  }

  private applyAppearance(appearance: CharacterAppearance): void {
    if (!this.body || !this.stageLayers) return;
    this.body.setTexture(this.bodyFrame(appearance.gender, appearance.direction, appearance.height));
    const growth = BODY_GROWTH[appearance.height];
    const bodyStretch = 1 + growth / neckHeight(appearance.gender);
    const staleKeys = this.tintedKeys;
    this.tintedKeys = new Set();

    for (const category of PREVIEW_CATEGORIES) {
      const layer = this.cosmeticLayers.get(category);
      const item = getCosmetic(category, appearance.cosmetics[category], appearance.gender);
      const behind = this.behindLayers.get(category);
      behind?.setVisible(false);
      if (!layer || !item) {
        layer?.setVisible(false);
        continue;
      }
      const anchor = item.directionalAnchors?.[appearance.direction] ?? item.anchor;
      const directionalAsset = item.directionalUrls[appearance.direction];
      layer.setTexture(this.coloredKey(category, item, appearance, directionalAsset
        ? cosmeticImageKey(category, item, appearance.direction)
        : cosmeticImageKey(category, item)));
      const middle = headTop(appearance.gender) + anchor.y + anchor.height / 2;
      const onBody = BODY_WEAR.includes(category);
      layer.setPosition(anchor.x + anchor.width / 2, onBody ? middle * bodyStretch : middle - growth);
      layer.setDisplaySize(anchor.width, onBody ? anchor.height * bodyStretch : anchor.height);
      layer.setVisible(item.directions.includes(appearance.direction));
      if (behind && item.behindUrls[appearance.direction]) {
        behind.setTexture(this.coloredKey(category, item, appearance, behindImageKey(category, item, appearance.direction)));
        behind.setPosition(layer.x, layer.y);
        behind.setDisplaySize(layer.displayWidth, layer.displayHeight);
        behind.setVisible(true);
      }
    }

    // Dragging the colour picker makes many textures, so drop the ones no longer shown.
    for (const key of staleKeys) {
      if (this.tintedKeys.has(key)) continue;
      for (const layer of [this.cosmeticLayers.get('hair'), this.behindLayers.get('hair')]) {
        if (layer?.texture.key === key) layer.setTexture(this.body.texture.key).setVisible(false);
      }
      this.textures.remove(key);
    }
  }

  /** Texture key for the artwork in the chosen hair colour, painted on first use. */
  private coloredKey(category: CosmeticCategory, item: CosmeticAsset, appearance: CharacterAppearance, key: string): string {
    const { hairColor, hairHighlight } = appearance;
    if (category !== 'hair' || (!hairColor && !hairHighlight)) return key;
    const tintedKey = `${key}@${hairColor ?? ''}${hairHighlight ?? ''}`;
    this.tintedKeys.add(tintedKey);
    if (this.textures.exists(tintedKey)) return tintedKey;
    const source = (textureKey: string) => this.textures.get(textureKey).getSourceImage() as HTMLImageElement;
    let tones = this.hairTones.get(item.id);
    if (!tones) {
      tones = measureHairTones(source(cosmeticImageKey(category, item)));
      this.hairTones.set(item.id, tones);
    }
    this.textures.addCanvas(tintedKey, tintHair(source(key), tones, hairColor, hairHighlight));
    return tintedKey;
  }
}
