import { useEffect, useRef } from 'react';
import { bodyAssets, getCosmetic, type CosmeticAsset } from '../data/assetCatalog';
import { measureHairTones, tintHair, type HairTones } from '../game/hairTint';
import { shadeOfSkin, tintSkin } from '../game/skinTint';
import type { CharacterAppearance, Gender } from '../types/character';

/** Part of the portrait to show, in the same units as the cosmetic anchors (head centre, head top). */
const CROPS = {
  hair: { x: -84, y: -36, width: 168, height: 168, scale: 1 },
  eyes: { x: -54, y: 54, width: 108, height: 54, scale: 2 },
  mouth: { x: -30, y: 97, width: 60, height: 30, scale: 4 },
};

const images = new Map<string, Promise<HTMLImageElement>>();
const tones = new Map<string, HairTones>();
/** The latest skin colour of each character. All portraits on the page share it, and dragging the colour picker makes many. */
const tintedBodies = new Map<Gender, { color: string; picture: HTMLCanvasElement }>();

function loadImage(url: string): Promise<HTMLImageElement> {
  let pending = images.get(url);
  if (!pending) {
    const image = new Image();
    image.src = url;
    pending = image.decode().then(() => image);
    pending.catch(() => images.delete(url));
    images.set(url, pending);
  }
  return pending;
}

async function hairImage(hair: CosmeticAsset, url: string, color: string | null, highlight: string | null, skin: string | null): Promise<CanvasImageSource> {
  const image = await loadImage(url);
  if (!color && !highlight && !(hair.scalp && skin)) return image;
  let measured = tones.get(hair.id);
  if (!measured) {
    measured = measureHairTones(await loadImage(hair.url));
    tones.set(hair.id, measured);
  }
  return tintHair(image, measured, color, highlight, hair.scalp ? [hair.scalp, shadeOfSkin(hair.scalp, skin)] : undefined);
}

/** A picture with the front of the undressed body in its top left corner. */
async function bodyImage(gender: Gender, color: string | null): Promise<{ picture: CanvasImageSource; width: number; height: number }> {
  const { url, layout: { columns, rows, scale } } = bodyAssets[gender];
  const sheet = await loadImage(url);
  const width = Math.floor(sheet.naturalWidth / columns);
  const height = Math.floor(sheet.naturalHeight / rows);
  if (!color) return { picture: sheet, width, height };
  let tinted = tintedBodies.get(gender);
  if (tinted?.color !== color) {
    tinted = { color, picture: tintSkin(sheet, width, height, color, scale) };
    tintedBodies.set(gender, tinted);
  }
  return { picture: tinted.picture, width, height };
}

type Portrait = Pick<CharacterAppearance, 'gender' | 'hairColor' | 'hairHighlight' | 'skinColor'> & {
  hair: string | null;
  eyes: string | null;
  mouth: string | null;
  focus: keyof typeof CROPS;
};

/** Small portrait of the character wearing one option, seen from the front. */
export function PortraitThumb({ gender, hair, eyes, mouth, hairColor, hairHighlight, skinColor, focus }: Portrait) {
  const crop = CROPS[focus];
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const hairItem = getCosmetic('hair', hair, gender);
      const face = [getCosmetic('eyes', eyes, gender), getCosmetic('mouth', mouth, gender)].filter((item) => item !== undefined);
      const [body, front, behind, ...faceImages] = await Promise.all([
        bodyImage(gender, skinColor),
        hairItem && hairImage(hairItem, hairItem.url, hairColor, hairHighlight, skinColor),
        hairItem?.behindUrls.front ? hairImage(hairItem, hairItem.behindUrls.front, hairColor, hairHighlight, skinColor) : undefined,
        ...face.map((item) => loadImage(item.url)),
      ]);
      const context = canvasRef.current?.getContext('2d');
      if (cancelled || !context) return;
      // Draw in anchor coordinates.
      context.setTransform(crop.scale, 0, 0, crop.scale, -crop.x * crop.scale, -crop.y * crop.scale);
      context.imageSmoothingEnabled = false;
      context.clearRect(crop.x, crop.y, crop.width, crop.height);
      const place = (image: CanvasImageSource, { anchor }: CosmeticAsset) => context.drawImage(image, anchor.x, anchor.y, anchor.width, anchor.height);
      if (hairItem && behind) place(behind, hairItem);
      const { scale, bounds: { front: bounds } } = bodyAssets[gender].layout;
      const { picture, width, height } = body;
      context.drawImage(picture, 0, 0, width, height, -((bounds.left + bounds.right) / 2) * scale, -bounds.top * scale, width * scale, height * scale);
      face.forEach((item, index) => place(faceImages[index], item));
      if (hairItem && front) place(front, hairItem);
    };
    draw().catch(() => undefined);
    return () => { cancelled = true; };
  }, [gender, hair, eyes, mouth, hairColor, hairHighlight, skinColor, crop]);

  return <canvas ref={canvasRef} width={crop.width * crop.scale} height={crop.height * crop.scale} aria-hidden="true" />;
}
