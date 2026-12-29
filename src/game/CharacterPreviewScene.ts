import Phaser from 'phaser';
import { allArtwork, bodyAssets, cosmeticCatalog, getCosmetic, type CosmeticAsset, type PreviewAnchor } from '../data/assetCatalog';
import { measureHairTones, tintHair, type HairTones } from './hairTint';
import { tuckHair } from './hairUnderHat';
import { shadeOfSkin, tintSkin } from './skinTint';
import type { BodyShape, CharacterLayers, Picture } from './walkFrames';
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

/** Key of the artwork that is shown in a direction. */
function viewImageKey(category: CosmeticCategory, item: CosmeticAsset, direction: Direction): string {
  return cosmeticImageKey(category, item, item.directionalUrls[direction] ? direction : undefined);
}

function viewAnchor(item: CosmeticAsset, direction: Direction): PreviewAnchor {
  return item.directionalAnchors?.[direction] ?? item.anchor;
}

export class CharacterPreviewScene extends Phaser.Scene {
  private appearance: CharacterAppearance | null = null;
  private body: Phaser.GameObjects.Image | null = null;
  private stageLayers: Phaser.GameObjects.Container | null = null;
  private readonly cosmeticLayers = new Map<CosmeticCategory, Phaser.GameObjects.Image>();
  private readonly behindLayers = new Map<CosmeticCategory, Phaser.GameObjects.Image>();
  private readonly hairTones = new Map<string, HairTones>();
  private paintedKeys = new Set<string>();
  private ready = false;

  /** onReady: called once, when the character can be drawn. */
  constructor(private readonly onReady?: () => void) {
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
    this.onReady?.();
  }

  setAppearance(appearance: CharacterAppearance): void {
    this.appearance = appearance;
    if (this.ready) this.applyAppearance(appearance);
  }

  /** The dressed character as it stands in one direction, as the pictures that a walk is made of. appearance: somebody else than the one on stage. */
  takeLayers(direction: Direction, appearance = this.appearance): CharacterLayers {
    if (!this.ready || !appearance || !this.body) throw new Error('The character is not on stage yet.');
    this.applyAppearance({ ...appearance, direction });
    const worn = (categories: CosmeticCategory[], layers: Map<CosmeticCategory, Phaser.GameObjects.Image>) => categories.flatMap((category) => layers.get(category) ?? []);
    return {
      behind: this.flatten(worn(PREVIEW_CATEGORIES, this.behindLayers)),
      body: this.flatten([this.body, ...worn(BODY_WEAR, this.cosmeticLayers)]),
      head: this.flatten(worn(PREVIEW_CATEGORIES.filter((category) => !BODY_WEAR.includes(category)), this.cosmeticLayers)),
    };
  }

  /** Where the feet are in the preview, and how much the body is stretched. */
  get bodyShape(): BodyShape {
    return this.shapeOf(this.appearance ?? { gender: 'female', height: 'medium' });
  }

  shapeOf({ gender, height }: Pick<CharacterAppearance, 'gender' | 'height'>): BodyShape {
    return { feetY: FEET_Y, stretch: 1 + BODY_GROWTH[height] / neckHeight(gender) };
  }

