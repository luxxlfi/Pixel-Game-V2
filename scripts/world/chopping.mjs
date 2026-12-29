/** The axes in the player's hand, the smith's rack with axes, and the wood of felled trees. Also draws the pictures of axes and wood in the bag. Run: node scripts/world/chopping.mjs */
import { savePng } from '../png.mjs';
import { Sprite, THING_LINE, noise, ramps, tone } from './kit.mjs';
import { saveGroup } from './atlas.mjs';
import { bladeOf, momentsOf, trails } from './swings.mjs';

const ICONS = 'assets/items';
const SPLIT = ['#4a3324', '#7a5f3c', '#a08552', '#c0a566', '#d9c27e', '#ecdba0'];

/** handle, metal: their colours. band: a ring below the head. grip: leather where the hand is. double: a blade on both sides. */
const LOOKS = {
  'axe-old': { handle: ramps.beam, metal: ramps.metal },
  'axe-iron': { handle: ramps.log, metal: ['#191c24', '#2c313c', '#434a57', '#646c7a', '#a9b3bd', '#eef3f3'], grip: ramps.red },
  'axe-steel': { handle: ramps.log, metal: ['#26344c', '#3c5272', '#5b7899', '#8ba7bf', '#c6d8e4', '#f6fcff'], grip: ramps.blue, band: ramps.yellow, double: true },
};

/** Draws an axe. look: one of LOOKS. grip: where the hand is, angle: where the handle points (0 is right, 90 is up), blade: 1 when it is on the right of the handle that points up, -1 on the left. */
function drawAxe(sprite, look, [gripX, gripY], angle, { blade = 1, length = 44, size = 1, below = 12 } = {}) {
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), -Math.sin((angle * Math.PI) / 180)];
  /** A spot along the handle, and pixels to the side of the blade. */
  const at = (along, side = 0) => [gripX + cos * along - sin * side * blade, gripY + sin * along + cos * side * blade];
  const { handle, metal, grip, band, double } = LOOKS[look];
  sprite.stroke([at(-below), at(length * 0.5, -1.4 * size), at(length)], 5 * size, (x, y, along, across) => tone(grip && along < 0.42 && along > 0.08 ? grip : handle, 0.66 - across * 0.3 + (along < 0.1 ? 0.12 : 0)));
  const head = length - 7 * size;
  for (const way of double ? [-1, 1] : [1]) {
    const outline = [[-4.5, -4], [5, -4], [6, 6], [11, 16], [-9, 17], [-5, 6]].map(([along, side]) => at(head + along * size, side * size * way));
    sprite.polygon(outline, (x, y) => {
      // How far this pixel lies towards the edge of the blade.
      const side = (-(x + 0.5 - gripX) * sin + (y + 0.5 - gripY) * cos) * blade * way / size;
      return side > 14.4 ? metal[5] : side > 11.6 ? metal[4] : tone(metal, 0.5 - side * 0.018 + (side < -1.5 ? 0.16 : 0));
    });
  }
  if (band) sprite.stroke([at(head - 8.5 * size), at(head - 6.5 * size)], 7 * size, (x, y, along, across) => tone(band, 0.7 - across * 0.3));
  sprite.outline(THING_LINE);
}

/** How the axe is carried, by the way the player looks: angle, length of the handle, and the side of the blade. */
const CARRIED = { right: [64, 40, 1], left: [116, 40, -1], front: [116, 40, -1], back: [64, 40, 1] };
const SIDE = 144;
const axes = Object.keys(LOOKS).flatMap((look) => [
  ...Object.entries(CARRIED).map(([side, held]) => [`${side}-hold`, ...held]),
  ...momentsOf('chop').map(([name, { angle, length }, side]) => [name, angle, length, bladeOf(side)]),
].map(([name, angle, length, blade]) => {
  const sprite = new Sprite(SIDE, SIDE);
  drawAxe(sprite, look, [SIDE / 2, SIDE / 2], angle, { blade, length });
  return { name: `${look}-${name}`, sprite, foot: [SIDE / 2, SIDE / 2] };
}));

