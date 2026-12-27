/** The farm: barn, silo, windmill with turning sails, hay and tools. */
import { saveGroup } from './atlas.mjs';
import { Sprite, THING_LINE, leafBunch, noise, ramps, random, smooth, tone, tuft } from './kit.mjs';

const HAY = ['#5b3619', '#875720', '#b27d2b', '#d3a23b', '#e9c255', '#f7df88'];
const DARK = ['#120d14', '#1c131a', '#2a1b1f', '#3a2624', '#4d332b', '#64432f'];
const ROPE = ['#4a3020', '#6e4a2c', '#94683a', '#b98a50', '#d6ac6e', '#ecd09a'];
const SACK = ['#5a3b24', '#7d5835', '#a37a4c', '#c39a66', '#dbb884', '#efd6a8'];

const { PI, abs, cos, floor, hypot, max, min, round, sign, sin, sqrt } = Math;
const clamp = (value, low, high) => max(low, min(high, value));

// ---------------------------------------------------------------- materials
// A material is a function of a place in pixels. It returns a brightness around 0.5, which tone() turns into a colour.

/** Cuts 0..total into uneven pieces. Returns a lookup: place => { index, start, size, own } with own a random number per piece. */
function pieces(seed, size, total, uneven = 0.3) {
  const next = random(seed);
  const list = [];
  for (let start = 0; start < total; ) {
    const own = next();
    const length = max(3, round(size * (1 + (next() - 0.5) * 2 * uneven)));
    list.push({ index: list.length, start, size: length, own });
    start += length;
  }
  const lookup = list.flatMap((piece) => Array(piece.size).fill(piece));
  return (place) => lookup[clamp(floor(place), 0, lookup.length - 1)];
}

/** Boards side by side: across counts over the boards, along runs with the grain. length: about how long a board is. */
function planks(seed, width, total, { length = 0, uneven = 0.15 } = {}) {
  const board = pieces(seed, width, total, uneven);
  const grain = noise(seed + 1);
  return (across, along) => {
    const { index, start, size, own } = board(across);
    const inside = floor(across) - start;
    if (inside === 0) return 0.1;
    let light = 0.5 + (own - 0.5) * 0.22 + (inside === 1 ? 0.15 : 0) - (inside === size - 1 ? 0.13 : 0);
    const line = grain(across / 1.7 + index * 9, along / 21);
    light += line > 0.68 ? -0.16 : line < 0.24 ? 0.1 : 0;
    if (length) {
      const joint = floor(along + own * length * 3) % length;
      if (joint === 0) return 0.1;
      if (joint === 1) light += 0.12;
      if ((joint === 5 || joint === length - 5) && (inside === 3 || inside === size - 3)) return 0.05;
    }
    return light;
  };
}

/** Stones in rows, each with round corners, a light upper left edge and a dark lower right one. */
function stones(seed, width, height, totalWidth, totalHeight) {
  const rows = pieces(seed, height, totalHeight, 0.18);
  const columns = new Map();
  const spots = noise(seed + 5);
  return (x, y) => {
    const row = rows(y + (spots(x / 17, y / 60) - 0.5) * 3);
    if (!columns.has(row.index)) columns.set(row.index, pieces(seed + 31 * (row.index + 1), width * (0.85 + row.own * 0.3), totalWidth, 0.38));
    const stone = columns.get(row.index)(x + row.own * 3);
    const a = floor(x + row.own * 3) - stone.start;
    const b = floor(y + (spots(x / 17, y / 60) - 0.5) * 3) - row.start;
    const [toRight, toBottom] = [stone.size - 1 - a, row.size - 1 - b];
    if (a <= 0 || b <= 0 || min(a, toRight + 1) + min(b, toBottom + 1) < 4) return 0.06;
    const light = 0.5 + (stone.own - 0.5) * 0.3 + (spots(x / 4 + 50, y / 3.2) - 0.5) * 0.22;
    if (b === 1 || a === 1) return light + 0.2;
    if (b === 2 && a > 2 && toRight > 2) return light + 0.1;
    return toBottom < 1 || toRight < 1 ? light - 0.2 : light;
  };
}

/** Shingles with round lower edges. down: pixels down the slope, along: pixels sideways, or a function that gives them for a row. */
function shingles(seed, width, height, { lip = 4 } = {}) {
  const wear = noise(seed);
  const at = (row, along) => {
    const place = (typeof along === 'function' ? along(row) : along) / width + (row % 2 ? 0.5 : 0) + 1000;
    const index = floor(place);
    const side = abs(place - index - 0.5) * 2;
    const own = wear(index * 3.7, row * 5.3 + 7);
    return { side, own, end: (row + 1) * height + lip * (1 - side ** 3) + (own - 0.5) * 2.4 };
  };
  return (down, along) => {
    let row = floor(down / height);
    let tile = at(row - 1, along);
    if (down < tile.end) row -= 1;
    else tile = at(row, along);
    const left = tile.end - down;
    if (left < 1.1 || tile.side > 1 - 2 / width) return 0.08;
    const above = down - at(row - 1, along).end;
    let light = 0.5 + (tile.own - 0.5) * 0.34 + (wear(tile.side * 4 + tile.own * 90, down / 9) - 0.5) * 0.16;
    if (left < 3.2) light += 0.17;
    if (above < 2.5) light -= 0.2;
    return light;
  };
}

/** Straw: many short blades. inside(x, y) returns the brightness at a place, or null outside. lean(x, y): direction of the blades. */
function straw(sprite, [left, top, width, height], inside, { seed = 1, blade = 11, lean = () => 0, spread = 0.5, cover = 1, ramp = HAY, fray = 1 } = {}) {
  sprite.rect(left, top, width, height, (x, y) => {
    const light = inside(x, y);
    return light === null ? null : tone(ramp, light - 0.24);
  });
  const next = random(seed);
  const tufts = noise(seed + 3);
  const blades = [];
  for (let index = 0; index < ((width * height) / blade) * 0.75 * cover; index += 1) {
    const [x, y] = [left + next() * width, top + next() * height];
    const light = inside(round(x), round(y));
    if (light === null) continue;
    blades.push({ x, y, light: light + (next() - 0.5) * 0.2 + (tufts(x / 6, y / 4) - 0.5) * 0.36, turn: lean(x, y) + (next() - 0.5) * 2 * spread, long: blade * (0.6 + next() * 0.8) });
  }
  blades.sort((a, b) => a.light - b.light);
  for (const { x, y, light, turn, long } of blades) {
    const [dx, dy] = [cos(turn), sin(turn)];
    for (let step = -long / 2; step <= long / 2; step += 0.5) {
      const [px, py] = [round(x + dx * step), round(y + dy * step)];
      // Only the tips may stick out, so that the edge is frayed but the shape stays.
      if (inside(px, py) === null && (abs(step) < long / 2 - fray * 2.5 || !fray)) continue;
      sprite.set(px, py, tone(ramp, light));
    }
  }
}

/** A straight piece of wood or iron between two points, lighter on the side that faces the light, with a dark rim. */
function board(sprite, [x1, y1], [x2, y2], width, { ramp = ramps.beam, seed = 1, light = 0, rim = 0.08, nails = false } = {}) {
  const long = hypot(x2 - x1, y2 - y1);
  const [dx, dy] = [(x2 - x1) / long, (y2 - y1) / long];
  const grain = noise(seed);
  // The normal (-dy, dx) points to the side where across is positive.
  const facing = (dy - dx) * 0.7071;
  const reach = width / 2 + 1;
  for (let y = floor(min(y1, y2) - reach); y <= max(y1, y2) + reach; y += 1) {
    for (let x = floor(min(x1, x2) - reach); x <= max(x1, x2) + reach; x += 1) {
      const [px, py] = [x + 0.5 - x1, y + 0.5 - y1];
      const along = px * dx + py * dy;
      const across = py * dx - px * dy;
      if (along < 0 || along > long || abs(across) > width / 2) continue;
      const side = width / 2 - abs(across);
      if (rim !== null && (side < 1 || along < 1 || along > long - 1)) {
        sprite.set(x, y, tone(ramp, rim));
        continue;
      }
      const line = grain(across / 1.6 + 30, along / 15);
      let value = 0.55 + light + (line > 0.66 ? -0.15 : line < 0.28 ? 0.1 : 0);
      if (side < (rim === null ? 1 : 2.1)) value += (across > 0 ? 1 : -1) * facing > 0 ? 0.2 : -0.17;
      if (nails && min(along, long - along) > 3 && min(along, long - along) < 5.5 && abs(across) < 1.2) value = 0.05;
      sprite.set(x, y, tone(ramp, value));
    }
  }
}

