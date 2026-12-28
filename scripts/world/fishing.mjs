/** Rods, floats and fish, and the stand of the man who buys them. Also draws the pictures of the items in the bag. Run: node scripts/world/fishing.mjs */
import { savePng } from '../png.mjs';
import { Sprite, THING_LINE, noise, ramps, smooth, tone } from './kit.mjs';
import { saveGroup } from './atlas.mjs';
import { clamp, planks } from './wood.mjs';

const ICONS = 'assets/items';
const LINE = ['#a99a7c', '#f1e6c8'];

// ---------------------------------------------------------------- Rods

/** paint(along, across, x, y) of the stick, its thickness at the grip, and what is special about it. */
const grains = noise(5);
const RODS = {
  'rod-wood': {
    thick: 5,
    paint: (along, across, x, y) => tone(ramps.bark, 0.66 - across * 0.3 + (grains(x / 3, y / 3) - 0.5) * 0.4),
    // A branch: small twigs, one of them with a leaf.
    extras(sprite, at) {
      for (const [along, side, reach] of [[0.36, 1, 7], [0.6, -1, 6]]) sprite.stroke([at(along, 0), at(along + 0.05, side * reach)], 2, ramps.bark[3]);
      const [x, y] = at(0.42, 9);
      sprite.ellipse(x, y, 4, 3, (px, py, u, v) => ramps.leaf[u + v < 0 ? 5 : 3]);
    },
  },
  'rod-bamboo': {
    thick: 5,
    paint: (along, across) => (along * 7 % 1 < 0.1 ? ramps.leafWillow[2] : tone(ramps.leafWillow, 0.76 - across * 0.24 - (along < 0.16 ? 0.3 : 0))),
    extras(sprite, at) {
      sprite.stroke([at(0.17, 0), at(0.23, 0)], 6, ramps.red[3]);
    },
  },
  'rod-steel': {
    thick: 5,
    paint: (along, across) => (along < 0.2 ? tone(ramps.log, 0.6 - across * 0.3) : along * 8 % 1 < 0.13 ? ramps.yellow[4] : tone(ramps.red, 0.66 - across * 0.3)),
    extras(sprite, at) {
      const [x, y] = at(0.24, 5);
      sprite.ellipse(x, y, 5, 5, (px, py, u, v) => (Math.hypot(u, v) < 0.35 ? ramps.metal[1] : tone(ramps.metal, 0.72 - u * 0.2 - v * 0.24)));
    },
  },
};

/** Draws a rod along points from the grip to the tip. */
function drawRod(sprite, name, points) {
  const { thick, paint, extras } = RODS[name];
  const path = smooth(points);
  /** A spot along the rod, and pixels to the side of it. */
  const at = (along, side) => {
    const [x, y, dx, dy] = path[Math.round(along * (path.length - 1))];
    return [x - dy * side, y + dx * side];
  };
  sprite.stroke(points, (t) => Math.max(1.6, thick * (1 - t * 0.74)), (x, y, along, across) => paint(along, across, x, y));
  extras(sprite, at);
  sprite.outline(THING_LINE);
}

/** How a rod is held, by the way the player looks: angle (0 is right, 90 is up), length, and how far the tip hangs down. */
const POSES = {
  right: { hold: [58, 92, 3], back: [128, 84, -4], out: [30, 88, 3], bend: [44, 84, 34] },
  front: { hold: [123, 92, 3], back: [100, 66, 0], out: [-112, 46, 0], bend: [-122, 48, 12] },
  back: { hold: [57, 92, 3], back: [16, 60, 0], out: [77, 88, 2], bend: [66, 84, 26] },
};

function heldRod(name, [angle, length, sag]) {
  const middle = 116;
  const sprite = new Sprite(middle * 2, middle * 2);
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), -Math.sin((angle * Math.PI) / 180)];
  const at = (reach, down) => [middle + cos * reach, middle + sin * reach + down];
  const points = [at(-13, 0), at(length * 0.3, 0), at(length * 0.7, sag * 0.3), at(length, sag)];
  drawRod(sprite, name, points);
  return { sprite, foot: [middle, middle], tip: [Math.round(cos * length), Math.round(sin * length + sag)] };
}

