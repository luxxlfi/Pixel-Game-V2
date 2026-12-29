// What the houses have in common that the game can open. Their pictures show them from outside and from inside, both with the same upper left corner.
import { Sprite, ramps } from './kit.mjs';
import { clamp } from './wood.mjs';

export const channels = (color) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));

/** Darker and lighter colours out of what these pictures already have, so that the file stays small: shade(color, light). */
export function shadesOf(...pictures) {
  const palette = [...new Set(pictures.flatMap(({ pixels }) => [...pixels]))].filter((value) => value >= 0).map((value) => [value >> 16, (value >> 8) & 255, value & 255]);
  const found = new Map();
  return (color, light) => {
    const key = `${color} ${light.toFixed(2)}`;
    if (!found.has(key)) {
      const wanted = channels(color).map((value) => value * light);
      const far = (one) => one.reduce((sum, value, index) => sum + (value - wanted[index]) ** 2, 0);
      const best = palette.reduce((least, one) => (far(one) < far(least) ? one : least));
      found.set(key, `#${best.map((value) => value.toString(16).padStart(2, '0')).join('')}`);
    }
    return found.get(key);
  };
}

/** Copies a part of a picture: into a sprite of the same size, to the same place. */
export function copy(from, to, [left, top, wide, high]) {
  to.rect(left, top, wide, high, (x, y) => from.get(x, y));
}

/** Takes away loose spots that were left over when the house was cut out. */
export function tidy(sprite) {
  const { width, height } = sprite;
  const seen = new Uint8Array(width * height);
  for (let start = 0; start < seen.length; start += 1) {
    if (seen[start] || sprite.pixels[start] < 0) continue;
    const spots = [start];
    seen[start] = 1;
    for (let next = 0; next < spots.length; next += 1) {
      const [x, y] = [spots[next] % width, Math.floor(spots[next] / width)];
      for (const [u, v] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) {
        const at = v * width + u;
        if (u < 0 || v < 0 || u >= width || v >= height || seen[at] || sprite.pixels[at] < 0) continue;
        seen[at] = 1;
        spots.push(at);
      }
    }
    if (spots.length < 30) for (const at of spots) sprite.set(at % width, Math.floor(at / width), null);
  }
  return sprite;
}

/** Behind the open door, the dark room shows. */
export function darkDoorway(sprite, indoors, [left, top, wide, high], shade) {
  sprite.rect(left, top, wide, high, (x, y, u, v) => shade(indoors.get(x, y) ?? ramps.beam[1], clamp(0.3 + v * 0.45 - (u < 0.05 ? 0.15 : 0))));
}

/** The leaf turns into the house, on the hinges at its right: it gets narrower, and its free edge further away and so smaller. */
export function turningDoor(outside, [left, top, wide, high], shade) {
  return [0, 0.3, 0.62, 0.86, 1].map((turned) => {
    const sprite = new Sprite(wide, high);
    const [reach, away] = [Math.max(9, wide * Math.cos(turned * 1.5)), 17 * Math.sin(turned * 1.5)];
    for (let step = 0; step < reach; step += 1) {
      const along = (step + 0.5) / reach;
      const [from, to] = [away * along * 0.6, high - away * along];
      sprite.rect(wide - 1 - step, from, 1, to - from, (x, y, u, v) => {
        const color = outside.get(Math.floor(left + (1 - along) * wide), Math.floor(top + v * high));
        return !color || turned === 0 ? color : step > reach - 2 || v < 0.012 ? shade(color, 0.35) : shade(color, 1 - turned * 0.32);
      });
    }
    return sprite;
  });
}