/** Four boards around an opening. */
function frame(sprite, left, top, width, height, thick, options) {
  board(sprite, [left + thick / 2, top + 1], [left + thick / 2, top + height], thick, { ...options, seed: 3 });
  board(sprite, [left + width - thick / 2, top + 1], [left + width - thick / 2, top + height], thick, { ...options, seed: 4, light: -0.06 });
  board(sprite, [left - 2, top + height - thick / 2], [left + width + 2, top + height - thick / 2], thick, { ...options, seed: 5 });
  board(sprite, [left - 3, top + thick / 2], [left + width + 3, top + thick / 2], thick, { ...options, seed: 6, light: 0.08 });
}

/** Darkens what is drawn already, by some tones of its own ramp. amount(x, y): how many tones. */
function shade(sprite, ramp, left, top, width, height, amount) {
  for (let y = round(top); y < top + height; y += 1) {
    for (let x = round(left); x < left + width; x += 1) {
      const index = ramp.indexOf(sprite.get(x, y));
      if (index >= 0) sprite.set(x, y, ramp[clamp(index - amount(x, y), 0, ramp.length - 1)]);
    }
  }
}

/** Grass along the bottom edge. */
function grassRow(sprite, from, to, y, seed) {
  const next = random(seed);
  for (let x = from; x < to; x += 7 + next() * 9) {
    tuft(sprite, x, y - next() * 2, { seed: seed + round(x), height: 7 + next() * 8, spread: 11, blades: 6 });
  }
}

// ---------------------------------------------------------------- barn
/** The curve of the gable, from the ridge to the eaves: height and length along the slope for every distance from the middle. */
const GABLE = (() => {
  const line = [...smooth([[0, 127], [70, 153], [146, 182]]), ...smooth([[146, 182], [158, 193], [200, 247], [237, 298]])];
  const list = [];
  let [slope, last] = [0, line[0]];
  for (const point of line) {
    slope += hypot(point[0] - last[0], point[1] - last[1]);
    last = point;
    while (list.length <= point[0]) list.push({ y: point[1], slope });
  }
  return list;
})();
const gable = (x) => GABLE[min(GABLE.length - 1, floor(abs(x)))];

function barn() {
  const sprite = new Sprite(496, 462);
  const [middle, ground, depth] = [248, 456, 122];
  const [wallLeft, wallRight] = [40, 456];
  const red = planks(11, 15, 500, { length: 96 });
  const wear = noise(61);
  // Walls. The gable lies in the shade of the roof.
  sprite.rect(wallLeft, 130, wallRight - wallLeft, ground - 130, (x, y) => {
    const under = y - gable(x - middle).y;
    if (under < 0) return null;
    const shadow = under < 15 + 5 * wear(x / 9, 3) ? 0.24 : under < 21 ? 0.1 : 0;
    const damp = y > ground - 34 - 9 * wear(x / 12, 9) ? 0.09 : 0;
    const belowBand = y > 296 && y < 303 ? 0.2 : 0;
    return tone(ramps.barnRed, red(x - wallLeft, y) + 0.04 - (x - middle) / 3600 - shadow - damp - belowBand + (wear(x / 40, y / 30) - 0.5) * 0.14);
  });
  // Stones under the walls.
  const base = stones(21, 26, 15, 500, 40);
  sprite.rect(wallLeft - 3, ground - 16, wallRight - wallLeft + 6, 16, (x, y) => tone(ramps.stone, base(x, y - ground + 16) + 0.05));
  const white = { ramp: ramps.cream };
  board(sprite, [wallLeft + 7, 288], [wallLeft + 7, ground - 14], 15, { ...white, seed: 7 });
  board(sprite, [wallRight - 7, 288], [wallRight - 7, ground - 14], 15, { ...white, seed: 8, light: -0.12 });
  board(sprite, [wallLeft, 289], [wallRight, 289], 14, { ...white, seed: 9, nails: true });

  // Panels with an X, and a small window above each.
  for (const left of [61, 349]) {
    const [width, top, bottom] = [84, 372, ground - 14];
    board(sprite, [left + 6, bottom - 5], [left + width - 6, top + 5], 11, { ...white, seed: left, light: -0.05 });
    board(sprite, [left + 6, top + 5], [left + width - 6, bottom - 5], 11, { ...white, seed: left + 1 });
    frame(sprite, left, top, width, bottom - top, 11, { ...white, nails: true });
    window(sprite, left + 19, 311, 46, 48);
  }

  barnDoor(sprite, middle - 75, 306, 150, 150);
  hayWindow(sprite, middle - 34, 196, 68, 66);

  // Roof: the curve of the gable, pushed back by the depth of the barn. Its shingles lie in rows along the ridge.
  const roof = shingles(33, 21, 17);
  for (let x = middle - 237; x <= middle + 237; x += 1) {
    const { y: edge, slope } = gable(x - middle);
    const left = x < middle;
    const steep = clamp((abs(x - middle) - 130) / 60, 0, 1);
    const side = left ? 0.13 - steep * 0.12 : -0.03 - steep * 0.17;
    for (let y = round(edge - depth); y <= edge; y += 1) {
      const light = roof(slope, edge - y + (left ? 0 : 9)) + side + (wear(x / 34 + 20, y / 26) - 0.5) * 0.2;
      sprite.set(x, y, tone(ramps.roofGreen, y - edge + depth < 2 ? light + 0.15 : light));
    }
  }
  for (const side of [-1, 1]) {
    const [top, bend, eave] = [[0, 131], [151, 188], [236, 305]].map(([x, y]) => [middle + side * x, y]);
    const light = side < 0 ? 0.03 : -0.07;
    board(sprite, bend, eave, 17, { seed: 70 + side, light: light - 0.06, nails: true });
    board(sprite, top, [bend[0] + side * 4, bend[1] + 2], 17, { seed: 75 + side, light, nails: true });
  }
  ridge(sprite, middle, 4, 158);
  sprite.outline(THING_LINE);
  grassRow(sprite, 39, 165, ground + 2, 5);
  grassRow(sprite, 335, 463, ground + 2, 6);
  return { name: 'barn', sprite, foot: [middle, ground], solid: [[-210, -150, 420, 152]], shadow: [[14, -66, 236, 78]] };
}

/** The beam on top of the roof, with a carved end at the front. */
function ridge(sprite, middle, top, bottom) {
  const joints = [top, top + 42, top + 84, bottom - 14];
  joints.slice(0, -1).forEach((from, index) => board(sprite, [middle, from], [middle, joints[index + 1] + 1], 24, { seed: 40 + index, light: 0.06 - index * 0.03, nails: true }));
  sprite.polygon([[middle - 14, bottom - 16], [middle + 14, bottom - 16], [middle + 14, bottom + 2], [middle, bottom + 12], [middle - 14, bottom + 2]], (x, y, u, v) => {
    if (u < 0.05 || u > 0.95 || v < 0.05 || v + abs(u - 0.5) * 0.7 > 0.95) return ramps.beam[0];
    if (hypot((u - 0.5) * 28, (v - 0.42) * 28) < 4) return ramps.beam[1];
    return tone(ramps.beam, 0.72 - u * 0.34 + (v < 0.14 ? 0.2 : 0));
  });
}

function window(sprite, left, top, width, height) {
  const pane = [left + 8, top + 8, width - 16, height - 16];
  sprite.rect(...pane, (x, y, u, v) => {
    const shine = floor((x - left) + (y - top)) % 22;
    return tone(ramps.glass, (v < 0.16 ? 0.05 : 0.2) + (shine > 7 && shine < 13 ? 0.24 : 0) + (u + v < 0.5 ? 0.14 : 0));
  });
  board(sprite, [left + width / 2, top + 6], [left + width / 2, top + height - 6], 4, { ramp: ramps.cream, rim: null });
  board(sprite, [left + 6, top + height / 2], [left + width - 6, top + height / 2], 4, { ramp: ramps.cream, rim: null });
  frame(sprite, left, top, width, height, 9, { ramp: ramps.cream });
}