const rods = Object.keys(RODS).flatMap((name) => Object.entries(POSES).flatMap(([side, poses]) => Object.entries(poses).flatMap(([pose, [angle, length, sag]]) => [
  { name: `${name}-${side}-${pose}`, ...heldRod(name, [angle, length, sag]) },
  ...(side === 'right' ? [{ name: `${name}-left-${pose}`, ...heldRod(name, [180 - angle, length, sag]) }] : []),
])));

// ---------------------------------------------------------------- On the water

const [WATER, FOAM] = ['#94cfd6', '#e6f6f2'];

/** The float. deep: pixels below the surface. ring: size of the wave around it. */
function float(deep, ring) {
  const sprite = new Sprite(48, 40);
  const surface = 26;
  if (ring) {
    for (let step = 0; step < 90; step += 1) {
      const angle = (step / 90) * Math.PI * 2;
      if (Math.sin(angle * 2 + ring) > -0.5) sprite.set(Math.round(24 + Math.cos(angle) * ring), Math.round(surface + Math.sin(angle) * ring * 0.42), ring > 13 ? WATER : FOAM);
    }
  }
  const body = new Sprite(48, 40);
  body.rect(23, surface - 17 + deep, 2, 6, ramps.cream[4]);
  body.ellipse(24, surface - 5 + deep, 5.4, 7, (x, y, u, v) => (Math.abs(v) < 0.14 ? ramps.red[0] : tone(v < 0 ? ramps.red : ramps.cream, 0.74 - u * 0.22 - v * 0.12)));
  body.outline(THING_LINE);
  for (let y = 0; y < (ring ? surface : 40); y += 1) for (let x = 0; x < 48; x += 1) if (body.has(x, y)) sprite.set(x, y, body.get(x, y));
  if (ring) sprite.ellipse(24, surface, 6, 2, (x, y, u, v) => (v > -0.2 ? FOAM : null));
  return sprite;
}

function biteMark() {
  return [0, 2].map((up) => {
    const sprite = new Sprite(26, 34);
    sprite.rect(3, 3 - up + 2, 20, 21, ramps.cream[5]);
    sprite.polygon([[9, 25 - up], [17, 25 - up], [13, 31 - up]], ramps.cream[5]);
    sprite.rect(11, 8 - up, 4, 10, ramps.red[3]);
    sprite.rect(11, 20 - up, 4, 3, ramps.red[3]);
    sprite.outline(THING_LINE);
    return sprite;
  });
}

// ---------------------------------------------------------------- Fish

const DULL = ['#2b302c', '#46504a', '#65746a', '#88998a', '#abb9a4', '#d2d9c2'];
const SLATE = ['#25252d', '#3b3c47', '#565861', '#757880', '#9da0a1', '#d0cec4'];
const SILVER = ['#33405a', '#52698a', '#7791ad', '#a0b8c9', '#c8d8dc', '#edf2ea'];
const GOLDEN = ['#40291a', '#6d4826', '#9c6f34', '#c79a4a', '#e2c072', '#f4e2ae'];

/** spine: from the tail to the head. deep: half the height of the body. The back is on the left of the spine when it goes up. */
const FISH = {
  mujair: { spine: [[11, 33], [20, 27], [28, 20], [35, 12]], deep: 8.4, ramp: DULL, fin: DULL, mark: (along) => (Math.abs((along * 6) % 1 - 0.5) < 0.13 ? -0.18 : 0) },
  lele: { spine: [[9, 14], [12, 25], [21, 32], [35, 30]], deep: 6.2, ramp: SLATE, fin: SLATE, whiskers: true, low: true, mark: (along, x, y) => (grains(x / 2.6, y / 2.6) > 0.7 ? -0.16 : 0) },
  nila: { spine: [[10, 34], [19, 28], [28, 21], [35, 12]], deep: 9, ramp: SILVER, fin: ramps.red, mark: (along) => (Math.abs((along * 5) % 1 - 0.5) < 0.1 ? -0.3 : 0) },
  gurame: { spine: [[11, 32], [19, 27], [27, 21], [35, 13]], deep: 11.4, ramp: GOLDEN, fin: ramps.orange, mark: (along, x, y) => ((x + y * 2) % 5 === 0 ? -0.18 : 0) },
  koi: { spine: [[9, 12], [11, 24], [20, 31], [35, 29]], deep: 7.4, ramp: ramps.orange, fin: ramps.yellow, mark: (along, x, y) => (grains(x / 6 + 4, y / 6) > 0.58 ? 0.6 : 0) },
};

