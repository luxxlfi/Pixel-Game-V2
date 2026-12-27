import { useEffect, useRef } from 'react';
import { bodyAssets, getCosmetic, type CosmeticAsset } from '../data/assetCatalog';
import { measureHairTones, tintHair, type HairTones } from '../game/hairTint';
import type { CharacterAppearance } from '../types/character';

/** Part of the portrait to show, in the same units as the cosmetic anchors (head centre, head top). */
const CROPS = {
  hair: { x: -84, y: -36, width: 168, height: 168, scale: 1 },
  eyes: { x: -54, y: 54, width: 108, height: 54, scale: 2 },
  mouth: { x: -30, y: 97, width: 60, height: 30, scale: 4 },
};

const images = new Map<string, Promise<HTMLImageElement>>();
const tones = new Map<string, HairTones>();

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

async function hairImage(hair: CosmeticAsset, url: string, color: string | null, highlight: string | null): Promise<CanvasImageSource> {
  const image = await loadImage(url);
  if (!color && !highlight) return image;
  let measured = tones.get(hair.id);
  if (!measured) {
    measured = measureHairTones(await loadImage(hair.url));
    tones.set(hair.id, measured);
  }
  return tintHair(image, measured, color, highlight);
}

type Portrait = Pick<CharacterAppearance, 'gender' | 'hairColor' | 'hairHighlight'> & {
  hair: string | null;
  eyes: string | null;
  mouth: string | null;
  focus: keyof typeof CROPS;
};

/** Small portrait of the character wearing one option, seen from the front. */
export function PortraitThumb({ gender, hair, eyes, mouth, hairColor, hairHighlight, focus }: Portrait) {
  const crop = CROPS[focus];
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const hairItem = getCosmetic('hair', hair, gender);
      const face = [getCosmetic('eyes', eyes, gender), getCosmetic('mouth', mouth, gender)].filter((item) => item !== undefined);
      const [body, front, behind, ...faceImages] = await Promise.all([
        loadImage(bodyAssets[gender].url),
        hairItem && hairImage(hairItem, hairItem.url, hairColor, hairHighlight),
        hairItem?.behindUrls.front ? hairImage(hairItem, hairItem.behindUrls.front, hairColor, hairHighlight) : undefined,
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
      const { layout } = bodyAssets[gender];
      const { scale, bounds: { front: bounds } } = layout;
      const width = Math.floor(body.naturalWidth / layout.columns);
      const height = Math.floor(body.naturalHeight / layout.rows);
      context.drawImage(body, 0, 0, width, height, -((bounds.left + bounds.right) / 2) * scale, -bounds.top * scale, width * scale, height * scale);
      face.forEach((item, index) => place(faceImages[index], item));
      if (hairItem && front) place(front, hairItem);
    };
    draw().catch(() => undefined);
    return () => { cancelled = true; };
  }, [gender, hair, eyes, mouth, hairColor, hairHighlight, crop]);

  return <canvas ref={canvasRef} width={crop.width * crop.scale} height={crop.height * crop.scale} aria-hidden="true" />;
}
