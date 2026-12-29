type Rgb = [number, number, number];

/** Tones of one hairstyle's artwork, so every style maps onto the chosen colour the same way. */
export interface HairTones {
  darkest: number;
  base: number;
  lightest: number;
  hue: number;
}

export function parseHex(hex: string): Rgb {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

/** Whole numbers, so tones measured from the histogram match the pixels exactly. */
function luminance(r: number, g: number, b: number): number {
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return [0, 1, 2].map((index) => from[index] + (to[index] - from[index]) * amount) as Rgb;
}

function hueOf(r: number, g: number, b: number): number {
  return Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
}

function chroma(r: number, g: number, b: number): number {
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/** Hair ties and similar details have a clearly different hue and keep their own colour. */
function isAccent(r: number, g: number, b: number, hue: number): boolean {
  if (chroma(r, g, b) < 30) return false;
  const difference = Math.abs(hueOf(r, g, b) - hue);
  return Math.min(difference, 2 * Math.PI - difference) > Math.PI / 4;
}

/** Copies the top left part of a picture onto a canvas of its own. */
export function readPixels(source: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas 2D is not available.');
  context.drawImage(source, 0, 0);
  return { canvas, context, image: context.getImageData(0, 0, width, height) };
}

export function measureHairTones(source: HTMLImageElement): HairTones {
  const { data } = readPixels(source, source.naturalWidth, source.naturalHeight).image;
  const histogram = new Uint32Array(256);
  let sin = 0;
  let cos = 0;
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] < 128) continue;
    const [r, g, b] = [data[index], data[index + 1], data[index + 2]];
    const weight = chroma(r, g, b);
    sin += Math.sin(hueOf(r, g, b)) * weight;
    cos += Math.cos(hueOf(r, g, b)) * weight;
  }
  const hue = Math.atan2(sin, cos);
  let total = 0;
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] < 128 || isAccent(data[index], data[index + 1], data[index + 2], hue)) continue;
    histogram[luminance(data[index], data[index + 1], data[index + 2])] += 1;
    total += 1;
  }
  const percentile = (share: number) => {
    let seen = 0;
    for (let value = 0; value < 256; value += 1) {
      seen += histogram[value];
      if (seen >= total * share) return value;
    }
    return 255;
  };
  const darkest = percentile(0.02);
  const base = Math.max(darkest + 1, percentile(0.6));
  return { darkest, base, lightest: Math.max(base + 1, percentile(0.985)), hue };
}

/** Shadow halfway between outline and base. The curve deepens the colour, so light hair does not turn grey in the shade. */
function shadowOf(outline: Rgb, base: Rgb): Rgb {
  const deep = base.map((channel) => 255 * (channel / 255) ** 1.7) as Rgb;
  const target = (luminance(...outline) + luminance(...base)) / 2;
  const scale = target / Math.max(1, luminance(...deep));
  return deep.map((channel) => Math.min(255, channel * scale)) as Rgb;
}

/** Repaints hair artwork, keeping its shading, outline and transparency. scalp: the colour of the skin between braids, and its new colour. */
export function tintHair(source: HTMLImageElement, tones: HairTones, color: string | null, highlight: string | null, scalp?: [from: string, to: string]): HTMLCanvasElement {
  const { canvas, context, image } = readPixels(source, source.naturalWidth, source.naturalHeight);
  const { data } = image;
  const [skin, newSkin] = scalp?.map(parseHex) ?? [];
  const base = color ? parseHex(color) : null;
  const outline = base && mix(mix(base, [0, 0, 0], 0.76), [40, 18, 24], 0.25);
  const shadow = base && outline && shadowOf(outline, base);
  const shine = highlight ? parseHex(highlight) : base && mix(base, [255, 244, 226], 0.42);

  const paint = (pixel: Rgb): Rgb => {
    if (skin?.every((channel, offset) => channel === pixel[offset])) return newSkin;
    if (isAccent(...pixel, tones.hue)) return pixel;
    const value = luminance(...pixel);
    let result = pixel;
    if (value <= tones.base) {
      if (base && outline && shadow) {
        const amount = Math.max(0, (value - tones.darkest) / (tones.base - tones.darkest));
        result = amount < 0.5 ? mix(outline, shadow, amount * 2) : mix(shadow, base, amount * 2 - 1);
      }
    } else if (shine) {
      const amount = Math.min(1, (value - tones.base) / (tones.lightest - tones.base));
      result = mix(base ?? pixel, shine, amount);
    }
    return result.map(Math.round) as Rgb;
  };
  // Artwork has thousands of pixels but only a few colours.
  const painted = new Map<number, Rgb>();
  for (let index = 0; index < data.length; index += 4) {
    if (data[index + 3] === 0) continue;
    const color = (data[index] << 16) | (data[index + 1] << 8) | data[index + 2];
    let result = painted.get(color);
    if (!result) {
      result = paint([data[index], data[index + 1], data[index + 2]]);
      painted.set(color, result);
    }
    [data[index], data[index + 1], data[index + 2]] = result;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
