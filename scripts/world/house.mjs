/** Everything that stands inside the player's house. Run: node scripts/world/house.mjs */
import { Sprite, THING_LINE, noise, ramps, tone } from './kit.mjs';
import { saveGroup } from './atlas.mjs';
import { clamp, masonry, planks } from './wood.mjs';

const QUILT = ['#1f3a4d', '#2b5470', '#3d7391', '#5a93ab', '#86b6c2', '#b9d9d8'];

/** A flat panel of wood with a dark line around it and light on its upper edge. */
function panel(sprite, left, top, width, height, { ramp = ramps.plank, seed = 1, base = 0.6, upright = false } = {}) {
  const grain = noise(seed);
  sprite.rect(left, top, width, height, (x, y, u, v) => {
    const edge = Math.min(x - left, y - top, left + width - 1 - x, top + height - 1 - y);
    if (edge < 1) return ramp[0];
    const line = upright ? grain(x / 2.4, y / 17) : grain(x / 17, y / 2.4);
    return tone(ramp, clamp(base + (y - top < 3 ? 0.18 : 0) - v * 0.1 - (u > 0.94 ? 0.12 : 0) + (line - 0.5) * 0.32, 0.17));
  });
}

function bed() {
  const sprite = new Sprite(96, 162);
  const cloth = noise(3);
  // The board at the head stands against the wall.
  panel(sprite, 5, 4, 86, 50, { ramp: ramps.beam, seed: 4, upright: true });
  for (const x of [2, 84]) {
    panel(sprite, x, 0, 10, 62, { ramp: ramps.beam, seed: x, base: 0.7, upright: true });
    sprite.ellipse(x + 5, 3, 6, 5, (px, py, u, v) => tone(ramps.beam, 0.7 - u * 0.2 - v * 0.2));
  }
  // The sheet, the pillow and the quilt, which hangs over the side at the foot.
  sprite.rect(7, 34, 82, 100, (x, y, u) => tone(ramps.cream, 0.74 - u * 0.12 + (cloth(x / 9, y / 9) - 0.5) * 0.16));
  sprite.ellipse(48, 50, 32, 15, (x, y, u, v) => (Math.hypot(u, v) > 0.94 ? ramps.cream[0] : tone(ramps.cream, 0.86 - v * 0.24 - u * 0.1 - (Math.abs(u) < 0.5 && v > 0.1 && v < 0.3 ? 0.14 : 0))));
  sprite.rect(6, 70, 84, 80, (x, y) => {
    const [column, row] = [Math.floor((x - 8) / 20), Math.floor((y - 78) / 18)];
    const [across, down] = [(x - 8 + 20) % 20, (y - 78 + 180) % 18];
    const hang = y > 132 ? 0.2 : 0;
    if (x < 8 || x > 87 || y > 147) return QUILT[0];
    if (y < 78) return tone(ramps.cream, 0.8 - (y - 70) * 0.03);
    if (across < 1 || down < 1) return QUILT[1];
    const light = 0.5 + (cloth(x / 8, y / 7) - 0.5) * 0.24 - hang - (x > 78 ? 0.12 : 0);
    if ((column + row) % 2) return tone(QUILT, light + 0.12);
    return Math.abs(across - 10) + Math.abs(down - 9) < 5 ? tone(ramps.yellow, light + 0.16) : tone(ramps.red, light + 0.04);
  });
  panel(sprite, 3, 146, 90, 13, { ramp: ramps.beam, seed: 8, base: 0.56 });
  sprite.outline(THING_LINE);
  return sprite;
}