function hayWindow(sprite, left, top, width, height) {
  sprite.rect(left, top, width, height, (x, y, u, v) => tone(DARK, 0.1 + v * 0.3));
  straw(sprite, [left + 4, top + 26, width - 8, height - 34], (x, y) => {
    const u = (x - left) / width;
    const edge = top + 38 - 12 * sin(u * PI) - 5 * sin(u * 9);
    return y < edge ? null : 0.76 - u * 0.22 - (y - edge) / 90;
  }, { seed: 5, blade: 10, spread: 0.8 });
  frame(sprite, left, top, width, height, 11, { ramp: ramps.cream, nails: true });
  // Some straw hangs over the sill.
  const next = random(8);
  for (let index = 0; index < 34; index += 1) {
    const x = left + 14 + next() * (width - 28);
    const long = 7 + next() * 13;
    const light = 0.4 + next() * 0.5;
    sprite.stroke([[x, top + height - 13], [x + (next() - 0.5) * 6, top + height - 10 + long * 0.4], [x + (next() - 0.5) * 9, top + height - 10 + long]], 1.6, () => tone(HAY, light));
  }
}

function barnDoor(sprite, left, top, width, height) {
  const bottom = top + height;
  // Inside: a back wall with posts, getting lighter towards the floor near us.
  const back = planks(17, 13, 200);
  sprite.rect(left, top, width, height, (x, y, u, v) => {
    const post = abs(u - 0.24) < 0.03 || abs(u - 0.76) < 0.03 || abs(v - 0.2) < 0.022;
    return tone(DARK, back(x - left, y) * 0.42 - 0.02 + (post ? 0.18 : 0) - (v < 0.12 ? 0.2 : 0) + max(0, v - 0.55) * 0.3 - (abs(u - 0.5) > 0.46 ? 0.1 : 0));
  });
  straw(sprite, [left, top + 52, width, 60], (x, y) => {
    const u = (x - left) / width;
    const edge = top + 88 - 34 * max(0, 1 - ((u - 0.17) / 0.24) ** 2) - 20 * max(0, 1 - ((u - 0.8) / 0.26) ** 2);
    return y < edge ? null : 0.52 - u * 0.12 - (y - edge) / 130;
  }, { seed: 12, blade: 11, spread: 0.9 });
  // Low doors, a little lower in the middle where they meet.
  for (const side of [0, 1]) {
    const from = left + 1 + side * (width / 2);
    const wide = width / 2 - 2;
    const [doorTop, doorBottom] = [bottom - 68, bottom - 3];
    const wood = planks(50 + side, 12, 120);
    sprite.rect(from, doorTop, wide, doorBottom - doorTop, (x, y) => tone(ramps.beam, wood(x - from, y) - 0.17));
    board(sprite, [from + 5, doorBottom - 6], [from + wide - 5, doorTop + 6], 11, { seed: 60 + side, light: -0.02 });
    board(sprite, [from + 5, doorTop + 6], [from + wide - 5, doorBottom - 6], 11, { seed: 62 + side, light: 0.04 });
    frame(sprite, from, doorTop, wide, doorBottom - doorTop, 11, { light: 0.05, nails: true });
    const hinge = side ? from + wide - 14 : from - 1;
    for (const y of [doorTop + 14, doorBottom - 17]) sprite.rect(hinge, y, 15, 5, (x, py, u, v) => tone(ramps.metal, v < 0.3 ? 0.6 : 0.25));
  }
  board(sprite, [left, bottom - 1], [left + width, bottom - 1], 5, { ramp: ramps.stone, rim: null, seed: 66 });
  sprite.rect(left + width / 2 - 7, bottom - 48, 14, 5, (x, y, u, v) => tone(ramps.metal, v < 0.3 ? 0.75 : 0.35));
  const white = { ramp: ramps.cream, nails: true };
  board(sprite, [left - 7, top - 2], [left - 7, bottom], 15, { ...white, seed: 71 });
  board(sprite, [left + width + 7, top - 2], [left + width + 7, bottom], 15, { ...white, seed: 72, light: -0.08 });
  board(sprite, [left - 19, top - 6], [left + width + 19, top - 6], 16, { ...white, seed: 73, light: 0.05 });
  shade(sprite, ramps.cream, left - 14, top + 2, 14, 5, () => 1);
  shade(sprite, ramps.cream, left + width, top + 2, 14, 5, () => 1);
  // Loose straw in front of the doors.
  const next = random(19);
  for (let index = 0; index < 60; index += 1) {
    const x = left + 6 + next() * (width - 12);
    const lean = (next() - 0.5) * 13;
    const y = bottom - next() * 6;
    const light = 0.35 + next() * 0.5;
    sprite.stroke([[x, y], [x + lean, y - next() * 6]], 1.4, () => tone(HAY, light));
  }
}

// ---------------------------------------------------------------- silo
/** Light on something round: u runs from -1 at its left edge to 1 at its right edge. */
const roundLight = (u) => 0.17 - 0.22 * abs(u + 0.36) ** 1.6 - max(0, u - 0.45) * 0.3;

/** Walks over a round wall. For every pixel it gives the place around the wall in pixels and the light of its curve. sag: how far the rows hang down in the middle. */
function roundWall(sprite, middle, top, bottom, radiusAt, sag, paint) {
  for (let y = top; y <= bottom + sag; y += 1) {
    const radius = radiusAt(clamp((y - top) / (bottom - top), 0, 1));
    for (let x = Math.ceil(middle - radius); x < middle + radius; x += 1) {
      const u = clamp((x + 0.5 - middle) / radius, -1, 1);
      const down = y - sqrt(1 - u * u) * sag;
      if (down < top - sag || down > bottom) continue;
      const curve = roundLight(u);
      const color = paint(x, y, (Math.asin(u) / PI + 0.5) * radius * PI, down - top + sag, curve, u);
      if (color) sprite.set(x, y, color);
    }
  }
}

function silo() {
  const sprite = new Sprite(156, 412);
  const [middle, ground, radius] = [78, 392, 63];
  const wear = noise(81);
  const wall = stones(83, 27, 19, 240, 420);
  roundWall(sprite, middle, 78, ground, () => radius, 13, (x, y, around, down, curve) => {
    const shadow = y < 118 + wear(x / 8, 2) * 5 ? 0.2 : 0;
    const damp = down > 292 + wear(x / 10, 5) * 14 ? 0.1 : 0;
    return tone(ramps.stone, wall(around, down) + curve - shadow - damp + (wear(x / 22, y / 26) - 0.5) * 0.18);
  });
  // Two iron bands hold the stones together.
  for (const at of [148, 262]) {
    roundWall(sprite, middle, at, at + 7, () => radius + 1, 13, (x, y, around, down, curve) => {
      if (down < 13) return null;
      const line = down - 13;
      if (line < 1 || line > 6) return ramps.metal[0];
      if (floor(around) % 24 < 3 && line > 2 && line < 5) return ramps.metal[1];
      return tone(ramps.metal, 0.42 + curve + (line < 2.2 ? 0.2 : 0));
    });
  }
  slit(sprite, middle - 17, 186, 34, 44);
  smallDoor(sprite, middle - 26, 310, 52, 92);
  dome(sprite, middle, 18, 100, 73, 17);
  sprite.outline(THING_LINE);
  ivy(sprite, [[24, 398], [20, 360], [27, 326], [22, 296]], 91);
  grassRow(sprite, 18, 52, ground + 13, 15);
  grassRow(sprite, 106, 144, ground + 12, 16);
  return { name: 'silo', sprite, foot: [middle, ground + 13], solid: [[-63, -52, 126, 54]], shadow: [[14, -22, 72, 32]] };
}

/**
 * A round roof of shingles from its peak to its eaves, seen a little from above, so that the rows hang down in the middle.
 * wide(down): half its width at a height from 0 (peak) to 1 (eaves). slope(down): pixels along the slope up to there. count: shingles in the lowest row.
 */
function roundRoof(sprite, middle, peak, eave, sag, { wide, slope, tile, row, count, seed }) {
  const cover = shingles(seed, tile, row);
  const wear = noise(seed + 2);
  const widest = wide(1);
  const long = slope(1);
  // How far down the peak each row starts, to know how many shingles fit around it.
  const heights = [];
  for (let step = 0; step <= 200; step += 1) while (heights.length * row <= slope(step / 200)) heights.push(step / 200);
  const countAt = (index) => max(5, round((count * wide(heights[clamp(index + 1, 0, heights.length - 1)])) / widest));
  for (let y = peak; y <= eave + sag + 5; y += 1) {
    for (let x = floor(middle - widest - 4); x <= middle + widest + 4; x += 1) {
      // Look for the height on the roof that this pixel shows.
      let down = (y - peak) / (eave - peak);
      for (let step = 0; step < 8; step += 1) {
        const u = clamp((x + 0.5 - middle) / max(1, wide(clamp(down, 0, 1))), -1, 1);
        down = (y + 0.5 - peak - sqrt(1 - u * u) * sag * down) / (eave - peak);
      }
      const along = slope(clamp(down, 0, 1)) + max(0, down - 1) * (eave - peak);
      // Every row sticks out a little over the one below it.
      const u = (x + 0.5 - middle) / (wide(clamp(down, 0, 1)) + ((along / row) % 1) * 2.4);
      if (down < 0 || abs(u) > 1) continue;
      const around = Math.asin(u) / PI;
      if (along > long + 4 * abs(cos(around * PI * count))) continue;
      const light = cover(along, (index) => around * countAt(index) * tile) - 0.08 + roundLight(u) * 1.15 + (1 - down) * 0.08 + (wear(x / 20, y / 20) - 0.5) * 0.18;
      sprite.set(x, y, tone(ramps.roofRed, light));
    }
  }
}

