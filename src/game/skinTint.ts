import { ORIGINAL_SKIN } from '../data/hairColors';
import { parseHex, readPixels } from './hairTint';

/** Preview pixels per pixel of the artwork, which is as wide as a hem or a fold. */
const ART_PIXEL = 3;

const LINE = 0;
const CLOTH = 1;
const SKIN = 2;
/** The folds of the grey clothes share their colours with the rim of the skin. */
const UNSURE = 3;

/** What the colour of a pixel of the undressed body tells about it. */
function kindOf(r: number, g: number, b: number): number {
  const light = Math.max(r, g, b);
  if (light <= 72) return LINE;
  const saturation = (light - Math.min(r, g, b)) / light;
  if (light >= 230 || (light >= 200 && saturation >= 0.2) || saturation >= 0.36) return SKIN;
  return saturation < 0.15 ? CLOTH : UNSURE;
}

/** Factors that turn the original skin into the given colour. */
function skinFactors(color: string): number[] {
  const original = parseHex(ORIGINAL_SKIN);
  return parseHex(color).map((channel, index) => channel / original[index]);
}

/** A shade of the original skin, "#rrggbb", as it looks in another skin colour. null is the original. */
export function shadeOfSkin(shade: string, color: string | null): string {
  if (!color) return shade;
  const factors = skinFactors(color);
  const channels = parseHex(shade).map((channel, index) => Math.min(255, Math.round(channel * factors[index])));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Recolours the skin in a picture of the undressed body. The colour takes the place of the original one, and lighter and darker skin
 * follows along. Outlines and the grey clothes stay. scale: preview pixels per picture pixel.
 */
export function paintSkin({ data, width, height }: Pick<ImageData, 'data' | 'width' | 'height'>, color: string, scale = 1): void {
  const factors = skinFactors(color);
  const kinds = new Uint8Array(width * height);
  for (let pixel = 0; pixel < kinds.length; pixel += 1) {
    const at = pixel * 4;
    if (data[at + 3] > 0) kinds[pixel] = kindOf(data[at], data[at + 1], data[at + 2]);
  }

  const reach = Math.round(ART_PIXEL / scale) + 1;
  const steps = [reach, -reach, reach * width, -reach * width];
  /** Clothes come in patches. A speck of their colour, like the one on an ear, is skin. */
  const isCloth = (pixel: number) => kinds[pixel] === CLOTH && steps.some((step) => kinds[pixel + step] === CLOTH);
  const nearCloth = (pixel: number) => {
    const x = pixel % width;
    const y = (pixel - x) / width;
    for (let v = Math.max(0, y - reach); v <= Math.min(height - 1, y + reach); v += 1) {
      for (let u = Math.max(0, x - reach); u <= Math.min(width - 1, x + reach); u += 1) if (isCloth(v * width + u)) return true;
    }
    return false;
  };

  for (let pixel = 0; pixel < kinds.length; pixel += 1) {
    if (kinds[pixel] === LINE || (kinds[pixel] !== SKIN && nearCloth(pixel))) continue;
    for (let at = pixel * 4, index = 0; index < 3; index += 1) data[at + index] = Math.min(255, Math.round(data[at + index] * factors[index]));
  }
}

/** Copies the top left part of a picture of the undressed body, with the skin in another colour. scale: preview pixels per picture pixel. */
export function tintSkin(source: CanvasImageSource, width: number, height: number, color: string, scale?: number): HTMLCanvasElement {
  const { canvas, context, image } = readPixels(source, width, height);
  paintSkin(image, color, scale);
  context.putImageData(image, 0, 0);
  return canvas;
}