function nightstand() {
  const sprite = new Sprite(48, 88);
  panel(sprite, 5, 34, 38, 15, { ramp: ramps.beam, seed: 11, base: 0.76 });
  panel(sprite, 7, 48, 34, 36, { ramp: ramps.beam, seed: 12, base: 0.5 });
  panel(sprite, 11, 52, 26, 13, { ramp: ramps.beam, seed: 13, base: 0.62 });
  panel(sprite, 11, 67, 26, 13, { ramp: ramps.beam, seed: 14, base: 0.6 });
  for (const y of [57, 72]) sprite.rect(22, y, 4, 3, ramps.yellow[3]);
  // An oil lamp.
  sprite.ellipse(24, 40, 9, 4, ramps.metal[1]);
  sprite.rect(18, 32, 12, 8, (x, y, u) => tone(ramps.orange, 0.5 - u * 0.3));
  sprite.ellipse(24, 23, 8, 11, (x, y, u, v) => (Math.hypot(u, v) > 0.86 ? ramps.yellow[2] : Math.hypot(u * 1.6, v - 0.2) < 0.5 ? '#fffaf0' : ramps.yellow[5]));
  sprite.rect(20, 9, 8, 5, ramps.metal[2]);
  sprite.outline(THING_LINE);
  return sprite;
}

/** A wardrobe. One of its doors is open, and clothes hang inside. */
function wardrobe() {
  const sprite = new Sprite(112, 152);
  panel(sprite, 3, 3, 94, 13, { ramp: ramps.beam, seed: 21, base: 0.78 });
  panel(sprite, 6, 15, 88, 126, { ramp: ramps.beam, seed: 22, base: 0.46, upright: true });
  for (const x of [8, 80]) panel(sprite, x, 138, 12, 11, { ramp: ramps.beam, seed: x, base: 0.4 });
  // Inside: a rail with clothes, and a shelf with a box below it.
  const dark = noise(24);
  sprite.rect(50, 20, 40, 92, (x, y, u, v) => (v < 0.05 || u < 0.05 ? ramps.log[0] : tone(ramps.log, 0.16 + (dark(x / 9, y / 9) - 0.5) * 0.14)));
  sprite.rect(51, 27, 38, 2, ramps.metal[3]);
  const clothes = [[52, 46, ramps.blue], [60, 54, ramps.red], [68, 42, ramps.cream], [76, 58, ramps.leaf], [83, 48, ramps.yellow]];
  for (const [x, tall, ramp] of clothes) {
    sprite.rect(x + 2, 25, 1, 5, ramps.metal[4]);
    sprite.polygon([[x + 2, 30], [x + 4, 30], [x + 8, 35], [x + 7, 31 + tall], [x, 31 + tall], [x - 1, 35]], (px, py, u, v) => (u < 0.12 || v > 0.97 ? ramp[0] : tone(ramp, 0.72 - u * 0.4 - (v > 0.7 ? 0.08 : 0))));
  }
  sprite.rect(56, 98, 26, 13, (x, y, u, v) => (Math.min(u, v) < 0.08 || v > 0.92 ? ramps.plank[0] : tone(ramps.plank, 0.8 - v * 0.3)));
  // The closed door, and the open one, which is seen from its edge.
  panel(sprite, 10, 20, 38, 92, { ramp: ramps.beam, seed: 25, base: 0.62, upright: true });
  for (const [top, tall] of [[26, 34], [66, 40]]) panel(sprite, 16, top, 26, tall, { ramp: ramps.beam, seed: 26 + top, base: 0.74, upright: true });
  sprite.rect(43, 64, 4, 8, (x, y, u, v) => ramps.yellow[v < 0.4 ? 4 : 2]);
  sprite.polygon([[90, 19], [106, 25], [106, 121], [90, 112]], (x, y, u) => (u < 0.08 || u > 0.93 || x === 98 ? ramps.beam[0] : tone(ramps.beam, 0.7 - u * 0.3)));
  sprite.rect(102, 70, 3, 7, ramps.yellow[3]);
  // Two drawers.
  for (const x of [10, 51]) {
    panel(sprite, x, 117, 39, 20, { ramp: ramps.beam, seed: 30 + x, base: 0.64 });
    sprite.rect(x + 15, 125, 9, 4, (px, py, u, v) => ramps.yellow[v < 0.5 ? 4 : 2]);
  }
  sprite.outline(THING_LINE);
  return sprite;
}