function dome(sprite, middle, peak, eave, radius, sag) {
  const wide = (down) => radius * sqrt(1 - (1 - down) ** 2) ** 0.92;
  roundRoof(sprite, middle, peak, eave, sag, { wide, slope: (down) => Math.acos(1 - down) * 84, tile: 17, row: 16, count: 13, seed: 87 });
  // Iron cap with a ball.
  sprite.ellipse(middle, peak + 6, 14, 7, (x, y, u, v) => (hypot(u, v) > 0.87 ? ramps.metal[0] : tone(ramps.metal, 0.5 - u * 0.3 - v * 0.3)));
  sprite.rect(middle - 2, peak - 6, 4, 9, (x, y, u) => tone(ramps.metal, 0.7 - u * 0.4));
  sprite.ellipse(middle, peak - 9, 5.5, 5.5, (x, y, u, v) => tone(ramps.yellow, 0.6 - u * 0.4 - v * 0.4));
}

/** A small dark window in a wall of stone. */
function slit(sprite, left, top, width, height) {
  sprite.rect(left, top, width, height, (x, y, u, v) => tone(DARK, 0.1 + v * 0.25 - (u < 0.35 ? 0.08 : 0)));
  board(sprite, [left + width / 2, top], [left + width / 2, top + height], 4, { rim: null, light: -0.15 });
  board(sprite, [left, top + height * 0.52], [left + width, top + height * 0.52], 4, { rim: null, light: -0.1 });
  frame(sprite, left, top, width, height, 8, {});
}

/** A door of planks with iron bands under a beam. */
function smallDoor(sprite, left, top, width, height) {
  const wood = planks(93, 9, 100, { uneven: 0.1 });
  sprite.rect(left, top, width, height, (x, y, u) => tone(ramps.beam, wood(x - left, y) - 0.06 - (y < top + 13 ? 0.2 : 0) - (u < 0.2 ? 0.12 : 0)));
  for (const at of [0.3, 0.76]) {
    sprite.rect(left + 6, top + height * at, width - 18, 6, (x, y, u, v) => (v < 0.17 || v > 0.83 || u > 0.97 ? ramps.metal[0] : (x - left) % 9 === 0 && v > 0.4 ? ramps.metal[4] : tone(ramps.metal, 0.42 + (v < 0.4 ? 0.2 : 0))));
  }
  sprite.ellipse(left + width - 13, top + height * 0.55, 3, 3, (x, y, u, v) => tone(ramps.yellow, 0.5 - u * 0.3 - v * 0.4));
  board(sprite, [left + 1, top], [left + 1, top + height], 9, { seed: 95 });
  board(sprite, [left + width - 1, top], [left + width - 1, top + height], 9, { seed: 96, light: -0.08 });
  board(sprite, [left - 8, top - 1], [left + width + 8, top - 1], 12, { seed: 97, light: 0.06, nails: true });
}

/** Ivy that climbs along the points, thick at the start. */
function ivy(sprite, points, seed) {
  const next = random(seed);
  const path = smooth(points);
  sprite.stroke(points, 2, ramps.leaf[0]);
  const bunches = Array.from({ length: round(path.length / 7) }, (_, index) => {
    const along = index / (path.length / 7);
    const [x, y] = path[index * 7];
    const reach = 13 * (1 - along * 0.75);
    return { x: x + (next() - 0.5) * 2 * reach, y: y + (next() - 0.5) * 9, light: next(), size: 7.5 - along * 2.5, turn: next() * 6 };
  }).sort((a, b) => a.light - b.light);
  for (const { x, y, light, size, turn } of bunches) {
    const main = 2 + floor(light * 3);
    leafBunch(sprite, x, y, size, turn, [ramps.leaf[0], ramps.leaf[main - 1], ramps.leaf[main], ramps.leaf[main + 1]]);
  }
}

// ---------------------------------------------------------------- windmill
const HUB = [0, -318];

function windmill() {
  const sprite = new Sprite(270, 462);
  const [middle, ground] = [135, 442];
  const wear = noise(101);
  const wood = planks(103, 14, 420, { length: 74 });
  // Upper tower: planks that come closer together towards the top.
  const radiusAt = (down) => 67 + down * 25;
  roundWall(sprite, middle, 124, 282, radiusAt, 12, (x, y, around, down, curve, u) => {
    const shadow = y < 150 + wear(x / 8, 1) * 6 ? 0.22 : 0;
    return tone(ramps.beam, wood((Math.asin(u) / PI + 0.5) * 270, down) + curve - 0.07 - shadow + (wear(x / 20, y / 26) - 0.5) * 0.16);
  });
  for (const at of [176, 236]) hoop(sprite, middle, at, 10, radiusAt((at - 124) / 158) + 3, 12, 0);
  // Lower tower of stone.
  const wall = stones(107, 32, 23, 420, 220);
  roundWall(sprite, middle, 272, ground, (down) => 102 + down * down * 18, 15, (x, y, around, down, curve) => {
    const shadow = y < 312 + wear(x / 9, 4) * 6 + 14 * (1 - ((x - middle) / 105) ** 2) ? 0.2 : 0;
    const damp = down > 158 + wear(x / 10, 5) * 12 ? 0.1 : 0;
    return tone(ramps.stone, wall(around, down) + 0.06 + curve - shadow - damp + (wear(x / 24, y / 24) - 0.5) * 0.16);
  });
  gallery(sprite, middle, 262);
  slit(sprite, middle - 21, 186, 42, 50);
  archDoor(sprite, middle - 40, ground - 105, 80, 121);
  cap(sprite, middle);
  hubHouse(sprite, middle, ground + 15 + HUB[1]);
  sprite.outline(THING_LINE);
  ivy(sprite, [[238, ground + 4], [240, 410], [230, 378], [234, 340]], 113);
  grassRow(sprite, 14, 90, ground + 13, 25);
  grassRow(sprite, 184, 254, ground + 13, 26);
  return { name: 'windmill', sprite, foot: [middle, ground + 15], solid: [[-116, -84, 232, 86]], shadow: [[20, -34, 128, 52]], hub: HUB };
}

/** A wooden ring around a round wall. */
function hoop(sprite, middle, top, height, radius, sag, light) {
  const grain = noise(top);
  roundWall(sprite, middle, top, top + height, () => radius, sag, (x, y, around, down, curve) => {
    const line = down - sag;
    if (line < 0) return null;
    if (line < 1 || line > height - 1) return ramps.beam[0];
    return tone(ramps.beam, 0.5 + light + curve * 0.9 + (line < 2.2 ? 0.2 : line > height - 3 ? -0.12 : 0) + (grain(around / 14, line / 1.8) - 0.5) * 0.3);
  });
}

/** A walk around the tower: a floor on brackets with a railing in front. */
function gallery(sprite, middle, floorAt) {
  const [radius, sag] = [119, 20];
  const at = (u) => [middle + u * radius, floorAt + sqrt(1 - u * u) * sag];
  for (const u of [-0.9, -0.62, 0.62, 0.9]) board(sprite, [middle + u * (radius - 5), at(u)[1] + 8], [middle + u * 96, at(u)[1] + 42], 9, { seed: 120, light: u > 0 ? -0.2 : -0.04 });
  // The floor is seen from above as a flat band.
  const boards = planks(121, 17, 500);
  sprite.ellipse(middle, floorAt - 1, radius, sag + 3, (x, y, u, v) => {
    const inner = hypot((x - middle) / 88, (y - floorAt + 10) / 14);
    return v < 0 || inner < 1 ? null : tone(ramps.beam, boards((Math.atan2(v, u) / PI) * 380, inner * 60) + 0.1 - max(0, u) * 0.25 - (inner < 1.12 ? 0.25 : 0));
  });
  hoop(sprite, middle, floorAt + 1, 12, radius, sag, 0.06);
  const posts = [-0.985, -0.87, -0.64, -0.34, 0, 0.34, 0.64, 0.87, 0.985];
  const rail = (height, thick, light) => {
    const points = Array.from({ length: 25 }, (_, index) => at(-0.995 + (index / 24) * 1.99)).map(([x, y]) => [x, y - height]);
    sprite.stroke(points, thick, (x, y, along, across) => (abs(across) > 0.7 ? ramps.beam[0] : tone(ramps.beam, 0.66 + light - across * 0.25 - along * 0.26)));
  };
  rail(18, 5, -0.08);
  for (const u of posts) board(sprite, [at(u)[0], at(u)[1] - 37], [at(u)[0], at(u)[1] + 3], 8, { seed: 130, light: 0.1 - u * 0.12 });
  rail(34, 7, 0.06);
}

