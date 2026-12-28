import Phaser from 'phaser';

/** World pixels for one pixel of the small picture. */
const STEP = 8;

type Picture = Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;

function makeCanvas(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Could not draw the small map.');
  context.imageSmoothingQuality = 'high';
  return context;
}

/** Draws everything that stands on the map right now in a small picture, and returns its address. */
export function drawMiniature(objects: Phaser.GameObjects.GameObject[], width: number, height: number): string {
  // First at a quarter of the size, then smaller, so that nothing gets lost on the way.
  const picture = makeCanvas(width / 4, height / 4);
  picture.scale(1 / 4, 1 / 4);
  const images = objects.filter((object): object is Picture => (object instanceof Phaser.GameObjects.Image || object instanceof Phaser.GameObjects.Sprite) && object.visible);
  // Smoke waits in the corner of the map until it rises.
  for (const { frame, x, y, displayOriginX, displayOriginY, alpha } of images.filter((image) => image.depth < 0 || image.x > 0).sort((a, b) => a.depth - b.depth)) {
    // The roof is see-through while the player is at home, but belongs on the map.
    picture.globalAlpha = alpha || 1;
    picture.drawImage(frame.source.image as CanvasImageSource, frame.cutX, frame.cutY, frame.cutWidth, frame.cutHeight, x - displayOriginX, y - displayOriginY, frame.cutWidth, frame.cutHeight);
  }
  const smaller = makeCanvas(width / STEP, height / STEP);
  smaller.drawImage(picture.canvas, 0, 0, smaller.canvas.width, smaller.canvas.height);
  return smaller.canvas.toDataURL();
}