/** A stone stove to cook on: a fire in the left opening, wood in the right one, and a hood that leads the smoke to the chimney. */
function stove() {
  const sprite = new Sprite(124, 176);
  const [wall, front] = [masonry(61, 15, 25), masonry(62, 15, 24)];
  sprite.rect(33, 12, 58, 50, (x, y) => (x < 34 || x > 89 ? ramps.stone[0] : wall(x, y, x > 76 ? 0.16 : 0.04)));
  sprite.rect(8, 82, 108, 26, (x, y) => (x < 9 || x > 114 ? ramps.stone[0] : wall(x + 7, y, 0.3)));
  sprite.polygon([[33, 52], [91, 52], [116, 82], [8, 82]], (x, y, u, v) => (v < 0.05 || v > 0.95 ? ramps.metal[0] : tone(ramps.metal, 0.62 - u * 0.36 - v * 0.08 + (Math.abs(u - 0.3) < 0.03 ? 0.18 : 0))));
  sprite.rect(6, 79, 112, 8, (x, y, u, v) => (v < 0.15 || v > 0.85 ? ramps.yellow[0] : tone(ramps.yellow, 0.62 - u * 0.24 - v * 0.2)));
  // The iron plate on top, with a pot and a kettle.
  sprite.rect(4, 106, 116, 20, (x, y, u, v) => (Math.min(x - 4, y - 106, 119 - x, 125 - y) < 1 ? ramps.metal[0] : tone(ramps.metal, 0.34 - v * 0.12)));
  for (const x of [37, 87]) sprite.ellipse(x, 116, 17, 6, (px, py, u, v) => (Math.hypot(u, v) > 0.8 ? ramps.metal[3] : ramps.metal[0]));
  sprite.rect(21, 92, 32, 23, (x, y, u) => tone(ramps.red, 0.7 - u * 0.44));
  sprite.ellipse(37, 115, 16, 5, (x, y, u) => tone(ramps.red, 0.56 - u * 0.22));
  sprite.ellipse(37, 92, 17, 6, ramps.red[0]);
  sprite.ellipse(37, 91, 15, 5, (x, y, u, v) => tone(ramps.orange, 0.5 + (Math.floor(x / 3 + y) % 3 ? 0.1 : -0.14) - v * 0.1));
  for (const x of [15, 53]) sprite.rect(x, 97, 6, 4, ramps.metal[2]);
  sprite.ellipse(87, 105, 14, 12, (x, y, u, v) => tone(ramps.blue, 0.66 - u * 0.28 - v * 0.3));
  sprite.rect(80, 92, 14, 4, ramps.blue[1]);
  sprite.rect(85, 88, 4, 4, ramps.metal[4]);
  sprite.stroke([[99, 107], [105, 101], [106, 96]], 5, (x, y, along) => tone(ramps.blue, 0.56 - along * 0.1));
  sprite.stroke([[77, 95], [79, 82], [95, 82], [97, 95]], 2, ramps.metal[1]);
  // The front, with two openings.
  sprite.rect(6, 126, 112, 46, (x, y) => (x < 7 || x > 116 ? ramps.stone[0] : front(x + 9, y, x > 98 ? 0.18 : 0)));
  const soot = noise(63);
  for (const x of [37, 87]) {
    for (const [grow, paint] of [[2, () => ramps.stone[0]], [0, (px, py) => (soot(px / 5, py / 5) > 0.6 ? '#2a1f20' : '#1c1517')]]) {
      sprite.ellipse(x, 148, 17 + grow, 13 + grow, (px, py, u, v) => (py < 149 ? paint(px, py) : null));
      sprite.rect(x - 17 - grow, 148, (17 + grow) * 2, 22, paint);
    }
  }
  for (const [x1, x2] of [[27, 47], [48, 26]]) sprite.stroke([[x1, 168], [x2, 163]], 5, (x, y, along, across) => tone(ramps.bark, 0.5 - across * 0.3));
  for (const [x, y] of [[77, 164], [87, 164], [97, 164], [82, 156], [92, 156]]) sprite.ellipse(x, y, 5, 5, (px, py, u, v) => (Math.hypot(u, v) > 0.72 ? ramps.bark[1] : tone(ramps.beam, 0.8 - u * 0.16 - v * 0.2)));
  sprite.rect(2, 168, 120, 7, (x, y, u, v) => (v < 0.16 || x % 30 === 2 ? ramps.stone[0] : tone(ramps.stone, 0.78 - v * 0.4)));
  sprite.outline(THING_LINE);
  return sprite;
}