/** A door of planks in a round arch of stones. */
function archDoor(sprite, left, top, width, height) {
  const [middle, radius] = [left + width / 2, width / 2];
  const wear = noise(135);
  const arch = (x, y, grow) => {
    const [dx, dy] = [abs(x + 0.5 - middle), y + 0.5 - top - radius];
    return dy > 0 ? dx - radius - grow : hypot(dx, dy) - radius - grow;
  };
  const wood = planks(137, 11, 120, { uneven: 0.1 });
  sprite.rect(left - 14, top - 14, width + 28, height + 14, (x, y) => {
    const out = arch(x, y, 0);
    if (out > 13) return null;
    if (out < 0) {
      if (out > -1.5) return ramps.beam[0];
      return tone(ramps.beam, wood(x - left, y) - 0.02 - (out > -7 && (x < middle || y < top + radius) ? 0.2 : 0));
    }
    // Stones of the arch, cut towards its middle.
    const dy = y - top - radius;
    const place = dy > 0 ? dy / 19 + 0.5 : (Math.atan2(-dy, abs(x + 0.5 - middle)) * radius) / 17 + 40;
    const part = place - floor(place);
    if (out > 12 || out < 1 || part < 0.07) return ramps.stone[0];
    const own = wear(floor(place) * 5.3, x < middle ? 2 : 9);
    return tone(ramps.stone, 0.66 + (own - 0.5) * 0.24 - (x > middle ? 0.08 : 0) + (part > 0.82 || (out > 10 && y < top + radius) ? 0.14 : 0) - (part < 0.16 ? 0.12 : 0));
  });
  for (const at of [0.42, 0.8]) {
    sprite.rect(left + 3, top + height * at, width - 20, 7, (x, y, u, v) => (v < 0.15 || v > 0.85 || u > 0.98 ? ramps.metal[0] : (x - left) % 11 === 5 && v > 0.35 && v < 0.7 ? ramps.metal[4] : tone(ramps.metal, 0.4 + (v < 0.35 ? 0.2 : 0))));
  }
  sprite.ellipse(left + width - 14, top + height * 0.6, 4, 4, (x, y, u, v) => (hypot(u, v) < 0.45 ? ramps.beam[1] : tone(ramps.yellow, 0.5 - u * 0.3 - v * 0.4)));
}

/** The pointed red roof, which swings out a little at the eaves. */
function cap(sprite, middle) {
  const [peak, eave, radius] = [16, 128, 88];
  roundRoof(sprite, middle, peak, eave, 21, { wide: (down) => radius * (0.72 * down + 0.28 * down * down), slope: (down) => down * 128, tile: 17, row: 15, count: 17, seed: 141 });
  sprite.rect(middle - 2, peak - 6, 5, 12, (x, y, u) => tone(ramps.metal, 0.72 - u * 0.4));
  sprite.ellipse(middle + 0.5, peak - 9, 5.5, 5.5, (x, y, u, v) => tone(ramps.yellow, 0.6 - u * 0.4 - v * 0.4));
}

/** A small gable in the roof, from which the axle of the sails sticks out. */
function hubHouse(sprite, middle, hub) {
  const wood = planks(151, 10, 100);
  const [top, bottom] = [hub - 33, hub + 24];
  sprite.polygon([[middle, top], [middle + 30, hub - 6], [middle + 27, bottom], [middle - 27, bottom], [middle - 30, hub - 6]], (x, y) => tone(ramps.beam, wood(x - middle + 40, y) - 0.12 - (y < hub - 10 ? 0.12 : 0)));
  board(sprite, [middle - 30, bottom], [middle + 30, bottom], 9, { seed: 152 });
  for (const side of [1, -1]) board(sprite, [middle - side * 2, top - 5], [middle + side * 37, hub + 1], 11, { seed: 153, light: side > 0 ? -0.08 : 0.06, nails: true });
  sprite.ellipse(middle, hub, 13, 13, (x, y, u, v) => (hypot(u, v) > 0.86 ? ramps.metal[0] : tone(ramps.metal, 0.4 - u * 0.25 - v * 0.25)));
}

/** One picture of the turning sails. Every pixel looks up its place on a sail, so the lines stay clean at any angle. */
function sails(turn) {
  const size = 404;
  const sprite = new Sprite(size, size);
  const middle = size / 2;
  const folds = noise(161);
  const grain = noise(163);
  const [start, end, half] = [46, 196, 28];
  const cell = (end - start - 6) / 5;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [px, py] = [x + 0.5 - middle, y + 0.5 - middle];
      for (let arm = 0; arm < 4; arm += 1) {
        const angle = ((turn + arm * 90) * PI) / 180;
        const [dx, dy] = [cos(angle), sin(angle)];
        const along = px * dx + py * dy;
        const across = py * dx - px * dy;
        if (along < 0 || along > end) continue;
        // Light on the two long sides of a bar: positive on the side that faces the top left.
        const facing = (dy - dx) * 0.7071;
        const bar = (place, width) => {
          const edge = width / 2 - abs(place);
          if (edge < 1) return ramps.beam[0];
          const line = grain(place / 1.7 + 20, along / 13);
          return tone(ramps.beam, 0.56 + (edge < 2.1 ? sign(place) * facing * 0.24 : 0) + (line > 0.66 ? -0.14 : line < 0.3 ? 0.08 : 0));
        };
        const crossing = (along - start) % cell;
        const inSail = along > start && abs(across) < half;
        let color = null;
        if (abs(across) < 4.5) color = bar(across, 9);
        else if (inSail && abs(across) > half - 6) color = bar(across - sign(across) * (half - 3), 6);
        else if (inSail && (crossing < 6 || along > end - 6)) {
          const place = along > end - 6 ? along - end + 3 : crossing - 3;
          color = 3 - abs(place) < 1 ? ramps.beam[0] : tone(ramps.beam, 0.56 - (sign(place) * (dx + dy) * 0.7071) * 0.16);
        } else if (inSail) {
          // Cloth: bulging a little in every field, with a shadow from the bar at its light side.
          const [a, b] = [(crossing - 6) / (cell - 6) - 0.5, (abs(across) - 4.5) / (half - 10.5) - 0.5];
          const slope = -(a * (dx + dy) + b * sign(across) * (dx - dy)) * 0.7071;
          const fold = folds(across / 5 + 30, along / 16) - 0.5;
          const near = min(a + 0.5, 0.5 - a) * (cell - 6);
          color = tone(ramps.cream, 0.61 - slope * 0.42 + fold * 0.34 - (near < 1.5 ? 0.14 : 0));
        }
        if (color) sprite.set(x, y, color);
      }
    }
  }
  sprite.ellipse(middle, middle, 21, 21, (x, y, u, v) => {
    const reach = hypot(u, v);
    if (reach > 0.93) return ramps.beam[0];
    if (reach > 0.62) return tone(ramps.beam, 0.58 - (u + v) * 0.3);
    if (reach > 0.52) return ramps.metal[0];
    return tone(ramps.metal, 0.55 - (u + v) * 0.55);
  });
  // Bolts turn with the sails.
  for (let bolt = 0; bolt < 8; bolt += 1) {
    const angle = ((turn + 22.5 + bolt * 45) * PI) / 180;
    sprite.ellipse(middle + cos(angle) * 16, middle + sin(angle) * 16, 1.6, 1.6, ramps.metal[1]);
  }
  sprite.outline(THING_LINE);
  return sprite;
}

