// The pictures that the owner of the game supplied. One pixel for each painted pixel: farm has the plants, produce, ground and people,
// blue the man who shows new players around, stone the stone house from outside and from inside, both with the same upper left corner. Already in the size of the world:
// trees, and nature with the bushes, rocks, dead wood and mushrooms.
import fs from 'node:fs';
import { loadPng } from '../png.mjs';
import { Sprite } from './kit.mjs';

const FOLDER = 'scripts/world/art';
const sheets = new Map();
function sheet(name) {
  if (!sheets.has(name)) sheets.set(name, { places: JSON.parse(fs.readFileSync(`${FOLDER}/${name}.json`, 'utf8')), ...loadPng(`${FOLDER}/${name}.png`) });
  return sheets.get(name);
}

/** One piece of a sheet as a sprite. scale: how many pixels in the world one painted pixel is wide and high. */
export function piece(name, scale = 1, from = 'farm') {
  const { places, width: across, data } = sheet(from);
  if (!places[name]) throw new Error(`There is no piece called ${name}.`);
  const [left, top, width, height] = places[name];
  const sprite = new Sprite(width * scale, height * scale);
  for (let y = 0; y < sprite.height; y += 1) {
    for (let x = 0; x < sprite.width; x += 1) {
      const at = ((top + Math.floor(y / scale)) * across + left + Math.floor(x / scale)) * 4;
      if (data[at + 3]) sprite.pixels[y * sprite.width + x] = data.readUInt32BE(at) >>> 8;
    }
  }
  return sprite;
}
