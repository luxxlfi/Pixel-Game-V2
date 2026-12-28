/** Paints the inside of the player's house: the floor, the walls, the window and the rugs. Run it after house.mjs: node scripts/world/room.mjs */
import fs from 'node:fs';
import { saveGroup } from './atlas.mjs';
import { DOORWAY, FOOT, MAIN, WALL, WING, furniture } from './home.mjs';
import { Sprite, noise, ramps, random, tone } from './kit.mjs';
import { board, clamp, lyingLog, window } from './wood.mjs';

const sprites = JSON.parse(fs.readFileSync('assets/world/house.json', 'utf8'));
const sprite = new Sprite(584, 616);
/** The end of the wall between the main room and the wing. */
const CORNER = MAIN.right;

function rug(left, top, width, height, [edge, main, mark], seed) {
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

/** Boards from left to right, with joints at different places. */
function floor() {
  const [next, grain, blotch] = [random(8), noise(9), noise(10)];
  for (let y = MAIN.floor, row = 0; y < MAIN.front; y += 21, row += 1) {
    const joints = [MAIN.left + 40 + next() * 120, MAIN.left + 210 + next() * 120, MAIN.left + 360 + next() * 90].map(Math.round);
    const shades = joints.concat(0).map(() => (next() - 0.5) * 0.13);
    sprite.rect(MAIN.left, y, WING.right - MAIN.left, Math.min(21, MAIN.front - y), (x, py) => {
      if (x >= CORNER && (py < WING.floor || py >= WING.front)) return null;
      if (py === y || joints.includes(x)) return ramps.beam[1];
      const fromWall = py - (x < CORNER ? MAIN.floor : WING.floor);
      const shadow = (fromWall < 14 ? 0.2 : fromWall < 22 ? 0.1 : 0) + (x < MAIN.left + 7 ? 0.12 : 0);
      return tone(ramps.beam, clamp(0.6 + shades[joints.filter((joint) => x > joint).length] + (py === y + 1 ? 0.1 : 0) - shadow + (grain(x / 24, py / 2.2) - 0.5) * 0.24 + (blotch(x / 90, py / 60) - 0.5) * 0.1, 0.17));
    });
  }
}

/** Logs on top of each other, seen from the front. */
function face(left, right, top, bottom, seed) {
  const tall = (bottom - top) / 3;
  for (let row = 0; row < 3; row += 1) sprite.rect(left, top + row * tall, right - left, tall, lyingLog(top + row * tall, tall, { seed: seed + row * 3, shade: (x, y) => clamp(0.2 - (y - top) * 0.012) }));
  board(sprite, [left, bottom - 5], [right, bottom - 5], 11, { seed: seed + 20, base: 0.5 });
}

/** The upper side of a wall. */
function above(left, top, width, height, seed) {
  const line = noise(seed);
  const long = width > height;
  sprite.rect(left, top, width, height, (x, y, u, v) => {
    const across = long ? v : u;
    if (across < 0.07 || across > 0.93) return ramps.log[0];
    return tone(ramps.log, 0.82 - across * 0.3 + (line(long ? x / 22 : x / 2.4, long ? y / 2.4 : y / 22) - 0.5) * 0.24);
  });
}

/** Warm light on the floor, stronger in the middle. */
function glow(centerX, centerY, radiusX, radiusY) {
  const uneven = noise(77);
  sprite.ellipse(centerX, centerY, radiusX, radiusY, (x, y, u, v) => {
    const step = ramps.beam.indexOf(sprite.get(x, y));
    return step < 1 || Math.hypot(u, v) > 0.72 + uneven(x / 6, y / 4) * 0.28 ? null : ramps.beam[Math.min(5, step + 1)];
  });
}

floor();
// The way in lies between the walls in front.
const worn = noise(15);
sprite.rect(DOORWAY[0], MAIN.front, DOORWAY[1] - DOORWAY[0], FOOT[1] - MAIN.front, (x, y) => (y === MAIN.front ? ramps.beam[1] : tone(ramps.beam, 0.5 + (worn(x / 24, y / 2.2) - 0.5) * 0.24)));
face(MAIN.left, CORNER, MAIN.top, MAIN.floor, 300);
face(CORNER, WING.right, WING.top, WING.floor, 310);
glow(100, 306, 74, 26);
glow(396, 372, 62, 40);

// A window above the bed, and a picture of the sea between the wardrobe and the rods.
window(sprite, 466, 222, 48, 56);
for (const side of [0, 1]) {
  sprite.rect(side ? 502 : 456, 216, 22, 66, (x, y, u, v) => {
    if (side ? u < v * 0.4 : u > 1 - v * 0.4) return null;
    return tone(ramps.red, 0.62 - (Math.floor(u * 5) % 2 ? 0.2 : 0) + (v > 0.92 ? 0.2 : 0));
  });
}
sprite.rect(450, 213, 80, 4, ramps.metal[1]);
const sea = noise(12);
sprite.rect(285, 156, 34, 38, ramps.beam[0]);
sprite.rect(286, 157, 32, 36, (x, y, u, v) => tone(ramps.beam, 0.9 - u * 0.2 - v * 0.2));
sprite.rect(290, 161, 24, 28, (x, y, u, v) => (v < 0.5 ? tone(ramps.blue, 0.9 - v * 0.3) : tone(ramps.water, 0.7 - v * 0.4 + (sea(x / 5, y) > 0.64 ? 0.2 : 0))));
sprite.ellipse(309, 166, 3, 3, ramps.yellow[4]);
sprite.polygon([[300, 164], [300, 174], [307, 174]], ramps.cream[5]);
sprite.rect(296, 175, 13, 3, ramps.log[2]);

// The walls, seen from above.
above(MAIN.left - WALL, MAIN.top - 10, WALL, MAIN.front + 18 - MAIN.top + 10, 330);
above(MAIN.left - WALL, MAIN.top - 10, CORNER + WALL - 2 - MAIN.left + WALL, 11, 331);
above(CORNER, MAIN.top - 10, WALL - 2, WING.top - MAIN.top + 10, 332);
above(CORNER, WING.top - 10, WING.right + WALL - 2 - CORNER, 11, 333);
above(WING.right, WING.top - 10, WALL - 2, WING.front + 18 - WING.top + 10, 334);
above(CORNER, WING.front, WALL - 2, MAIN.front + 18 - WING.front, 335);

rug((DOORWAY[0] + DOORWAY[1]) / 2 - 92, 392, 184, 96, [ramps.red, ramps.barnRed, ramps.yellow], 341);
rug((DOORWAY[0] + DOORWAY[1]) / 2 - 40, 516, 80, 36, [ramps.leaf, ramps.leafWillow, ramps.cream], 340);

// The shadows of the furniture.
const shaded = new Set();
for (const [name, x, y] of furniture) {
  for (const [right, down, radiusX, radiusY] of sprites[name].shadow) {
    sprite.ellipse(x + right, y + down, radiusX, radiusY, (px, py) => {
      if (!shaded.has(`${px} ${py}`) && sprite.has(px, py) && py > (px < CORNER ? MAIN.floor : WING.floor)) {
        shaded.add(`${px} ${py}`);
        sprite.set(px, py, `#${[1, 3, 5].map((at) => Math.round(parseInt(sprite.get(px, py).slice(at, at + 2), 16) * 0.7).toString(16).padStart(2, '0')).join('')}`);
      }
      return null;
    });
  }
}

saveGroup('home', [{ name: 'cabin-room', sprite, foot: FOOT }]);