/** Flames that lick up from the wood in the stove. */
function fire() {
  return [0, 1, 2, 3].map((frame) => {
    const sprite = new Sprite(36, 28);
    const flicker = noise(70 + frame);
    const flames = [[9, 13], [18, 21], [27, 15], [13, 17], [23, 18]];
    for (const [ramp, size] of [[ramps.red[3], 1], [ramps.orange[3], 0.78], [ramps.yellow[4], 0.52], ['#fffaf0', 0.24]]) {
      flames.forEach(([x, tall], index) => {
        const high = tall * size * (0.76 + flicker(index * 3, size * 5) * 0.44);
        const lean = (flicker(index * 3 + 1, 9) - 0.5) * 6;
        for (let step = 0; step < high; step += 1) {
          const up = step / high;
          const wide = 5.4 * size * Math.sqrt(1 - up) * (0.65 + up * 0.7);
          sprite.rect(x + lean * up * up - wide, 26 - step, wide * 2, 1, ramp);
        }
      });
    }
    return sprite;
  });
}

/** Steam above the pot: two curls that climb. */
function steam() {
  return [0, 1, 2, 3].map((frame) => {
    const sprite = new Sprite(30, 34);
    for (const [x, own] of [[10, 0], [19, 2]]) {
      for (let y = 0; y < 22; y += 1) {
        const up = (y + frame * 2.5 + own * 4) % 10;
        if (up > 6) continue;
        sprite.rect(x + Math.sin((y + frame * 1.6) / 3.1 + own) * 2.4, 30 - y, y < 14 ? 2 : 1, 1, y < 8 ? '#eff1ed' : '#c5cbca');
      }
    }
    return sprite;
  });
}

/** A rack for three rods: a rail to lean them against, and a foot with holes. */
function rodRack() {
  const sprite = new Sprite(104, 84);
  for (const x of [6, 88]) panel(sprite, x, 6, 9, 72, { ramp: ramps.beam, seed: x, base: 0.62, upright: true });
  panel(sprite, 3, 14, 97, 10, { ramp: ramps.beam, seed: 95, base: 0.76 });
  for (const x of [23, 51, 79]) sprite.rect(x - 4, 13, 9, 7, (px, py, u, v) => (v > 0.86 || u < 0.1 || u > 0.9 ? ramps.beam[0] : ramps.log[0]));
  panel(sprite, 3, 62, 97, 10, { ramp: ramps.beam, seed: 96, base: 0.8 });
  panel(sprite, 3, 71, 97, 10, { ramp: ramps.beam, seed: 97, base: 0.46 });
  for (const x of [23, 51, 79]) sprite.ellipse(x, 67, 6, 3, ramps.log[0]);
  sprite.outline(THING_LINE);
  return sprite;
}

