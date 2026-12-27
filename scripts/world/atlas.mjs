import fs from 'node:fs';
import { savePng } from '../png.mjs';

const FOLDER = 'assets/world';
const WIDTH = 2048;

/** The box around everything that is drawn in any of the sprites: [left, top, right, bottom]. */
function drawnBox(sprites) {
  const box = [Infinity, Infinity, -1, -1];
  for (const sprite of sprites) {
    sprite.pixels.forEach((value, pixel) => {
      if (value < 0) return;
      const [x, y] = [pixel % sprite.width, Math.floor(pixel / sprite.width)];
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x + 1);
      box[3] = Math.max(box[3], y + 1);
    });
  }
  if (box[2] < 0) throw new Error('A sprite is empty.');
  return box;
}

/**
 * Packs the sprites of a group into assets/world/<group>.png and lists them in assets/world/<group>.json. Every item has:
 * - name, and sprite, or frames: a list of sprites of the same size for an animation
 * - foot: [x, y] in the sprite, the spot that stands on the map
 * - solid: [[x, y, width, height], ...] relative to the foot, the parts of the ground nobody can walk through
 * - shadow: [[x, y, radius x, radius y], ...] relative to the foot, ellipses on the ground
 * Other values, such as rate (frames per second), are copied to the list.
 */
export function saveGroup(group, items) {
  const parts = items.flatMap(({ name, sprite, frames = [sprite] }) => {
    const [left, top, right, bottom] = drawnBox(frames);
    return frames.map((frame) => ({ name, frame, left, top, width: right - left, height: bottom - top }));
  });
  // Rows of sprites, the tallest first, with a free pixel around each.
  let [x, y, rowHeight, usedWidth] = [1, 1, 0, 0];
  for (const part of [...parts].sort((a, b) => b.height - a.height)) {
    if (x + part.width + 1 > WIDTH) [x, y, rowHeight] = [1, y + rowHeight + 1, 0];
    Object.assign(part, { x, y });
    x += part.width + 1;
    rowHeight = Math.max(rowHeight, part.height);
    usedWidth = Math.max(usedWidth, x);
  }
  const [width, height] = [usedWidth, y + rowHeight + 1];
  const data = Buffer.alloc(width * height * 4);
  for (const part of parts) {
    for (let v = 0; v < part.height; v += 1) {
      for (let u = 0; u < part.width; u += 1) {
        const value = part.frame.pixels[(part.top + v) * part.frame.width + part.left + u];
        if (value >= 0) data.writeUInt32BE(((value << 8) | 255) >>> 0, ((part.y + v) * width + part.x + u) * 4);
      }
    }
  }
  savePng(`${FOLDER}/${group}.png`, { width, height, data }, { small: true });
  const list = items.map(({ name, sprite, frames, foot, solid = [], shadow = [], ...rest }) => {
    const own = parts.filter((part) => part.name === name);
    return [name, { frames: own.map((part) => [part.x, part.y, part.width, part.height]), foot: [foot[0] - own[0].left, foot[1] - own[0].top], solid, shadow, ...rest }];
  });
  if (new Set(list.map(([name]) => name)).size !== list.length) throw new Error(`Two sprites in ${group} have the same name.`);
  fs.writeFileSync(`${FOLDER}/${group}.json`, `{\n${list.map(([name, item]) => `  ${JSON.stringify(name)}: ${JSON.stringify(item)}`).join(',\n')}\n}\n`);
  return { width, height, count: items.length };
}