function drawFish(name) {
  const { deep, ramp, fin, mark, whiskers = false, low = false } = FISH[name];
  const spine = FISH[name].spine.map(([x, y]) => [x + 6, y + 4]);
  const sprite = new Sprite(52, 52);
  const path = smooth(spine);
  const at = (along, side) => {
    const [x, y, dx, dy] = path[Math.max(0, Math.min(path.length - 1, Math.round(along * (path.length - 1))))];
    return [x + dy * side, y - dx * side];
  };
  const high = (along) => deep * Math.min(1, 0.26 + Math.sin(Math.PI * Math.min(1, along * 0.86 + 0.1)) * 0.8);
  // Tail and fins lie behind the body.
  const [tailX, tailY, dx, dy] = path[0];
  for (const side of [-1, 1]) {
    const turn = Math.atan2(-dy, -dx) + side * 0.62;
    sprite.stroke([[tailX + dx * 3, tailY + dy * 3], [tailX + Math.cos(turn) * 5, tailY + Math.sin(turn) * 5], [tailX + Math.cos(turn) * 10, tailY + Math.sin(turn) * 10]], (t) => 3 + t * 3.4, (x, y, along, across) => tone(fin, 0.62 - along * 0.16 - Math.abs(across) * 0.16));
  }
  for (let along = 0.2; along < 0.78; along += 0.012) {
    const tall = (low ? 2.6 : 4.8) * Math.sin(((along - 0.2) / 0.58) * Math.PI) ** 0.6;
    sprite.stroke([at(along, 0), at(along - 0.03, high(along) + tall)], 1.6, Math.floor(along * 26) % 2 ? tone(fin, 0.5) : tone(fin, 0.68));
  }
  for (const [along, reach] of [[0.3, 4], [0.6, 5]]) sprite.stroke([at(along + 0.06, -high(along) * 0.7), at(along - 0.05, -high(along) - reach)], (t) => 4.4 - t * 2.4, tone(fin, 0.6));
  sprite.stroke(spine, (t) => high(t) * 2, (x, y, along, across) => {
    if (Math.abs(along - 0.74) < 0.022 && Math.abs(across) < 0.72) return ramp[1];
    const belly = across > 0.3 ? 0.3 : 0;
    return tone(ramp, clamp(0.5 - (across < -0.62 ? 0.2 : 0) + belly + (across < -0.2 && across > -0.5 ? 0.1 : 0) + (along < 0.72 && across < 0.4 ? mark(along, x, y) : 0), 0.17));
  });
  sprite.stroke([at(0.62, -1), at(0.5, -4)], (t) => 4 - t * 1.6, tone(fin, 0.72));
  const [eyeX, eyeY] = at(0.88, high(0.88) * 0.24).map(Math.round);
  sprite.rect(eyeX - 1, eyeY - 1, 3, 3, ramps.cream[5]);
  sprite.rect(eyeX, eyeY, 2, 2, '#17141a');
  sprite.outline(THING_LINE);
  if (whiskers) for (const [x, y] of [[4, -5], [1, -7], [5, 3]]) sprite.stroke([at(1, -1), [at(1, 0)[0] + x, at(1, 0)[1] - y]], 1, ramp[1]);
  return sprite;
}

// ---------------------------------------------------------------- Things

/** The rod of the first level as it stands in the house, with its line. */
function standingRod() {
  const sprite = new Sprite(60, 128);
  sprite.stroke([[42, 10], [47, 40], [43, 78], [46, 92]], 1, LINE[1]);
  drawRod(sprite, 'rod-wood', [[18, 122], [21, 84], [27, 44], [43, 8]]);
  sprite.set(46, 93, ramps.metal[4]);
  return sprite;
}

function stand() {
  const sprite = new Sprite(58, 54);
  planks(sprite, 6, 16, 46, 34, 5, { seed: 7, base: 0.54, ramp: ramps.beam });
  sprite.rect(4, 12, 50, 8, (x, y, u, v) => (v < 0.13 ? ramps.beam[0] : tone(ramps.beam, 0.86 - v * 0.3)));
  sprite.rect(9, 14, 40, 3, ramps.log[0]);
  sprite.rect(5, 40, 48, 5, (x, y, u, v) => tone(ramps.metal, 0.62 - v * 0.3));
  sprite.outline(THING_LINE);
  return sprite;
}