/** open: the lid is up, and shows its inside. */
function chest(open) {
  const sprite = new Sprite(84, 92);
  const iron = (x, y, tall) => sprite.rect(x, y, 8, tall, (px, py, u, v) => tone(ramps.metal, 0.66 - u * 0.3 - v * 0.1));
  planks(sprite, 5, 56, 74, 32, 5, { seed: 91, base: 0.5 });
  if (open) {
    sprite.rect(4, 6, 76, 30, (x, y, u, v) => (u < 0.015 || u > 0.985 || v < 0.05 || v > 0.94 ? ramps.plank[0] : tone(ramps.plank, 0.5 - v * 0.2 - ((y - 6) % 9 === 0 ? 0.2 : 0))));
    for (const x of [13, 63]) iron(x, 6, 30);
    sprite.rect(4, 35, 76, 23, (x, y, u, v) => (u < 0.05 || u > 0.95 || v < 0.1 ? ramps.plank[1] : ramps.log[0]));
    // Cloth and a glimpse of gold.
    sprite.ellipse(30, 58, 18, 11, (x, y, u, v) => (y < 57 ? tone(ramps.blue, 0.6 - u * 0.2 - v * 0.2) : null));
    sprite.ellipse(56, 58, 15, 8, (x, y, u, v) => (y < 57 ? tone(ramps.yellow, 0.7 - u * 0.2 - v * 0.2 - ((x + y) % 5 === 0 ? 0.2 : 0)) : null));
    sprite.rect(4, 56, 76, 5, (x, y, u, v) => (v < 0.2 ? ramps.plank[0] : tone(ramps.plank, 0.86)));
  } else {
    sprite.rect(4, 30, 76, 28, (x, y, u, v) => (u < 0.015 || u > 0.985 || v < 0.05 || v > 0.94 ? ramps.plank[0] : tone(ramps.plank, 0.86 - v * 0.34 - ((y - 30) % 9 === 0 ? 0.3 : 0))));
  }
  for (const x of [13, 63]) iron(x, open ? 57 : 30, open ? 31 : 58);
  sprite.rect(35, open ? 60 : 52, 14, 14, (x, y, u, v) => (Math.min(u, v) < 0.08 || Math.max(u, v) > 0.92 ? ramps.yellow[0] : tone(ramps.yellow, 0.74 - v * 0.3)));
  sprite.rect(40, open ? 66 : 58, 4, 5, ramps.yellow[0]);
  sprite.outline(THING_LINE);
  return sprite;
}

function plant() {
  const sprite = new Sprite(64, 104);
  for (const [x, y, lean] of [[32, 70, -21], [32, 70, 22], [32, 70, -11], [32, 70, 12], [32, 70, 0]]) {
    const tall = 62 - Math.abs(lean) * 0.9;
    sprite.stroke([[x, y], [x + lean * 0.4, y - tall * 0.6], [x + lean, y - tall]], (t) => 3 + Math.sin(Math.PI * Math.min(1, t * 1.02)) * 11, (px, py, along, across) => (Math.abs(across) < 0.14 ? ramps.leaf[5] : tone(ramps.leaf, 0.58 - across * 0.22 * (lean < 0 ? 1 : -1) + along * 0.12)));
  }
  sprite.polygon([[15, 68], [49, 68], [44, 99], [20, 99]], (x, y, u) => tone(ramps.roofRed, 0.7 - u * 0.36));
  sprite.rect(12, 64, 40, 9, (x, y, u) => tone(ramps.roofRed, 0.84 - u * 0.36));
  sprite.outline(THING_LINE);
  return sprite;
}

const items = [
  { name: 'bed', sprite: bed(), foot: [48, 160], solid: [[-46, -128, 92, 128]] },
  { name: 'nightstand', sprite: nightstand(), foot: [24, 85], solid: [[-20, -30, 40, 30]] },
  { name: 'wardrobe', sprite: wardrobe(), foot: [50, 149], solid: [[-45, -22, 102, 22]] },
  { name: 'stove', sprite: stove(), foot: [62, 173], solid: [[-58, -40, 116, 40]] },
  { name: 'stove-fire', frames: fire(), foot: [21, 34], rate: 8 },
  { name: 'steam', frames: steam(), foot: [16, 113], rate: 5 },
  { name: 'rod-rack', sprite: rodRack(), foot: [51, 80], solid: [[-48, -18, 96, 18]] },
  { name: 'chest', sprite: chest(false), foot: [42, 89], solid: [[-39, -28, 78, 28]] },
  { name: 'chest-open', sprite: chest(true), foot: [42, 89] },
  { name: 'house-plant', sprite: plant(), foot: [32, 99], solid: [[-17, -16, 34, 16]] },
];
const shadowOf = ({ solid = [] }) => solid.map(([left, top, width, height]) => [left + width / 2 + 4, top + height * 0.72, width / 2 + 5, height * 0.42 + 3].map(Math.round));
saveGroup('house', items.map((item) => ({ ...item, shadow: shadowOf(item) })));
