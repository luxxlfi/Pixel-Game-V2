/** Takes the stone house of the player apart, so that the game can open its door and its roof: node scripts/world/stone.mjs */
import { savePng } from '../png.mjs';
import { piece } from './art.mjs';
import { saveGroup } from './atlas.mjs';
import { channels, copy, darkDoorway, shadesOf, tidy, turningDoor } from './doors.mjs';
import { BENCH, CHIMNEY, FIRE, FOOT, FRAME, LEAF, SHED, STEPS } from './stone-home.mjs';
import { Sprite, noise, ramps, tone } from './kit.mjs';

const [outside, rooms] = ['outside', 'inside'].map((name) => piece(name, 1, 'stone'));
const { width, height } = outside;
/** The steps and the pots reach a little further than the house. */
const SILL = STEPS[1];

const shade = shadesOf(outside, rooms);
const whole = () => new Sprite(width, height);
/** The corner of the wall comes close to the legs of the bench. */
const onBench = (x, y) => x >= BENCH[0] && y >= BENCH[1] && x < BENCH[0] + BENCH[2] && y < BENCH[1] + BENCH[3] && !(x > 50 && y > 690);

/** The rooms, seen from above. The steps are outside, and stay as they are. */
function room() {
  const sprite = whole();
  copy(rooms, sprite, [0, 0, width, height]);
  // The mat of the picture lies where the steps are.
  sprite.rect(STEPS[0] + 16, SILL + 4, STEPS[2] - 34, height - SILL, () => null);
  for (let y = SILL + 4; y < height; y += 1) for (let x = STEPS[0]; x < STEPS[0] + STEPS[2]; x += 1) sprite.set(x, y, null);
  copy(outside, sprite, STEPS);
  return sprite;
}

/** The house without the shed and the bench. Behind the door, the dark room shows. */
function open(indoors) {
  const sprite = whole();
  copy(outside, sprite, [0, 0, width, height]);
  for (let y = SHED.top; y < height; y += 1) for (let x = SHED.left; x < width; x += 1) sprite.set(x, y, null);
  for (let y = BENCH[1]; y < BENCH[1] + BENCH[3]; y += 1) for (let x = BENCH[0]; x < BENCH[0] + BENCH[2]; x += 1) if (onBench(x, y)) sprite.set(x, y, null);
  darkDoorway(sprite, indoors, LEAF, shade);
  return tidy(sprite);
}

function shed() {
  const sprite = whole();
  copy(outside, sprite, [SHED.left, SHED.top, width - SHED.left, height - SHED.top]);
  return tidy(sprite);
}

function bench() {
  const sprite = new Sprite(BENCH[2], BENCH[3]);
  sprite.rect(0, 0, BENCH[2], BENCH[3], (x, y) => (onBench(BENCH[0] + x, BENCH[1] + y) ? outside.get(BENCH[0] + x, BENCH[1] + y) : null));
  return sprite;
}

/** The frame of the door, which is in front of whoever stands behind it. */
function front() {
  const sprite = whole();
  for (const box of [...FRAME.posts, FRAME.lintel]) copy(rooms, sprite, box);
  return sprite;
}

/** The fire in the stove: the glow wanders through the wood. */
function fire() {
  const [left, top, wide, high] = FIRE;
  const flicker = noise(52);
  return [0, 1, 2, 3].map((frame) => {
    const sprite = new Sprite(wide, high);
    sprite.rect(0, 0, wide, high, (x, y) => {
      const color = rooms.get(left + x, top + y);
      const [red, , blue] = channels(color);
      return red - blue < 70 ? null : shade(color, 0.72 + flicker(x / 5 + frame * 7.3, y / 5 + frame * 3.1) * 0.75);
    });
    return sprite;
  });
}

/** An open chest: its lid leans back, and it is dark inside. It covers the closed chest of the picture. */
function lid() {
  const sprite = new Sprite(54, 72);
  const grain = noise(61);
  const wood = (light) => (x, y) => tone(ramps.beam, light + (grain(x / 14, y / 2) - 0.5) * 0.2);
  const [left, right, middle, bottom] = [2, 52, 45, 70];
  // The inside of the lid, seen from the front.
  sprite.polygon([[left + 3, 8], [left + 9, 3], [right - 9, 3], [right - 3, 8], [right, 30], [left, 30]], ramps.metal[1]);
  sprite.rect(left + 7, 7, right - left - 14, 21, wood(0.42));
  sprite.rect(left + 7, 7, right - left - 14, 2, ramps.beam[0]);
  // What lies in it is hidden in the shadow.
  sprite.rect(left, 30, right - left, middle - 30, ramps.beam[0]);
  sprite.rect(left + 6, 36, right - left - 12, middle - 38, wood(0.12));
  // The front, with its metal edges.
  sprite.rect(left, middle, right - left, bottom - middle, ramps.metal[2]);
  sprite.rect(left + 6, middle + 5, right - left - 12, bottom - middle - 10, wood(0.44));
  for (const y of [middle, bottom - 5]) sprite.rect(left, y, right - left, 1, ramps.metal[3]);
  sprite.outline(ramps.log[0]);
  return sprite;
}

const rooms2 = room();
saveGroup('stone', [
  { name: 'stone-open', sprite: open(rooms2), foot: FOOT, chimney: [CHIMNEY[0] - FOOT[0], CHIMNEY[1] - FOOT[1]], solid: [[-346, -560, 692, 560], [346, -330, 78, 284]], shadow: [[10, -16, 338, 34]] },
  { name: 'stone-room', sprite: rooms2, foot: FOOT },
  { name: 'stone-front', sprite: front(), foot: FOOT },
  { name: 'stone-shed', sprite: shed(), foot: SHED.foot },
  { name: 'stone-door', frames: turningDoor(outside, LEAF, shade), foot: [FOOT[0] - LEAF[0], FOOT[1] - LEAF[1]], rate: 14 },
  { name: 'stone-fire', frames: fire(), foot: [Math.round(FIRE[2] / 2), FIRE[3]], rate: 7 },
  { name: 'stone-lid', sprite: lid(), foot: [27, 70] },
  { name: 'stone-bench', sprite: bench(), foot: [29, 125], solid: [[-24, -74, 50, 72]], shadow: [[4, -6, 26, 10]] },
]);

/** The house in small, for the panel in which it is sold. */
const SMALL = 3;
const [wide, high] = [Math.floor(width / SMALL), Math.floor(height / SMALL)];
const data = Buffer.alloc(wide * high * 4);
for (let y = 0; y < high; y += 1) {
  for (let x = 0; x < wide; x += 1) {
    const colors = Array.from({ length: SMALL * SMALL }, (_, index) => outside.get(x * SMALL + (index % SMALL), y * SMALL + Math.floor(index / SMALL))).filter(Boolean).map(channels);
    if (colors.length * 2 < SMALL * SMALL) continue;
    data.set([...[0, 1, 2].map((channel) => Math.round(colors.reduce((sum, color) => sum + color[channel], 0) / colors.length)), 255], (y * wide + x) * 4);
  }
}
savePng('assets/ui/panels/stone-house.png', { width: wide, height: high, data });