// ---------------------------------------------------------------- hay
/** A tied block of hay in a sprite of its own: the front, with the top as a lighter band above it. */
function hayBlock(width, height, band, seed, light = 0) {
  const sprite = new Sprite(width + 4, height + 6);
  const [left, top] = [2, 3];
  const edge = noise(seed);
  straw(sprite, [left, top, width, height], (x, y) => {
    const [a, b] = [x - left, y - top];
    const [toSide, toEnd] = [min(a, width - 1 - a), min(b, height - 1 - b)];
    const slant = b < band ? (band - b) * 0.35 : 0;
    if (toSide < slant + edge(y / 4, 2) * 1.6 || toEnd < edge(x / 5, 9) * 2 || toSide - slant + toEnd < 4) return null;
    if (b < band) return 0.88 + light - (a / width) * 0.14;
    if (b < band + 2) return 0.36;
    return 0.62 + light - (a / width) * 0.14 - ((b - band) / height) * 0.3 - (toSide < 4 ? (a > width / 2 ? 0.28 : 0.1) : 0);
  }, { seed, blade: 10, spread: 0.32, cover: 1.2 });
  for (const at of [0.24, 0.74]) {
    const x = left + width * at;
    sprite.stroke([[x + 1, top + 1], [x, top + band], [x, top + height - 2]], 3.4, (px, py, along, across) => (across > 0.35 ? ROPE[0] : tone(ROPE, 0.72 - along * 0.35)));
  }
  sprite.outline(HAY[0]);
  return sprite;
}

function hayBale() {
  const sprite = new Sprite(92, 68);
  sprite.draw(hayBlock(82, 55, 17, 201), 3, 4);
  sprite.outline(THING_LINE);
  return { name: 'hay-bale', sprite, foot: [46, 62], solid: [[-40, -18, 80, 20]], shadow: [[5, -7, 44, 13]] };
}

function hayStack() {
  const sprite = new Sprite(146, 132);
  const pile = [[3, 72, 66, 50, 14], [72, 73, 66, 49, 14], [11, 39, 60, 46, 13], [74, 38, 58, 47, 13], [38, 5, 66, 46, 14]];
  // Dark behind the gaps between the blocks.
  sprite.rect(64, 50, 16, 70, HAY[0]);
  pile.forEach(([x, y, width, height, band], index) => {
    const block = hayBlock(width, height, band, 210 + index * 7, [-0.02, -0.14, 0.04, -0.1, 0.06][index]);
    // A shadow on the block below.
    if (index > 1) shade(sprite, HAY, x + 4, y + height + 4, width - 4, 3, () => 2);
    sprite.draw(block, x, y);
  });
  sprite.outline(THING_LINE);
  return { name: 'hay-stack', sprite, foot: [73, 126], solid: [[-67, -26, 134, 28]], shadow: [[8, -10, 72, 18]] };
}

function hayRound() {
  const sprite = new Sprite(104, 96);
  const [middle, center, radiusX, radiusY, back] = [51, 55, 45, 34, 18];
  // The front is a flat end. The rest of the roll shows above it.
  const place = (x, y) => [(x + 0.5 - middle) / radiusX, (y + 0.5 - center) / radiusY];
  const spiral = (u, v) => (((hypot(u, v) * 3.9 - Math.atan2(v, u) / (2 * PI)) % 1) + 1) % 1;
  straw(sprite, [4, 0, 96, 94], (x, y) => {
    const [u, v] = place(x, y);
    if (hypot(u, v) <= 1) {
      const turn = spiral(u, v);
      return 0.58 - u * 0.1 - v * 0.14 + (turn < 0.26 ? -0.42 : turn < 0.55 ? 0.14 : 0) - (hypot(u, v) > 0.94 ? 0.3 : 0);
    }
    const u2 = u * 0.98;
    const edge = center - radiusY * sqrt(max(0, 1 - u2 * u2)) - back * (1 - abs(u) ** 6 * 0.5);
    return abs(u) > 1 || y > center + 4 || y < edge ? null : 0.88 - (u + 1) * 0.17;
  }, { seed: 221, blade: 7, spread: 0.22, cover: 1.7, lean: (x, y) => {
    const [u, v] = place(x, y);
    return Math.atan2(v * radiusY, u * radiusX) + PI / 2;
  } });
  // Twine around the roll.
  for (const push of [6, 11]) {
    sprite.stroke(Array.from({ length: 13 }, (_, index) => {
      const angle = PI * (1.06 + (index / 12) * 0.88);
      return [middle + cos(angle) * radiusX, center + sin(angle) * radiusY - push];
    }), 1.6, () => ROPE[1]);
  }
  sprite.outline(THING_LINE);
  return { name: 'hay-round', sprite, foot: [middle, 89], solid: [[-36, -24, 74, 26]], shadow: [[6, -8, 46, 15]] };
}

function hayHeap() {
  const sprite = new Sprite(124, 96);
  const [middle, ground] = [62, 90];
  const bumps = noise(231);
  const edge = (x) => {
    const u = (x - middle) / 55;
    return abs(u) >= 1 ? Infinity : ground - 74 * (1 - abs(u) ** 2.2) ** 0.72 + (bumps(x / 13, 5) - 0.5) * 11;
  };
  straw(sprite, [6, 4, 112, 87], (x, y) => {
    const top = edge(x);
    if (y < top || y > ground - ((x - middle) / 55) ** 4 * 3) return null;
    const u = (x - middle) / 55;
    const layer = bumps(x / 15 + 40 - u * 2, y / 9 + abs(u) * 3);
    return 0.82 - (u + 1) * 0.17 - ((y - 10) / 80) * 0.32 + (layer - 0.5) * 0.4;
  }, { seed: 233, blade: 13, spread: 0.55, cover: 1.4, lean: (x) => ((x - middle) / 55) * 1.15 });
  const next = random(235);
  for (let index = 0; index < 16; index += 1) {
    const x = middle + (next() - 0.5) * 108;
    const light = 0.5 + next() * 0.4;
    sprite.stroke([[x, ground - next() * 3], [x + (next() - 0.5) * 18, ground - next() * 7]], 1.3, () => tone(HAY, light));
  }
  sprite.outline(THING_LINE);
  return { name: 'hay-heap', sprite, foot: [middle, ground], solid: [[-46, -22, 92, 24]], shadow: [[5, -7, 58, 15]] };
}

// ---------------------------------------------------------------- things
/** A round thing such as a bucket, from its profile: half(t) is its half width from top (0) to bottom (1). paint(x, y, u, t) returns a colour. */
function turned(sprite, middle, top, bottom, half, sag, paint) {
  for (let y = floor(top); y <= bottom + sag; y += 1) {
    for (let x = floor(middle - 60); x <= middle + 60; x += 1) {
      let t = clamp((y + 0.5 - top) / (bottom - top), 0, 1);
      let u = 0;
      for (let step = 0; step < 4; step += 1) {
        u = (x + 0.5 - middle) / half(clamp(t, 0, 1));
        t = (y + 0.5 - top - sqrt(max(0, 1 - u * u)) * sag) / (bottom - top);
      }
      if (abs(u) > 1 || t < 0 || t > 1) continue;
      const color = paint(x, y, u, t);
      if (color) sprite.set(x, y, color);
    }
  }
}

/** Water seen from above, with ripples. */
const water = (seed) => {
  const waves = noise(seed);
  return (x, y, u, v) => tone(ramps.water, 0.5 + (waves(x / 9, y / 2.2) - 0.5) * 0.75 + (v < 0.25 ? -0.2 : 0));
};

function bucket() {
  const sprite = new Sprite(42, 46);
  const middle = 21;
  // The handle stands up behind the rim.
  sprite.stroke([[6, 17], [9, 7], [21, 3], [33, 7], [36, 17]], 2.6, (x, y, along, across) => tone(ramps.metal, 0.6 - across * 0.35));
  sprite.stroke([[16, 3.6], [21, 3], [26, 3.6]], 5, (x, y, along, across) => tone(ramps.beam, 0.6 - across * 0.4));
  const half = (t) => 17 - t * 4;
  turned(sprite, middle, 15, 37, half, 4, (x, y, u, t) => {
    const stave = ((Math.asin(u) / PI + 0.5) * 9) % 1;
    const hoopAt = t > 0.24 && t < 0.42 ? (t - 0.24) / 0.18 : t > 0.72 && t < 0.9 ? (t - 0.72) / 0.18 : -1;
    if (hoopAt >= 0) return hoopAt > 0.75 ? ramps.metal[0] : tone(ramps.metal, 0.5 + roundLight(u) * 1.2 + (hoopAt < 0.3 ? 0.15 : 0));
    return stave < 0.14 ? ramps.beam[0] : tone(ramps.beam, 0.56 + roundLight(u) * 1.2 + (stave < 0.36 ? 0.12 : 0));
  });
  sprite.ellipse(middle, 16, 17, 5.5, (x, y, u, v) => tone(ramps.beam, v > 0 ? 0.85 - u * 0.15 : 0.62));
  sprite.ellipse(middle, 16.5, 14, 3.8, ramps.beam[0]);
  sprite.ellipse(middle, 17.5, 13.4, 3, water(241));
  sprite.outline(THING_LINE);
  return { name: 'bucket', sprite, foot: [middle, 41], solid: [[-14, -10, 28, 11]], shadow: [[3, -4, 17, 7]] };
}