/** The flash where the axe hits. */
function flash() {
  return [[4, 12], [6, 19], [2, 22]].map(([thick, long], picture) => {
    const sprite = new Sprite(56, 56);
    for (let ray = 0; ray < 8; ray += 1) {
      const [angle, reach] = [(ray / 8) * Math.PI * 2 + 0.3, long * (ray % 2 ? 0.62 : 1)];
      const at = (away) => [28 + Math.cos(angle) * away, 28 + Math.sin(angle) * away];
      sprite.stroke([at(picture === 2 ? long * 0.55 : 0), at(reach)], (along) => Math.max(1, thick * (1 - along)), picture === 0 ? '#ffffff' : ray % 2 ? '#ffd97a' : '#fff6d8');
    }
    if (picture < 2) sprite.ellipse(28, 28, 5 - picture * 2, 5 - picture * 2, '#ffffff');
    return sprite;
  });
}

/** Draws one part with its own outline, on top of what is there. */
function layer(sprite, draw) {
  const part = new Sprite(sprite.width, sprite.height);
  draw(part);
  part.outline(THING_LINE);
  sprite.draw(part, 0, 0);
}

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
  for (const [from, to, seed] of [[[16, 20], [34, 12], 5], [[11, 34], [30, 26], 3], [[23, 39], [38, 32], 4]]) layer(sprite, (part) => log(part, scaled(from), scaled(to), 13 * size, seed));
  return sprite;
}
function single() {
  const sprite = new Sprite(34, 28);
  log(sprite, [9, 18], [25, 11], 11, 8);
  sprite.outline(THING_LINE);
  return sprite;
}

/** Axes for sale: they lean on a rail between two posts. */
function rack() {
  const sprite = new Sprite(92, 76);
  const wood = noise(21);
  const post = (x) => layer(sprite, (part) => part.rect(x, 22, 8, 50, (px, py, u) => tone(ramps.bark, 0.72 - u * 0.4 - (wood(px / 2, py / 9) > 0.62 ? 0.14 : 0))));
  const rail = (y, high) => layer(sprite, (part) => part.rect(5, y, 82, high, (px, py, u, v) => tone(ramps.bark, 0.78 - v * 0.4 - (wood(px / 11, py / 2) > 0.62 ? 0.14 : 0))));
  rail(60, 7);
  ['axe-iron', 'axe-steel', 'axe-iron'].forEach((look, index) => layer(sprite, (part) => drawAxe(part, look, [21 + index * 25, 52], 92, { length: 40, size: 0.74, below: 12 })));
  rail(36, 6);
  post(4);
  post(80);
  return sprite;
}

const icons = Object.keys(LOOKS).map((look) => {
  const icon = new Sprite(48, 48);
  drawAxe(icon, look, LOOKS[look].double ? [16, 35] : [12, 35], 52, { length: LOOKS[look].double ? 27 : 32, size: LOOKS[look].double ? 0.94 : 1.08, below: LOOKS[look].double ? 11 : 10 });
  return [look, icon];
});
for (const [name, sprite] of [...icons, ['wood', pile(1)]]) {
  const data = Buffer.alloc(48 * 48 * 4);
  sprite.pixels.forEach((value, pixel) => { if (value >= 0) data.writeUInt32BE(((value << 8) | 255) >>> 0, pixel * 4); });
  savePng(`${ICONS}/${name}.png`, { width: 48, height: 48, data }, { small: true });
}

saveGroup('chopping', [
  ...axes,
  ...trails('chop', { colors: ['#9fc4cc', '#dcefef', '#ffffff'] }),
  { name: 'flash', frames: flash(), foot: [28, 28], rate: 24 },
  { name: 'axe-rack', sprite: rack(), foot: [46, 72], solid: [[-42, -14, 84, 14]], shadow: [[2, -2, 48, 8]] },
  { name: 'held-wood', sprite: single(), foot: [17, 14] },
]);