  /** Draws the visible layers on top of each other, like the preview shows them. */
  private flatten(layers: Phaser.GameObjects.Image[]): Picture {
    const canvas = document.createElement('canvas');
    canvas.width = PREVIEW_WIDTH;
    canvas.height = PREVIEW_HEIGHT;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Could not draw the character.');
    context.imageSmoothingEnabled = false;
    for (const layer of layers) {
      if (!layer.visible) continue;
      const left = CENTER_X + layer.x - layer.originX * layer.displayWidth;
      const top = FEET_Y + layer.y - layer.originY * layer.displayHeight;
      context.drawImage(layer.texture.getSourceImage() as HTMLImageElement, Math.round(left), Math.round(top), layer.displayWidth, layer.displayHeight);
    }
    return context.getImageData(0, 0, PREVIEW_WIDTH, PREVIEW_HEIGHT);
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
    const growth = BODY_GROWTH[appearance.height];
    const bodyStretch = 1 + growth / neckHeight(appearance.gender);
    const staleKeys = this.paintedKeys;
    this.paintedKeys = new Set();
    this.body.setTexture(this.paintedBodyKey(appearance));

    for (const category of PREVIEW_CATEGORIES) {
      const layer = this.cosmeticLayers.get(category);
      const item = getCosmetic(category, appearance.cosmetics[category], appearance.gender);
      const behind = this.behindLayers.get(category);
      behind?.setVisible(false);
      if (!layer || !item) {
        layer?.setVisible(false);
        continue;
      }
      const anchor = viewAnchor(item, appearance.direction);
      const picture = (key: string) => (category === 'hair' ? this.paintedHairKey(item, appearance, key) : key);
      layer.setTexture(picture(viewImageKey(category, item, appearance.direction)));
      const top = headTop(appearance.gender) + anchor.y;
      // Clothes and hats are placed by the corner: Phaser rounds positions, which moves artwork with an odd width off the body's pixels.
      if (BODY_WEAR.includes(category)) {
        layer.setOrigin(0).setPosition(anchor.x, Math.round(top * bodyStretch));
        layer.setDisplaySize(anchor.width, anchor.height * bodyStretch);
      } else if (category === 'hat') {
        layer.setOrigin(0).setPosition(anchor.x, top - growth);
        layer.setDisplaySize(anchor.width, anchor.height);
      } else {
        layer.setPosition(anchor.x + anchor.width / 2, top + anchor.height / 2 - growth);
        layer.setDisplaySize(anchor.width, anchor.height);
      }
      layer.setVisible(item.directions.includes(appearance.direction));
      if (behind && item.behindUrls[appearance.direction]) {
        behind.setTexture(picture(behindImageKey(category, item, appearance.direction)));
        behind.setOrigin(layer.originX, layer.originY).setPosition(layer.x, layer.y);
        behind.setDisplaySize(layer.displayWidth, layer.displayHeight);
        behind.setVisible(true);
      }
    }

    // Dragging the colour picker makes many textures, so drop the ones no longer shown.
    for (const key of staleKeys) {
      if (this.paintedKeys.has(key)) continue;
      for (const layer of [this.cosmeticLayers.get('hair'), this.behindLayers.get('hair')]) {
        if (layer?.texture.key === key) layer.setTexture(bodyImageKey(appearance.gender)).setVisible(false);
      }
      this.textures.remove(key);
    }
  }

  /** Texture key for the body in the chosen skin colour, painted on first use. */
  private paintedBodyKey({ gender, direction, height, skinColor }: CharacterAppearance): string {
    const key = this.bodyFrame(gender, direction, height);
    if (!skinColor) return key;
    const paintedKey = `${key}@${skinColor}`;
    this.paintedKeys.add(paintedKey);
    if (!this.textures.exists(paintedKey)) {
      const frame = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
      this.textures.addCanvas(paintedKey, tintSkin(frame, PREVIEW_WIDTH, PREVIEW_HEIGHT, skinColor));
    }
    return paintedKey;
  }

  /** Texture key for hair artwork in the chosen colour and tucked under the hat, painted on first use. */
  private paintedHairKey(hair: CosmeticAsset, appearance: CharacterAppearance, key: string): string {
    const { hairColor, hairHighlight, direction } = appearance;
    const skinColor = hair.scalp ? appearance.skinColor : null;
    const worn = getCosmetic('hat', appearance.cosmetics.hat, appearance.gender);
    const hat = worn?.coversHair && worn.directions.includes(direction) ? worn : null;
    if (!hairColor && !hairHighlight && !skinColor && !hat) return key;
    const paintedKey = `${key}@${hairColor ?? ''}/${hairHighlight ?? ''}/${skinColor ?? ''}/${hat ? `${hat.id}-${direction}` : ''}`;
    this.paintedKeys.add(paintedKey);
    if (this.textures.exists(paintedKey)) return paintedKey;
    const source = (textureKey: string) => this.textures.get(textureKey).getSourceImage() as HTMLImageElement;
    let picture: HTMLImageElement | HTMLCanvasElement = source(key);
    if (hairColor || hairHighlight || skinColor) {
      let tones = this.hairTones.get(hair.id);
      if (!tones) {
        tones = measureHairTones(source(cosmeticImageKey('hair', hair)));
        this.hairTones.set(hair.id, tones);
      }
      picture = tintHair(source(key), tones, hairColor, hairHighlight, hair.scalp ? [hair.scalp, shadeOfSkin(hair.scalp, skinColor)] : undefined);
    }
    if (hat) {
      picture = tuckHair(
        { picture, anchor: viewAnchor(hair, direction) },
        { picture: source(viewImageKey('hat', hat, direction)), anchor: viewAnchor(hat, direction) },
      );
    }
    this.textures.addCanvas(paintedKey, picture as HTMLCanvasElement);
    return paintedKey;
  }
}