function milkCan() {
  const sprite = new Sprite(40, 56);
  const middle = 20;
  const steel = (add) => (x, y, u) => {
    const glint = u > -0.62 && u < -0.36 ? 0.24 : u > 0.72 ? 0.08 : 0;
    return tone(ramps.metal, 0.56 + add + roundLight(u) * 1.1 + glint);
  };
  for (const side of [-1, 1]) sprite.stroke([[middle + side * 9, 14], [middle + side * 15, 15], [middle + side * 15, 23], [middle + side * 11, 25]], 3, (x, y, along, across) => tone(ramps.metal, 0.45 - side * 0.12 - across * 0.25));
  const profile = smooth([[9, 0], [9, 7], [15.5, 15], [16, 24], [16, 37]]);
  const half = (t) => profile.find(([, y]) => y >= t * 37)?.[0] ?? 16;
  turned(sprite, middle, 12, 48, half, 4, (x, y, u, t) => {
    if ((t > 0.4 && t < 0.44) || (t > 0.86 && t < 0.9)) return ramps.metal[1];
    return steel(t > 0.44 && t < 0.49 ? 0.16 : t > 0.9 ? -0.08 : 0)(x, y, u);
  });
  turned(sprite, middle, 7, 12, () => 11, 3, (x, y, u, t) => (t > 0.8 ? ramps.metal[0] : steel(0.05)(x, y, u)));
  sprite.ellipse(middle, 7.5, 11, 4, (x, y, u, v) => tone(ramps.metal, 0.82 - u * 0.2 - v * 0.05));
  sprite.stroke([[16, 6.5], [17, 3], [23, 3], [24, 6.5]], 2.4, (x, y, along) => tone(ramps.metal, 0.5 - along * 0.25));
  sprite.outline(THING_LINE);
  return { name: 'milk-can', sprite, foot: [middle, 52], solid: [[-14, -10, 28, 11]], shadow: [[3, -4, 18, 7]] };
}

/** An open sack with a rolled edge, full of grain. */
function sack(sprite, middle, bottom, width, height, seed, mark = false) {
  const top = bottom - height;
  const folds = noise(seed);
  const profile = smooth([[0.58, 0], [0.56, 0.12], [0.76, 0.3], [0.95, 0.6], [1, 0.84], [0.93, 1]]);
  const half = (t) => (profile.find(([, at]) => at >= t)?.[0] ?? 0.84) * (width / 2);
  const mouth = width * 0.33;
  turned(sprite, middle, top + 8, bottom - 4, half, 4, (x, y, u, t) => {
    // Folds run from the neck down and fade out.
    const fold = (folds(u * 4 + 20, t * 1.6) - 0.5) * (1.05 - t * 0.6);
    const weave = (x + y * 2) % 5 === 0 ? -0.05 : 0;
    return tone(SACK, 0.6 + roundLight(u) * 1.05 + fold * 0.6 + weave - (t > 0.86 ? 0.14 : 0));
  });
  // Pleats where the cloth is gathered below the edge.
  for (const u of [-0.72, -0.38, -0.05, 0.3, 0.66]) {
    const long = 0.2 + folds(u * 9 + 30, 7) * 0.16;
    sprite.stroke([[middle + u * width * 0.27, top + 15], [middle + u * width * 0.34, top + 15 + height * long]], (t) => 2.6 - t * 1.8, (x, y, along) => SACK[along < 0.5 ? 1 : 2]);
  }
  // The rolled edge around the grain.
  sprite.ellipse(middle, top + 8, mouth + 6, 8.5, (x, y, u, v) => {
    const reach = hypot(u, v);
    if (reach > 0.88 && v > 0.1) return SACK[1];
    return tone(SACK, 0.8 - u * 0.2 - (v > 0.45 ? 0.16 : 0) + (folds(Math.atan2(v, u) * 3 + 50, 4) - 0.5) * 0.35);
  });
  const next = random(seed + 1);
  sprite.ellipse(middle, top + 7, mouth, 5, HAY[0]);
  for (let index = 0; index < 60; index += 1) {
    const [turn, reach] = [next() * 2 * PI, sqrt(next())];
    const [u, v] = [cos(turn) * reach, sin(turn) * reach];
    sprite.ellipse(middle + u * (mouth - 3), top + 6 - (1 - reach) * 3 + v * 3.4, 1.7, 1.3, tone(HAY, 0.62 - u * 0.15 + (next() - 0.5) * 0.5));
  }
  if (!mark) return;
  // An ear of wheat, painted on the cloth.
  const y = bottom - height * 0.34;
  sprite.stroke([[middle, y + 11], [middle, y - 7]], 1.6, () => SACK[0]);
  for (let index = 0; index < 4; index += 1) {
    for (const side of [-1, 1]) sprite.stroke([[middle, y + 3 - index * 4], [middle + side * 5, y - 2 - index * 4]], 2.4, () => SACK[index % 2 ? 1 : 0]);
  }
}

function grainSack() {
  const sprite = new Sprite(62, 68);
  sack(sprite, 31, 64, 53, 59, 251, true);
  sprite.outline(THING_LINE);
  return { name: 'grain-sack', sprite, foot: [31, 64], solid: [[-23, -14, 46, 15]], shadow: [[4, -5, 27, 9]] };
}

function grainSacks() {
  const sprite = new Sprite(100, 84);
  for (const [middle, bottom, width, height, seed, mark] of [[48, 66, 46, 60, 261, false], [25, 77, 45, 53, 263, false], [71, 78, 49, 54, 269, true]]) {
    const one = new Sprite(100, 84);
    sack(one, middle, bottom, width, height, seed, mark);
    one.outline(SACK[0]);
    sprite.draw(one, 0, 0);
  }
  sprite.outline(THING_LINE);
  return { name: 'grain-sacks', sprite, foot: [48, 78], solid: [[-42, -24, 88, 25]], shadow: [[5, -8, 48, 13]] };
}

function trough() {
  const sprite = new Sprite(134, 66);
  const [left, right] = [5, 129];
  sprite.rect(left + 6, 5, right - left - 12, 18, (x, y, u, v) => tone(ramps.beam, v < 0.35 ? 0.24 : 0.1));
  sprite.rect(left + 9, 12, right - left - 18, 12, water(271));
  board(sprite, [left + 3, 6], [right - 3, 6], 7, { seed: 272, light: 0.05 });
  for (const x of [left + 7, right - 7]) board(sprite, [x, 4], [x, 26], 10, { seed: 273, light: x > 60 ? -0.05 : 0.08 });
  sprite.rect(left + 3, 26, right - left - 6, 30, ramps.beam[1]);
  board(sprite, [left + 3, 52], [right - 3, 52], 12, { seed: 275, light: -0.14 });
  board(sprite, [left + 3, 41], [right - 3, 41], 13, { seed: 274, light: -0.05 });
  board(sprite, [left, 28], [right, 28], 11, { seed: 276, light: 0.12, nails: true });
  for (const x of [left + 15, right - 15]) {
    sprite.rect(x - 5, 24, 10, 34, (px, y, u) => (u < 0.1 || u > 0.9 ? ramps.metal[0] : (y - 24) % 11 === 5 && abs(u - 0.5) < 0.12 ? ramps.metal[5] : tone(ramps.metal, 0.5 - u * 0.25 - (y - 24) / 160)));
    board(sprite, [x, 54], [x, 63], 13, { seed: 277, light: -0.1 });
  }
  sprite.outline(THING_LINE);
  return { name: 'trough', sprite, foot: [67, 62], solid: [[-60, -24, 120, 25]], shadow: [[6, -7, 64, 13]] };
}

