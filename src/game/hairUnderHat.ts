import type { PreviewAnchor } from '../data/assetCatalog';

export interface PlacedArtwork {
  picture: HTMLImageElement | HTMLCanvasElement;
  anchor: PreviewAnchor;
}

/** Rows of hair that stay under the lower edge of the hat, so that no gap opens between them. */
const OVERLAP = 5;
/** Thickness of the outline in the hair artwork. */
const OUTLINE = 3;

/** The artwork at its size in the preview. */
function readPixels({ picture, anchor }: PlacedArtwork) {
  const canvas = document.createElement('canvas');
  canvas.width = anchor.width;
  canvas.height = anchor.height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas 2D is not available.');
  context.imageSmoothingEnabled = false;
  context.drawImage(picture, 0, 0, anchor.width, anchor.height);
  return { canvas, context, image: context.getImageData(0, 0, anchor.width, anchor.height) };
}

/** Row of the lowest pixel in every column, or -1 where the column is empty. */
function lowerEdge({ width, height, data }: ImageData): number[] {
  return Array.from({ length: width }, (_, x) => {
    let y = height - 1;
    while (y >= 0 && data[(y * width + x) * 4 + 3] < 128) y -= 1;
    return y;
  });
}

/** The column where the side of a hat turns into its lower edge, looking inwards from its last column on one side. */
function cornerOf(edge: number[], end: number, inwards: 1 | -1): number {
  let x = end;
  while (edge[x + 4 * inwards] - edge[x] >= 4) x += inwards;
  return x;
}

/**
 * Hides the hair that would show above or beside a hat, which is everything above the hat's lower edge.
 * Hair that is wider than the hat falls out from under its corners in a curve.
 */
export function tuckHair(hair: PlacedArtwork, hat: PlacedArtwork): HTMLCanvasElement {
  const { canvas, context, image } = readPixels(hair);
  const edge = lowerEdge(readPixels(hat).image);
  const columns = edge.flatMap((y, x) => (y < 0 ? [] : [x]));
  if (columns.length === 0) return canvas;
  const left = cornerOf(edge, columns[0], 1);
  const right = cornerOf(edge, columns[columns.length - 1], -1);

  const { width, height, data } = image;
  const offsetX = Math.round(hair.anchor.x - hat.anchor.x);
  const offsetY = Math.round(hat.anchor.y - hair.anchor.y);
  /** First row of hair that stays, in every column of the hair picture. */
  const starts = Array.from({ length: width }, (_, x) => {
    const column = x + offsetX;
    const nearest = Math.min(Math.max(column, left), right);
    const beyond = Math.abs(column - nearest);
    return edge[nearest] + offsetY - OVERLAP + Math.round(0.35 * beyond + 0.02 * beyond ** 2);
  });

  for (let x = 0; x < width; x += 1) {
    const at = (y: number) => (y * width + x) * 4;
    let top = 0;
    while (top < height && data[at(top) + 3] < 128) top += 1;
    if (top >= starts[x]) continue;
    // The hair is outlined, so its topmost pixel has the colour for the outline along the cut.
    const outline = data.slice(at(top), at(top) + 4);
    const besideCut = (y: number) => {
      for (let u = -OUTLINE; u <= OUTLINE; u += 1) {
        const reach = Math.floor(Math.sqrt(OUTLINE ** 2 - u ** 2));
        if (y - reach < (starts[x + u] ?? 0)) return true;
      }
      return false;
    };
    for (let y = top; y < height && (y < starts[x] || besideCut(y)); y += 1) {
      if (y < starts[x]) data[at(y) + 3] = 0;
      else if (data[at(y) + 3] >= 128) data.set(outline, at(y));
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
