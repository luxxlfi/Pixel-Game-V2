/** The axe in the player's hand, and the wood of felled trees. Also draws the pictures of both in the bag. Run: node scripts/world/chopping.mjs */
import { savePng } from '../png.mjs';
import { Sprite, THING_LINE, noise, ramps, tone } from './kit.mjs';
import { saveGroup } from './atlas.mjs';

const ICONS = 'assets/items';
const SPLIT = ['#4a3324', '#7a5f3c', '#a08552', '#c0a566', '#d9c27e', '#ecdba0'];

/** Draws an axe. grip: where the hand is, angle: where the handle points (0 is right, 90 is up), blade: 1 when it is on the right of the handle that points up, -1 on the left. */
function drawAxe(sprite, [gripX, gripY], angle, { blade = 1, length = 44, size = 1, below = 12 } = {}) {
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), -Math.sin((angle * Math.PI) / 180)];
  /** A spot along the handle, and pixels to the side of the blade. */
  const at = (along, side = 0) => [gripX + cos * along - sin * side * blade, gripY + sin * along + cos * side * blade];
  sprite.stroke([at(-below), at(length * 0.5, -1.4 * size), at(length)], 5 * size, (x, y, along, across) => tone(ramps.beam, 0.66 - across * 0.3 + (along < 0.1 ? 0.12 : 0)));
  const head = length - 7 * size;
  const metal = [[head - 4.5 * size, -4 * size], [head + 5 * size, -4 * size], [head + 6 * size, 6 * size], [head + 11 * size, 16 * size], [head - 9 * size, 17 * size], [head - 5 * size, 6 * size]].map(([along, side]) => at(along, side));
  sprite.polygon(metal, (x, y) => {
    // How far this pixel lies towards the edge of the blade.
    const side = (-(x + 0.5 - gripX) * sin + (y + 0.5 - gripY) * cos) * blade / size;
    return side > 14.4 ? ramps.metal[5] : side > 11.6 ? ramps.metal[4] : tone(ramps.metal, 0.5 - side * 0.018 + (side < -1.5 ? 0.16 : 0));
  });
  sprite.outline(THING_LINE);
}

/** How the axe is held and swung, by the way the player looks: angle, length of the handle, and the side of the blade. */
const POSES = {
  right: { hold: [64, 40, 1], back: [128, 42, 1], swing: [48, 46, 1], hit: [6, 46, 1] },
  front: { hold: [116, 40, -1], back: [82, 34, -1], swing: [128, 36, -1], hit: [-104, 34, -1] },
  back: { hold: [64, 40, 1], back: [106, 36, 1], swing: [78, 30, 1], hit: [70, 24, 1] },
};
const SIDE = 144;
const axes = Object.entries(POSES).flatMap(([side, poses]) => Object.entries(poses).flatMap(([pose, [angle, length, blade]]) => [[side, angle, blade], ...(side === 'right' ? [['left', 180 - angle, -blade]] : [])].map(([to, turned, edge]) => {
  const sprite = new Sprite(SIDE, SIDE);
  drawAxe(sprite, [SIDE / 2, SIDE / 2], turned, { blade: edge, length });
  return { name: `axe-old-${to}-${pose}`, sprite, foot: [SIDE / 2, SIDE / 2] };
})));

/** A log that lies on the ground, with the sawn end at the front. */
function log(sprite, from, to, width, seed) {
  const grain = noise(seed);
  sprite.stroke([from, to], width, (x, y, along, across) => tone(ramps.bark, 0.62 - across * 0.3 - (grain(along * 9, across * 3 + 7) > 0.6 ? 0.18 : 0)));
  const radius = width / 2;
  sprite.ellipse(from[0], from[1], radius * 0.86, radius, ramps.bark[1]);
  sprite.ellipse(from[0], from[1], radius * 0.86 - 1.2, radius - 1.2, (x, y, u, v) => SPLIT[(Math.hypot(u, v) * 2.6 + 0.3) % 1 < 0.3 ? 2 : u + v < 0.2 ? 5 : 4]);
}
function pile(size) {
  const sprite = new Sprite(48 * size, 48 * size);
  const scaled = (points) => points.map((value) => value * size);
  for (const [from, to, seed] of [[[13, 35], [33, 27], 3], [[26, 40], [42, 33], 4], [[17, 20], [36, 12], 5]]) {
    log(sprite, scaled(from), scaled(to), 13 * size, seed);
    sprite.outline(THING_LINE);
  }
  return sprite;
}
function single() {
  const sprite = new Sprite(34, 28);
  log(sprite, [9, 18], [25, 11], 11, 8);
  sprite.outline(THING_LINE);
  return sprite;
}

const icon = new Sprite(48, 48);
drawAxe(icon, [15, 34], 52, { length: 32, size: 1.12, below: 11 });
for (const [name, sprite] of [['axe-old', icon], ['wood', pile(1)]]) {
  const data = Buffer.alloc(48 * 48 * 4);
  sprite.pixels.forEach((value, pixel) => { if (value >= 0) data.writeUInt32BE(((value << 8) | 255) >>> 0, pixel * 4); });
  savePng(`${ICONS}/${name}.png`, { width: 48, height: 48, data }, { small: true });
}

saveGroup('chopping', [
  ...axes,
  { name: 'held-wood', sprite: single(), foot: [17, 14] },
]);
