/** Paints the inside of the player's house: the floor, the walls with their windows, and the rugs. */
import { Sprite, noise, ramps, random, tone } from './kit.mjs';
import { board, clamp, lyingLog, window } from './wood.mjs';

export const DARK = '#1b1310';
/** Pixels: the floor from left to right and from the wall to the front, the top of the wall, and the doorway. */
export const FLOOR = { left: 48, right: 672, top: 196, bottom: 528, wall: 44, door: [312, 408] };

function rug(sprite, left, top, width, height, [edge, main, mark], seed) {
  const weave = noise(seed);
  sprite.rect(left, top, width, height, (x, y) => {
    const near = Math.min(x - left, y - top, left + width - 1 - x, top + height - 1 - y);
    const own = (ramp, light) => tone(ramp, light + (weave(x / 3, y / 3) - 0.5) * 0.22);
    if (near < 4) return own(edge, 0.5);
    if (near < 8) return own(mark, 0.76);
    if (near < 14) return own(edge, 0.62);
    const [across, down] = [Math.abs(((x - left - width / 2 + 400) % 40) - 20), Math.abs(((y - top - height / 2 + 400) % 40) - 20)];
    return across + down < 7 ? own(mark, 0.8) : across + down < 11 ? own(edge, 0.56) : own(main, 0.6);
  });
  for (let y = top; y < top + height; y += 4) for (const x of [left - 4, left + width]) sprite.rect(x, y, 4, 2, ramps.cream[3]);
}

export function paintRoom(width, height) {
  const sprite = new Sprite(width, height);
  const { left, right, top, bottom, wall, door } = FLOOR;
  sprite.rect(0, 0, width, height, DARK);

  // Boards from left to right, with joints at different places.
  const [next, grain, blotch] = [random(8), noise(9), noise(10)];
  for (let y = top, row = 0; y < bottom; y += 21, row += 1) {
    const joints = [left + 60 + next() * 150, left + 270 + next() * 150, left + 470 + next() * 120].map(Math.round);
    const shades = joints.concat(0).map(() => (next() - 0.5) * 0.13);
    sprite.rect(left, y, right - left, Math.min(21, bottom - y), (x, py) => {
      const part = joints.filter((joint) => x > joint).length;
      if (py === y || joints.includes(x)) return ramps.beam[1];
      const shadow = (py < top + 16 ? 0.2 : py < top + 24 ? 0.1 : 0) + (x < left + 8 ? 0.12 : 0);
      return tone(ramps.beam, clamp(0.6 + shades[part] + (py === y + 1 ? 0.1 : 0) - shadow + (grain(x / 24, py / 2.2) - 0.5) * 0.24 + (blotch(x / 90, py / 60) - 0.5) * 0.1, 0.17));
    });
  }

  // The wall at the back: logs, with a beam above and a board below.
  for (let row = 0; row < 4; row += 1) sprite.rect(left, wall + row * 38, right - left, 38, lyingLog(wall + row * 38, 38, { seed: 300 + row * 3, ramp: ramps.log, shade: (x, y) => clamp(0.24 - (y - wall) * 0.012) }));
  board(sprite, [left - 18, wall - 4], [right + 18, wall - 4], 18, { seed: 320, base: 0.58 });
  board(sprite, [left, top - 5], [right, top - 5], 12, { seed: 321, base: 0.5 });

  // Windows with curtains, and the light that falls on the floor.
  for (const x of [226, 632]) {
    if (x > 600) continue;
    window(sprite, x, 74, 62, 72);
    sprite.rect(x - 14, 64, 90, 5, ramps.metal[1]);
    for (const side of [0, 1]) {
      sprite.rect(side ? x + 50 : x - 10, 67, 22, 82, (px, y, u) => {
        const drawn = (y - 67) / 82;
        if ((side ? u < drawn * 0.36 : u > 1 - drawn * 0.36)) return null;
        return tone(ramps.red, 0.6 - (Math.floor(u * 5) % 2 ? 0.2 : 0) + (y > 143 ? 0.2 : 0));
      });
    }
    sprite.recolor((color, px, y) => {
      const slant = (y - 236) * 0.42;
      const step = ramps.beam.indexOf(color);
      if (step < 0 || y < 236 || y > 318 || px < x - 6 - slant || px > x + 60 - slant || Math.abs(px - x - 27 + slant) < 3) return color;
      return ramps.beam[Math.min(5, step + 1)];
    });
  }
  // A picture of the sea, and a fish on a plate above the rods.
  sprite.rect(114, 68, 74, 50, ramps.beam[0]);
  sprite.rect(115, 69, 72, 48, (x, y, u, v) => tone(ramps.beam, 0.86 - u * 0.2 - v * 0.2));
  sprite.rect(121, 75, 60, 36, (x, y, u, v) => (v < 0.5 ? tone(ramps.blue, 0.9 - v * 0.3) : tone(ramps.water, 0.7 - v * 0.4 + (grain(x / 5, y) > 0.64 ? 0.2 : 0))));
  sprite.ellipse(166, 84, 5, 5, ramps.yellow[4]);
  sprite.polygon([[140, 80], [140, 96], [152, 96]], ramps.cream[5]);
  sprite.rect(134, 97, 22, 4, ramps.log[2]);

  // The walls at the sides and in front are seen from above.
  const above = (x, y, wide, tall, seed) => {
    const line = noise(seed);
    const long = wide > tall;
    sprite.rect(x, y, wide, tall, (px, py, u, v) => {
      const across = long ? v : u;
      if (across < 0.06 || across > 0.94) return ramps.log[0];
      return tone(ramps.log, 0.74 - across * 0.34 + (line(long ? px / 22 : px / 2.4, long ? py / 2.4 : py / 22) - 0.5) * 0.24);
    });
  };
  above(left - 18, wall - 12, 18, bottom - wall + 30, 330);
  above(right, wall - 12, 18, bottom - wall + 30, 331);
  above(left - 18, bottom, door[0] - left + 18, 18, 332);
  above(door[1], bottom, right + 18 - door[1], 18, 333);
  // Daylight on the sill of the open door.
  sprite.rect(door[0], bottom, door[1] - door[0], 18, (x, y, u, v) => (Math.min(u, 1 - u) < 0.05 ? ramps.beam[1] : tone(ramps.cream, 0.94 - v * 0.62)));
  sprite.rect(door[0], bottom + 18, door[1] - door[0], 12, (x, y, u, v) => (Math.abs(u - 0.5) < 0.46 - v * 0.2 ? '#33251a' : null));

  rug(sprite, 318, 480, 84, 38, [ramps.leaf, ramps.leafWillow, ramps.cream], 340);
  rug(sprite, 446, 330, 196, 128, [ramps.red, ramps.barnRed, ramps.yellow], 341);

  const palette = [];
  const places = new Map();
  const pixels = new Uint8Array(width * height);
  sprite.pixels.forEach((value, pixel) => {
    if (!places.has(value)) {
      places.set(value, palette.length);
      palette.push(`#${value.toString(16).padStart(6, '0')}`);
    }
    pixels[pixel] = places.get(value);
  });
  if (palette.length > 256) throw new Error(`The room has ${palette.length} colours, more than 256.`);
  return { width, height, pixels, palette, water: new Float32Array(width * height).fill(-40), surface: new Uint8Array(width * height) };
}