/** A wooden wheel with spokes and an iron tyre. */
function wheel(sprite, middle, center, radius, spokes, turn = 0.2) {
  for (let index = 0; index < spokes; index += 1) {
    const angle = turn + (index * 2 * PI) / spokes;
    board(sprite, [middle, center], [middle + cos(angle) * (radius - 3), center + sin(angle) * (radius - 3)], 4.4, { seed: 281 + index, light: 0.05 });
  }
  sprite.ellipse(middle, center, radius, radius, (x, y, u, v) => {
    const inner = (1 - hypot(u, v)) * radius;
    if (inner > 7.5) return null;
    if (inner < 2) return tone(ramps.metal, 0.4 - (u + v) * 0.25);
    if (inner < 2.8 || inner > 6.6) return ramps.beam[0];
    return tone(ramps.beam, 0.6 - (u + v) * 0.2 + (inner < 4 ? 0.08 : 0));
  });
  const hub = radius * 0.24;
  sprite.ellipse(middle, center, hub + 1, hub + 1, ramps.beam[0]);
  sprite.ellipse(middle, center, hub, hub, (x, y, u, v) => (hypot(u, v) < 0.4 ? ramps.metal[1] : tone(ramps.beam, 0.66 - (u + v) * 0.25)));
}

function cart() {
  const sprite = new Sprite(186, 130);
  const [left, right] = [28, 162];
  const bumps = noise(291);
  const middle = (left + right) / 2;
  // Hay first: the box stands in front of it.
  straw(sprite, [left - 6, 2, right - left + 12, 70], (x, y) => {
    const u = (x - middle) / ((right - left) / 2 + 4);
    if (abs(u) >= 1 || y > 68 || (y > 46 && (x < left || x > right))) return null;
    const top = 62 - 56 * (1 - abs(u) ** 2.6) ** 0.7 + (bumps(x / 10, 1) - 0.5) * 9;
    if (y < top) return null;
    return 0.84 - (u + 1) * 0.15 - (y / 70) * 0.3 + (bumps(x / 15 + 30, y / 9) - 0.5) * 0.4;
  }, { seed: 293, blade: 13, spread: 0.55, cover: 1.4, lean: (x) => ((x - middle) / 70) * 0.9 });
  board(sprite, [left + 4, 80], [4, 112], 8, { seed: 294, light: -0.08 });
  sprite.rect(left + 6, 86, right - left - 12, 12, ramps.beam[0]);
  board(sprite, [left, 90], [right, 90], 9, { seed: 295, light: -0.18 });
  board(sprite, [left, 80], [right, 80], 14, { seed: 296, light: -0.06 });
  board(sprite, [left, 67], [right, 67], 14, { seed: 297, light: 0.02 });
  board(sprite, [left - 3, 48], [right + 3, 48], 8, { seed: 298, light: 0.1 });
  for (const x of [left + 5, left + 46, right - 46, right - 5]) board(sprite, [x, 40], [x, 90], 9, { seed: 299, light: x > middle ? -0.03 : 0.08, nails: true });
  for (const x of [left + 26, right - 26]) wheel(sprite, x, 96, 27, 8);
  // Some straw hangs over the side.
  const next = random(301);
  for (let index = 0; index < 46; index += 1) {
    const x = left + 12 + next() * (right - left - 24);
    const light = 0.45 + next() * 0.45;
    sprite.stroke([[x, 44 + next() * 4], [x + (next() - 0.5) * 9, 52 + next() * 9]], 1.5, () => tone(HAY, light));
  }
  sprite.outline(THING_LINE);
  return { name: 'cart', sprite, foot: [middle, 123], solid: [[-68, -26, 136, 28]], shadow: [[2, -9, 80, 16]] };
}

function wheelbarrow() {
  const sprite = new Sprite(130, 86);
  board(sprite, [90, 40], [97, 79], 8, { seed: 311, light: -0.16 });
  // A load of earth.
  const bumps = noise(313);
  straw(sprite, [28, 2, 74, 34], (x, y) => {
    const u = (x - 65) / 36;
    const top = 28 - 21 * (1 - abs(u) ** 2.2) + (bumps(x / 6, 1) - 0.5) * 7;
    return abs(u) >= 1 || y < top ? null : 0.72 - u * 0.16 - y / 80 + (bumps(x / 7 + 20, y / 5) - 0.5) * 0.6;
  }, { seed: 315, blade: 4, spread: 1.4, ramp: ramps.soil, fray: 0 });
  const tray = [[25, 26], [106, 26], [92, 57], [42, 57]];
  const wood = planks(317, 11, 80);
  sprite.polygon(tray, (x, y, u) => tone(ramps.beam, wood(y - 22, x) + 0.05 - u * 0.12));
  board(sprite, [44, 58], [94, 58], 7, { seed: 318, light: -0.12 });
  board(sprite, [27, 28], [43, 57], 8, { seed: 319, light: 0.08 });
  board(sprite, [104, 28], [91, 57], 8, { seed: 320, light: -0.1 });
  board(sprite, [22, 27], [109, 27], 8, { seed: 321, light: 0.12, nails: true });
  board(sprite, [22, 64], [122, 42], 7, { seed: 322, light: 0.02 });
  board(sprite, [110, 45], [126, 41], 9, { ramp: ROPE, seed: 323, light: -0.05 });
  wheel(sprite, 23, 62, 18, 6, 0.4);
  board(sprite, [84, 52], [88, 81], 8, { seed: 324, light: 0.04 });
  sprite.outline(THING_LINE);
  return { name: 'wheelbarrow', sprite, foot: [62, 81], solid: [[-50, -16, 94, 18]], shadow: [[4, -6, 54, 11]] };
}

function toolRack() {
  const sprite = new Sprite(122, 126);
  const steel = (light) => (x, y, along, across) => tone(ramps.metal, light - across * 0.3);
  board(sprite, [6, 116], [116, 116], 10, { seed: 331, light: -0.1 });
  board(sprite, [8, 84], [114, 84], 9, { seed: 332, light: -0.08 });
  board(sprite, [8, 48], [114, 48], 10, { seed: 333, light: 0.02 });
  for (const x of [12, 110]) {
    board(sprite, [x, 24], [x, 122], 12, { seed: 334 + x, light: x > 60 ? -0.05 : 0.06 });
    sprite.ellipse(x, 23, 8, 5, (px, y, u, v) => tone(ramps.beam, 0.72 - u * 0.2 - v * 0.2));
  }
  const handle = (top, bottom, seed) => board(sprite, top, bottom, 6, { ramp: SACK, seed, light: 0.02 });
  // Pitchfork.
  handle([30, 36], [29, 112], 341);
  for (const x of [-8, 0, 8]) sprite.stroke([[30, 35], [30 + x, 29], [30 + x, 18], [30 + x * 0.9, 5]], 3, steel(0.62));
  // Rake.
  handle([51, 12], [52, 112], 342);
  for (const x of [42.5, 48, 54, 59.5]) board(sprite, [x, 12], [x, 24], 3.6, { ramp: SACK, rim: null, light: -0.12 });
  board(sprite, [39, 10], [63, 10], 8, { ramp: SACK, seed: 343, light: 0.04 });
  // Shovel.
  handle([73, 34], [72, 112], 344);
  sprite.polygon([[73, 1], [78, 6], [81, 14], [81, 29], [77, 34], [69, 34], [65, 29], [65, 14], [68, 6]], (x, y, u, v) => tone(ramps.metal, 0.66 - u * 0.25 + (abs(u - 0.5) < 0.07 && v > 0.35 ? -0.24 : 0) + (u < 0.18 || v < 0.1 ? 0.2 : 0) - (v > 0.92 ? 0.25 : 0)));
  // Hoe.
  handle([94, 20], [93, 112], 345);
  sprite.stroke([[94, 28], [94, 12]], 5, steel(0.45));
  sprite.polygon([[87, 9], [101, 9], [104, 23], [84, 23]], (x, y, u, v) => tone(ramps.metal, 0.62 - u * 0.2 + (v > 0.8 ? 0.22 : v < 0.12 ? 0.12 : 0)));
  // Pegs hold the handles.
  for (const x of [22, 40, 43, 61, 64, 82, 85, 102]) board(sprite, [x, 43], [x, 53], 4, { rim: null, light: 0.12 });
  sprite.outline(THING_LINE);
  tuft(sprite, 12, 124, { seed: 351, height: 9 });
  tuft(sprite, 108, 124, { seed: 352, height: 10 });
  return { name: 'tool-rack', sprite, foot: [61, 122], solid: [[-55, -12, 110, 13]], shadow: [[7, -5, 58, 9]] };
}

const items = [
  barn(), silo(), windmill(),
  { name: 'windmill-sails', frames: Array.from({ length: 8 }, (_, frameAt) => sails(45 + frameAt * 11.25)), rate: 6, foot: [202, 202] },
  hayRound(), hayBale(), hayStack(), hayHeap(),
  trough(), wheelbarrow(), cart(), toolRack(), milkCan(), bucket(), grainSack(), grainSacks(),
];
saveGroup('farm', items);
export default items;