function crateOfFish() {
  const sprite = new Sprite(96, 74);
  planks(sprite, 5, 40, 86, 30, 6, { seed: 17, base: 0.56, ramp: ramps.beam });
  sprite.rect(4, 10, 88, 32, (x, y) => (Math.min(x - 4, y - 10, 91 - x, 41 - y) < 4 ? tone(ramps.beam, 0.76) : ramps.beam[0]));
  const cold = noise(19);
  sprite.rect(9, 14, 78, 25, (x, y) => tone(ramps.water, 0.72 + (cold(x / 4, y / 4) - 0.5) * 0.7));
  sprite.draw(drawFish('nila'), -1, -8);
  sprite.draw(drawFish('gurame'), 22, -9);
  sprite.draw(drawFish('mujair'), 44, -8);
  sprite.rect(5, 38, 86, 7, (x, y, u, v) => (v < 0.15 || v > 0.86 ? ramps.beam[0] : tone(ramps.beam, 0.8 - v * 0.2)));
  sprite.outline(THING_LINE);
  return sprite;
}

function sign() {
  const sprite = new Sprite(74, 92);
  sprite.rect(33, 34, 8, 54, (x, y, u) => tone(ramps.beam, 0.62 - u * 0.36));
  sprite.rect(6, 8, 62, 36, (x, y, u, v) => (Math.min(x - 6, y - 8, 67 - x, 43 - y) < 3 ? tone(ramps.beam, 0.7 - v * 0.2) : tone(ramps.blue, 0.42)));
  // A white fish.
  sprite.ellipse(39, 26, 15, 8, ramps.cream[5]);
  sprite.polygon([[27, 26], [15, 18], [18, 26], [15, 34]], ramps.cream[5]);
  sprite.rect(46, 23, 3, 3, ramps.blue[1]);
  sprite.outline(THING_LINE);
  return sprite;
}

saveGroup('fishing', [
  ...rods,
  { name: 'float-air', sprite: float(0, 0), foot: [24, 26] },
  { name: 'float', frames: [float(1, 8), float(2, 11), float(1, 14), float(0, 17)], foot: [24, 26], rate: 4 },
  { name: 'float-bite', frames: [float(7, 9), float(4, 13), float(9, 17)], foot: [24, 26], rate: 9 },
  { name: 'bite-mark', frames: biteMark(), foot: [13, 32], rate: 6 },
  { name: 'rod-standing', sprite: standingRod(), foot: [24, 141] },
  { name: 'rod-stand', sprite: stand(), foot: [29, 51], solid: [[-25, -20, 50, 20]], shadow: [[4, -6, 30, 11]] },
  { name: 'fish-crate', sprite: crateOfFish(), foot: [48, 70], solid: [[-43, -30, 86, 30]], shadow: [[5, -9, 50, 15]] },
  { name: 'fish-sign', sprite: sign(), foot: [37, 88], solid: [[-7, -9, 14, 9]], shadow: [[4, -3, 13, 5]] },
]);

/** The pictures in the bag: a rod with its line, and the fish. */
function rodIcon(name) {
  const sprite = new Sprite(46, 46);
  sprite.stroke([[40, 6], [42, 20], [38, 32], [31, 38], [27, 33], [31, 29]], 1.4, LINE[1]);
  sprite.outline(THING_LINE);
  const rod = new Sprite(46, 46);
  drawRod(rod, name, [[5, 41], [17, 29], [28, 15], [40, 5]]);
  sprite.draw(rod, 0, 0);
  return sprite;
}
const icons = { ...Object.fromEntries(Object.keys(RODS).map((name) => [name, rodIcon(name)])), ...Object.fromEntries(Object.keys(FISH).map((name) => [name, drawFish(name)])) };
for (const [name, sprite] of Object.entries(icons)) {
  const data = Buffer.alloc(sprite.width * sprite.height * 4);
  sprite.pixels.forEach((value, pixel) => { if (value >= 0) data.writeUInt32BE(((value << 8) | 255) >>> 0, pixel * 4); });
  savePng(`${ICONS}/${name}.png`, { width: sprite.width, height: sprite.height, data }, { small: true });
}
