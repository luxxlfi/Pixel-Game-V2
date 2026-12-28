// The pictures of plants, produce, ground and the seller that the owner of the game supplied, one pixel for each painted pixel.
import fs from 'node:fs';
import { loadPng } from '../png.mjs';
import { Sprite } from './kit.mjs';

const FOLDER = 'scripts/world/art';
const places = JSON.parse(fs.readFileSync(`${FOLDER}/farm.json`, 'utf8'));
const sheet = loadPng(`${FOLDER}/farm.png`);

/** One piece of the sheet as a sprite. scale: how many pixels in the world one painted pixel is wide and high. */
export function piece(name, scale = 1) {
  if (!places[name]) throw new Error(`There is no piece called ${name}.`);
  const [left, top, width, height] = places[name];
  const sprite = new Sprite(width * scale, height * scale);
  for (let y = 0; y < sprite.height; y += 1) {
    for (let x = 0; x < sprite.width; x += 1) {
      const at = ((top + Math.floor(y / scale)) * sheet.width + left + Math.floor(x / scale)) * 4;
      if (sheet.data[at + 3]) sprite.pixels[y * sprite.width + x] = sheet.data.readUInt32BE(at) >>> 8;
    }
  }
  return sprite;
}
