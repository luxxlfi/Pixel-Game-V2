/** Crops, fences, scarecrows and the market. Draws assets/world/garden.png and garden.json. */
import { NATURE_LINE, Sprite, THING_LINE, bark, leafBunch, noise, ramps, random, tone, tuft } from './kit.mjs';
import { saveGroup } from './atlas.mjs';

const cabbageLeaf = ['#1d4238', '#34694c', '#54905a', '#83b56f', '#b4d68f', '#e2f0bd'];
const lettuceLeaf = ['#2a4a20', '#467828', '#689f34', '#90c145', '#bbdc64', '#e2f297'];
const straw = ['#68421a', '#946321', '#bf8b30', '#dfb14a', '#f3d26e', '#fceba2'];
const wicker = ['#4a2a1a', '#744822', '#9c6a30', '#bf8b45', '#dbb063', '#f0d18c'];
const burlap = ['#5b3f28', '#86643f', '#b08c5b', '#cfad77', '#e6cb98', '#f4e2ba'];
const crust = ['#582c16', '#874c20', '#b57434', '#d89a50', '#edc17b', '#fae3b2'];
const beetRoot = ['#380f2a', '#621b43', '#902c5f', '#b9487b', '#da7c9f', '#f2b4c8'];
const denim = ['#1d2b45', '#2c4468', '#41618a', '#5d80a6', '#86a5c1', '#b4cbdb'];
const eggplant = ['#1f1430', '#352049', '#4f3168', '#6e4a88', '#9673aa', '#c4a8cd'];
const { PI, sin, cos, abs, min, max, floor, round, hypot, sqrt } = Math;

// ---------------------------------------------------------------- tools

/** Draws a part on its own layer, so that it gets a line around it in a dark tone of its own material. */
export function piece(sprite, line, draw) {
  const part = new Sprite(sprite.width, sprite.height);
  draw(part);
  part.outline(line);
  sprite.draw(part, 0, 0);
}

/** A sawn board: grain along its longer side, a light upper and left edge, slightly worn corners. */
export function board(sprite, x, y, width, height, { ramp = ramps.beam, seed = 1, base = 0.5, line = ramp[0], nails = false } = {}) {
  const upright = height > width;
  const grain = noise(seed);
  const [last, low] = [width - 1, height - 1];
  piece(sprite, line, (part) => {
    part.rect(x, y, width, height, (px, py) => {
      const [i, j] = [px - round(x), py - round(y)];
      if ((i === 0 || i === last) && (j === 0 || j === low) && min(width, height) > 3) return null;
      const [along, across] = upright ? [j, i] : [i, j];
      let light = base + (grain(across / 1.7 + 9, along / 11) - 0.5) * 0.55;
      if (j === 0 || i === 0) light = base + 0.24;
      if (j === low || i === last) light = base - 0.26;
      return tone(ramp, light);
    });
    if (nails) {
      const spots = upright ? [[width / 2, 3], [width / 2, height - 4]] : [[3, height / 2], [width - 4, height / 2]];
      for (const [i, j] of spots) part.set(round(x + i), round(y + j), ramp[0]);
    }
  });
}

/** Something round, such as a fruit. */
export function ball(sprite, x, y, radiusX, radiusY, ramp, { line = ramp[0], shine = true, base = 0.56 } = {}) {
  piece(sprite, line, (part) => {
    part.ellipse(x, y, radiusX, radiusY, (px, py, u, v) => {
      if (shine && hypot(u + 0.42, v + 0.46) < 0.2) return ramp.at(-1);
      return tone(ramp, min(0.82, max(0.18, base - 0.27 * u - 0.34 * v)));
    });
  });
}

/** One leaf from its stem to its tip. main: number of the tone in the ramp. bend: how far the tip turns away. */
export function leaf(sprite, x, y, angle, length, width, { ramp = ramps.leaf, main = 3, bend = 0, vein = ramp[min(ramp.length - 1, main + 2)], line = ramp[0] } = {}) {
  const at = (reach, turn) => [x + cos(angle + turn) * length * reach, y + sin(angle + turn) * length * reach];
  const points = [[x, y], at(0.5, 0), at(1, bend)];
  const lit = sin(angle) > cos(angle) ? 1 : -1;
  piece(sprite, line, (part) => {
    part.stroke(points, (t) => 1.4 + (width - 1.4) * sin(PI * min(1, t ** 0.75 * 0.93 + 0.05)), (px, py, along, across) => {
      if (abs(across) * width < 1.3 && along < 0.86) return vein;
      const rib = (along * length + abs(across) * width * 0.5) % 5 < 1.2;
      return ramp[max(0, min(ramp.length - 1, main + (across * lit > 0 ? 1 : 0) - (rib && width > 6 ? 1 : 0)))];
    });
  });
}

/** The feathery green of a carrot: a stem with pairs of small leaves that get shorter towards the tip. */
function frond(sprite, x, y, angle, length, main, { ramp = ramps.leaf, bend = 0 } = {}) {
  const tip = [x + cos(angle + bend) * length, y + sin(angle + bend) * length];
  const middle = [x + cos(angle) * length * 0.5, y + sin(angle) * length * 0.5];
  piece(sprite, ramp[1], (part) => {
    part.stroke([[x, y], middle, tip], 1.6, ramp[main]);
    for (let pairs = 0; pairs < 4; pairs += 1) {
      const t = 0.38 + pairs * 0.18;
      const [px, py] = [x + (tip[0] - x) * t, y + (tip[1] - y) * t];
      const reach = (1.05 - t) * length * 0.28 + 1.8;
      for (const side of [-1, 1]) {
        const turn = angle + bend * t + side * 0.95;
        part.stroke([[px, py], [px + cos(turn) * reach, py + sin(turn) * reach]], 2.2, ramp[min(ramp.length - 1, main + (cos(turn - PI * 1.25) > 0.2 ? 2 : 1))]);
      }
    }
    part.stroke([middle, tip], 1.6, ramp[min(ramp.length - 1, main + 2)]);
  });
}

// ---------------------------------------------------------------- vegetables, fruit and bread

/** The small green star on a tomato. */
function calyx(sprite, x, y) {
  for (const [dx, dy, shade] of [[0, -1, 4], [0, 0, 2], [-1, 0, 4], [1, 0, 3], [-2, 1, 3], [2, 1, 2], [0, 1, 3]]) sprite.set(round(x) + dx, round(y) + dy, ramps.leaf[shade]);
}

function tomato(sprite, x, y, radius = 6) {
  ball(sprite, x, y, radius, radius * 0.9, ramps.red);
  calyx(sprite, x, y - radius * 0.62);
}

export function apple(sprite, x, y, radius = 6, ramp = ramps.red) {
  ball(sprite, x, y, radius, radius * 0.95, ramp);
  sprite.set(round(x), round(y - radius * 0.75), ramp[0]);
  sprite.set(round(x), round(y - radius * 0.75) - 1, ramps.bark[1]);
  sprite.set(round(x) + 1, round(y - radius * 0.75) - 2, ramps.bark[1]);
}

export function orange(sprite, x, y, radius = 6) {
  ball(sprite, x, y, radius, radius * 0.95, ramps.orange);
  sprite.set(round(x), round(y - radius * 0.5), ramps.leaf[2]);
}

function lemon(sprite, x, y, radius = 6) {
  piece(sprite, ramps.yellow[0], (part) => {
    part.ellipse(x, y, radius, radius * 0.75, (px, py, u, v) => (hypot(u + 0.35, v + 0.4) < 0.22 ? ramps.yellow[5] : tone(ramps.yellow, 0.62 - 0.2 * u - 0.3 * v)));
    part.rect(x + radius - 1, y - 1, 2, 2, ramps.yellow[2]);
  });
}

const potato = (sprite, x, y, radius = 6) => ball(sprite, x, y, radius * 1.1, radius * 0.82, burlap, { base: 0.42, shine: false });

/** A head of cabbage or lettuce: a ball of leaves, wrapped by two outer ones. */
function cabbage(sprite, x, y, radius = 8, ramp = cabbageLeaf) {
  ball(sprite, x, y, radius, radius * 0.92, ramp, { base: 0.6, shine: false });
  const vein = (points, width, color) => sprite.stroke(points.map(([u, v]) => [x + u * radius, y + v * radius]), width, color);
  vein([[-0.1, -0.86], [0.42, -0.3], [0.5, 0.3], [0.2, 0.82]], 1, ramp[1]);
  vein([[-0.02, -0.8], [-0.5, -0.2], [-0.42, 0.62]], 1, ramp[2]);
  vein([[0.02, 0.8], [0, 0.1], [-0.12, -0.5]], 1, ramp[5]);
  vein([[0, 0.3], [-0.34, -0.12]], 1, ramp[5]);
  vein([[0, 0.24], [0.3, -0.14]], 1, ramp[5]);
}

/** A pumpkin made of ribs, the outer ones at the back. */
export function pumpkin(sprite, x, y, radiusX, radiusY, ramp = ramps.orange) {
  for (const place of [-0.72, 0.72, -0.4, 0.4, 0]) {
    piece(sprite, ramp[place ? 0 : 1], (part) => {
      part.ellipse(x + place * radiusX, y + abs(place) * -radiusY * 0.04, radiusX * 0.34, radiusY * (1 - abs(place) * 0.12), (px, py, u, v) => {
        if (place < 0.3 && hypot((u + 0.3) * 1.6, v + 0.45) < 0.3) return ramp[5];
        return tone(ramp, min(0.8, max(0.18, 0.56 - place * 0.24 - 0.16 * u - 0.32 * v)));
      });
    });
  }
  piece(sprite, ramps.leaf[0], (part) => {
    part.stroke([[x, y - radiusY * 0.78], [x + 1, y - radiusY * 1.1], [x + 3, y - radiusY * 1.28]], (t) => 4.2 - t * 1.2, (px, py, along, across) => ramps.leaf[across < 0 ? 5 : 3]);
  });
}

/** The root of a carrot, from its thick end towards the tip. */
export function carrot(sprite, x, y, angle, length, width) {
  piece(sprite, ramps.orange[0], (part) => {
    part.stroke([[x, y], [x + cos(angle) * length, y + sin(angle) * length]], (t) => width * (1 - t * 0.72), (px, py, along, across) => {
      const ring = floor(along * length) % 5 === 4 && across > -0.3;
      return tone(ramps.orange, 0.56 - across * 0.24 * (sin(angle) > cos(angle) ? -1 : 1) - (ring ? 0.2 : 0));
    });
  });
}

/** A corn cob with rows of kernels between two husk leaves. */
export function cob(sprite, x, y, angle, length, width) {
  const kernels = ramps.yellow;
  piece(sprite, kernels[0], (part) => {
    part.stroke([[x, y], [x + cos(angle) * length, y + sin(angle) * length]], (t) => width * (1 - t ** 3 * 0.55), (px, py, along, across) => {
      const gap = floor(along * length) % 3 === 2;
      return kernels[gap ? 2 : across < 0.1 ? (floor((across + 1) * 3) % 2 ? 5 : 4) : 3];
    });
  });
  const root = [x - cos(angle) * 3, y - sin(angle) * 3];
  for (const [turn, reach, main] of [[-0.42, 0.9, 4], [0.42, 0.85, 3], [0, 0.6, 4]]) leaf(sprite, ...root, angle + turn, length * reach, width * 0.66, { main });
}

export function loaf(sprite, x, y, width, height) {
  piece(sprite, crust[0], (part) => {
    part.rect(x - width / 2, y - height / 2, width, height, (px, py, u, v) => {
      if (abs(u * 2 - 1) ** 3 + abs(v * 2 - 1) ** 3 > 1) return null;
      const cut = (u * width + v * height * 0.6) % 7;
      if (v < 0.62 && v > 0.14 && cut < 2) return crust[5];
      if (v < 0.62 && v > 0.14 && cut < 3) return crust[1];
      return tone(crust, 0.72 - v * 0.42 - u * 0.12);
    });
  });
}

export function baguette(sprite, x, y, angle, length, width = 7) {
  piece(sprite, crust[0], (part) => {
    part.stroke([[x, y], [x + cos(angle) * length, y + sin(angle) * length]], (t) => width * (0.55 + 0.45 * sin(PI * (t * 0.8 + 0.1))), (px, py, along, across) => {
      const cut = floor(along * length + across * 2.5 + 20) % 7;
      if (abs(across) < 0.62 && cut < 2) return crust[5];
      return tone(crust, 0.52 - across * 0.24 * (sin(angle) > cos(angle) ? -1 : 1) - (cut === 2 ? 0.16 : 0));
    });
  });
}

const bun = (sprite, x, y, radius = 7) => {
  ball(sprite, x, y, radius, radius * 0.78, crust, { base: 0.6 });
  sprite.stroke([[x - radius * 0.4, y - 1], [x, y - radius * 0.32], [x + radius * 0.45, y]], 1.2, crust[1]);
};

export function grapes(sprite, x, y, ramp = ramps.purple) {
  for (const [dx, dy] of [[-6, 0], [6, 0], [-3, -1], [3, -1], [0, 0], [-4, 4], [4, 4], [0, 4], [-2, 8], [2, 8], [0, 11]]) ball(sprite, x + dx, y + dy, 2.8, 2.8, ramp, { base: 0.5 });
  sprite.stroke([[x, y - 3], [x + 1, y - 7]], 1.4, ramps.bark[2]);
}

// ---------------------------------------------------------------- baskets, crates, sacks

/** The woven side of a basket: short bows of willow that go over and under in turn. */
function weave(cx, width, top) {
  return (x, y) => {
    const u = (x - cx) / (width / 2);
    // The rows sag in the middle, because the basket is round.
    const depth = y - top - sqrt(max(0, 1 - u * u)) * 5;
    const row = floor(depth / 5);
    const around = (Math.asin(max(-1, min(1, u))) / PI + 0.5) * 9 + (row & 1) * 0.5;
    const [i, j] = [(around % 1 + 1) % 1, ((depth % 5) + 5) % 5];
    if (j >= 4 || i < 0.1) return wicker[u > 0.4 ? 0 : 1];
    return tone(wicker, 0.72 - j * 0.09 - abs(i - 0.45) * 0.24 - u * 0.2);
  };
}

/** A round basket. x: middle, y: height of the rim, fill(sprite) puts things in it. */
export function basket(sprite, x, y, width, height, fill = null) {
  const [half, lip] = [width / 2, max(4, width * 0.1)];
  const rim = (from, to, shade) => {
    piece(sprite, wicker[0], (part) => {
      const points = Array.from({ length: 15 }, (_, index) => {
        const turn = from + ((to - from) * index) / 14;
        return [x + cos(turn) * (half - 2), y + sin(turn) * lip];
      });
      part.stroke(points, 4.6, (px, py, along, across) => wicker[max(0, min(5, shade + (across * (to > PI ? -1 : 1) > 0.25 ? -1 : 0) + (floor(along * width * 0.42 + across) % 3 === 0 ? -1 : 1)))]);
    });
  };
  piece(sprite, wicker[0], (part) => part.ellipse(x, y, half - 1, lip, wicker[0]));
  rim(PI, 2 * PI, 2);
  fill?.(sprite);
  piece(sprite, wicker[0], (part) => {
    const curve = Array.from({ length: 13 }, (_, index) => {
      const turn = (index / 12) * PI;
      return [x + cos(turn) * (half * 0.8), y + height - 5 + sin(turn) * 5];
    });
    const front = Array.from({ length: 13 }, (_, index) => {
      const turn = PI - (index / 12) * PI;
      return [x + cos(turn) * (half - 1), y + sin(turn) * lip];
    });
    part.polygon([...front, ...curve], weave(x, width, y));
  });
  rim(PI, 0, 3);
}

/** A crate that is seen a little from above: things in rows, then the front board. things(sprite, x, y, number) draws one of them. */
export function crate(sprite, x, y, width, { depth = 20, front = 11, seed = 1, columns = 4, rows = 2, ramp = ramps.plank, things, tag = false }) {
  piece(sprite, ramp[0], (part) => part.rect(x, y, width, depth + front - 2, (px, py, u) => ramp[u < 0.05 || u > 0.95 ? 2 : 0]));
  const next = random(seed);
  let number = 0;
  for (let row = 0; row < rows; row += 1) {
    const [count, step] = [columns - ((row + 1) & 1 && columns > 2 ? 1 : 0), (width - 6) / columns];
    for (let column = 0; column < count; column += 1) {
      things(sprite, x + width / 2 + (column - (count - 1) / 2) * step + next() - 0.5, y + 4 + (row * (depth - 8)) / max(1, rows - 1) + next() * 1.6 - 0.8, number);
      number += 1;
    }
  }
  board(sprite, x, y + depth, width, front, { ramp, seed, base: 0.56 });
  sprite.rect(x + 1, y + depth + floor(front / 2), width - 2, 1, ramp[1]);
  for (const nail of [2, width - 3]) for (const row of [2, front - 3]) sprite.set(round(x + nail), round(y + depth + row), ramp[0]);
  if (tag) priceTag(sprite, x + width / 2 - 6, y + depth + 1, tag);
}

/** A small card with a scribble on it. */
export function priceTag(sprite, x, y, ramp) {
  piece(sprite, ramps.cream[0], (part) => part.rect(x, y, 12, 8, (px, py, u, v) => ramps.cream[v > 0.85 ? 3 : 5]));
  sprite.rect(x + 2, y + 2, 3, 3, ramp[3]);
  sprite.rect(x + 6, y + 2, 4, 1, ramps.bark[2]);
  sprite.rect(x + 6, y + 4, 3, 1, ramps.bark[2]);
}

/** An open sack with its edge rolled down. */
export function sack(sprite, x, y, width, height, things) {
  const half = width / 2;
  const folds = noise(floor(x));
  piece(sprite, burlap[0], (part) => {
    part.polygon([[x - half * 0.8, y + 4], [x + half * 0.8, y + 4], [x + half, y + height * 0.6], [x + half * 0.88, y + height], [x - half * 0.88, y + height], [x - half, y + height * 0.6]], (px, py, u, v) => {
      const thread = (px + py) % 4 === 0 ? 0.08 : 0;
      return tone(burlap, 0.74 - u * 0.42 - v * 0.16 + (folds(px / 5, py / 14) - 0.5) * 0.4 - thread);
    });
  });
  piece(sprite, burlap[0], (part) => part.ellipse(x, y + 3, half * 0.82, 5, burlap[0]));
  things(sprite);
  piece(sprite, burlap[0], (part) => {
    part.stroke([[x - half * 0.86, y + 3], [x - half * 0.4, y + 7], [x + half * 0.4, y + 7], [x + half * 0.86, y + 3]], 5, (px, py, along, across) => tone(burlap, 0.78 - along * 0.3 - (across + 1) * 0.12));
  });
}

// ---------------------------------------------------------------- crops

const crop = (name, sprite, radius) => ({ name, sprite, foot: [sprite.width / 2, sprite.height - 1], shadow: [[3, -2, radius, max(4, radius * 0.36)]] });

function carrotPlant(seed) {
  const sprite = new Sprite(50, 46);
  const next = random(seed);
  const lean = seed % 2 ? 0.1 : -0.12;
  for (const [turn, length, main] of [[-0.75, 22, 1], [0.8, 21, 1], [0.08, 28, 1], [-1.2, 16, 2], [1.22, 15, 2], [-0.34, 25, 3], [0.48, 23, 3]]) {
    frond(sprite, 24, 36, -PI / 2 + turn + lean + (next() - 0.5) * 0.22, length + next() * 3, main, { bend: turn * 0.28 });
  }
  piece(sprite, ramps.orange[0], (part) => {
    part.ellipse(24, 40, 8, 6.5, (x, y, u, v) => {
      if (y > 43) return null;
      if ((y === 40 && u > -0.1) || (y === 42 && u < 0.2 && u > -0.5)) return ramps.orange[1];
      return u + v < -0.75 ? ramps.orange[5] : tone(ramps.orange, 0.62 - 0.3 * u - 0.14 * v);
    });
  });
  for (const [dx, shade] of [[-3, 4], [-1, 5], [0, 3], [1, 5], [3, 2]]) sprite.stroke([[24 + dx * 0.6, 36], [24 + dx, 31]], 1.4, ramps.leaf[shade]);
  return sprite;
}

function cabbagePlant(seed) {
  const sprite = new Sprite(48, 40);
  const next = random(seed);
  const turn = seed % 2 ? 0.16 : -0.2;
  const outer = (angle, length, width, main) => leaf(sprite, 24 + cos(angle) * 4, 22 + sin(angle) * 3, angle + turn, length + next() * 2 - 1, width, { ramp: cabbageLeaf, main });
  for (const [angle, length, width, main] of [[-2.2, 16, 15, 1], [-0.95, 16, 15, 1], [-1.57, 15, 16, 2], [-2.75, 17, 15, 2], [-0.38, 17, 15, 1], [2.8, 17, 14, 2], [0.36, 17, 14, 1]]) outer(angle, length, width, main);
  for (const [angle, length, width, main] of [[2.2, 13, 14, 2], [0.95, 13, 14, 2], [1.57, 13, 15, 2]]) outer(angle, length, width, main);
  cabbage(sprite, 24, 20, 11.5);
  return sprite;
}

function lettucePlant(seed) {
  const sprite = new Sprite(42, 34);
  const next = random(seed);
  // Curly leaves: a fan of short strokes with a light, wavy edge. The outer ones lie at the back.
  const curly = (angle, reach, main) => {
    piece(sprite, lettuceLeaf[0], (part) => {
      const [x, y] = [21 + cos(angle) * reach, 19 + sin(angle) * reach * 0.72];
      part.stroke([[21, 21], [x, y]], (t) => 3 + t * 7, (px, py, along, across) => lettuceLeaf[abs(across) < 0.2 ? main + 2 : main]);
      for (let lobe = -2; lobe <= 2; lobe += 1) {
        const turn = angle + lobe * 0.62;
        part.ellipse(x + cos(turn) * 4.6, y + sin(turn) * 3.8, 3, 2.7, (px, py, u, v) => lettuceLeaf[min(5, main + (u + v < 0 ? 2 : u + v < 0.7 ? 1 : 0))]);
      }
    });
  };
  const start = seed * 0.45;
  for (let index = 0; index < 8; index += 1) curly(start + PI + (index * PI * 2) / 8, 12.5 + next() * 1.5, sin(start + PI + (index * PI * 2) / 8) > 0.2 ? 2 : 1);
  for (let index = 0; index < 5; index += 1) curly(start + PI * 0.8 + (index * PI * 2) / 5, 6.5, 2);
  curly(-2.2, 2.4, 3);
  curly(0.6, 1.8, 3);
  return sprite;
}

function tomatoPlant(seed) {
  const sprite = new Sprite(46, 62);
  const next = random(seed);
  bark(sprite, [[23, 60], [23.5, 3]], 4, { ramp: ramps.plank, seed });
  const bunches = Array.from({ length: 30 }, (_, index) => {
    const v = (index + 0.5) / 30;
    const spread = 7 + sin(PI * min(1, v * 0.9 + 0.12)) * 7.4;
    return { x: 23 + (next() * 2 - 1) * spread, y: 9 + v * 42 };
  }).map((bunch) => ({ ...bunch, light: 0.7 - (bunch.x - 23) * 0.02 - (bunch.y - 28) * 0.013 + (next() - 0.5) * 0.25 }));
  sprite.stroke([[22, 60], [21, 44], [25, 26], [23, 10]], 3, ramps.leaf[2]);
  bunches.sort((a, b) => a.light - b.light);
  for (const { x, y, light } of bunches) {
    const main = 2 + floor(max(0, min(0.99, light)) * 4);
    leafBunch(sprite, x, y, 6.2 + next() * 1.4, next() * 6, [ramps.leaf[max(0, main - 2)], ramps.leaf[main - 1], ramps.leaf[main], ramps.leaf[min(6, main + 1)]], 5);
  }
  const fruit = seed % 2 ? [[14, 21, 4.6], [31, 27, 5], [19, 35, 5.4], [32, 43, 5], [14, 48, 4.8]] : [[30, 18, 4.6], [15, 28, 5], [28, 34, 5.4], [16, 44, 5.2], [33, 48, 4.6]];
  for (const [x, y, radius] of fruit) tomato(sprite, x, y, radius);
  sprite.rect(22, 3, 3, 5, (x) => ramps.plank[x === 22 ? 5 : x === 23 ? 4 : 2]);
  sprite.outline(NATURE_LINE);
  return sprite;
}

/** A long leaf of corn: up and out, then hanging down to its tip. */
function blade(sprite, x, y, side, reach, rise, main, width = 8) {
  piece(sprite, ramps.leaf[0], (part) => {
    part.stroke([[x, y], [x + side * reach * 0.4, y - rise * 0.85], [x + side * reach * 0.78, y - rise * 0.8], [x + side * reach, y - rise * 0.2]], (t) => 1 + (width - 1) * sin(PI * min(1, 0.22 + t * 0.78)), (px, py, along, across) => ramps.leaf[min(6, main + (abs(across) < 0.2 ? 2 : across * side < 0 ? 1 : 0))]);
  });
}

function cornPlant(seed) {
  const sprite = new Sprite(46, 94);
  const side = seed % 2 ? 1 : -1;
  for (const [lean, height] of [[-10, 12], [10, 11], [-5, 17], [5, 16], [0, 19]]) {
    sprite.stroke([[23, 24], [23 + lean * 0.5, 24 - height * 0.7], [23 + lean, 24 - height + 2]], 2.6, (x, y, along) => straw[(floor(along * height) % 3 ? 3 : 2) + (lean < 0 ? 1 : 0)]);
  }
  blade(sprite, 23, 50, side, 21, 17, 1);
  blade(sprite, 23, 74, -side, 21, 16, 1);
  piece(sprite, ramps.leaf[0], (part) => {
    part.stroke([[23, 91], [22.5, 60], [23, 22]], (t) => 6.5 - t * 2.4, (x, y, along, across) => ramps.leaf[y % 14 === 0 ? 2 : across < -0.2 ? 5 : across < 0.5 ? 4 : 3]);
  });
  blade(sprite, 23, 40, -side, 21, 15, 3);
  blade(sprite, 23, 86, side, 21, 17, 3);
  blade(sprite, 23, 91, -side, 19, 12, 3);
  cob(sprite, 23 + side * 3, 64, -PI / 2 + side * 0.34, 25, 11);
  cob(sprite, 23 - side * 3, 72, -PI / 2 - side * 0.42, 21, 10);
  sprite.outline(NATURE_LINE);
  return sprite;
}

function wheatPlant(seed) {
  const sprite = new Sprite(50, 68);
  const next = random(seed);
  // An ear: pairs of plump grains, each with a dark lower edge, and a few long hairs at the top.
  const ear = (x, y, lean, shade) => piece(sprite, straw[1], (part) => {
    for (const turn of [-0.3, 0, 0.3]) part.stroke([[x + lean * 3, y - 6], [x + lean * 5 + turn * 12, y - 12]], 1, straw[shade + 1]);
    for (let row = 0; row < 5; row += 1) {
      const [cx, cy] = [x + lean * (4 - row), y + row * 4.4 - 7];
      const width = row === 0 ? 1.6 : 3.2;
      for (const side of [-1, 1]) {
        part.stroke([[cx + side * 0.6, cy + 4.4], [cx + side * width, cy]], 4.2, straw[max(0, shade - 2)]);
        part.stroke([[cx + side * 0.8, cy + 3], [cx + side * width, cy]], 2.6, straw[min(5, shade + (side < 0 ? 1 : 0))]);
      }
    }
  });
  const row = (places, top, shade) => {
    const stems = places.map((x) => ({ x: x + next() * 2 - 1, y: top + next() * 9, lean: next() - 0.5 }));
    for (const { x, y, lean } of stems) sprite.stroke([[x - lean * 3, 66], [x - lean, 48], [x, y + 8]], 2.2, (px, py, along, across) => straw[max(1, shade - (across > 0 ? 1 : 0) - (py > 58 ? 1 : 0))]);
    for (const { x, y, lean } of stems) ear(x, y, lean, shade);
  };
  row([7, 15, 24, 33, 42], 16, 3);
  for (let index = 0; index < 11; index += 1) sprite.stroke([[4 + index * 4.2, 66], [5 + index * 4, 34]], 2, straw[1 + (index % 2)]);
  row([11, 20, 29, 38], 24, 3);
  row([5, 15, 25, 35, 45], 31, 4);
  // Long leaves between the stems.
  for (const [x, dx] of [[8, -5], [19, 6], [30, -6], [41, 5]]) sprite.stroke([[x, 66], [x + dx * 0.3, 55], [x + dx, 49]], (t) => 3 - t * 2, (px, py, along) => straw[along < 0.4 ? 2 : 4]);
  sprite.outline(straw[0]);
  return sprite;
}

/** A broad leaf with five round corners and light veins. */
function broadLeaf(sprite, x, y, size, main) {
  const corners = [-2.9, -2.25, -1.57, -0.9, -0.25].map((turn) => [x + cos(turn) * size * 0.62, y + sin(turn) * size * 0.62]);
  piece(sprite, ramps.leaf[max(0, main - 2)], (part) => {
    for (const [cx, cy] of [[x, y], ...corners]) part.ellipse(cx, cy, size * 0.42, size * 0.4, (px, py, u, v) => ramps.leaf[main + (u + v < 0.2 ? 1 : 0)]);
    for (const [cx, cy] of corners) part.stroke([[x, y + size * 0.3], [cx, cy]], 1.2, ramps.leaf[min(6, main + 2)]);
  });
}

function pumpkinPlant(seed) {
  const sprite = new Sprite(56, 46);
  const flip = seed % 2 ? 1 : -1;
  const at = (x) => 28 + flip * x;
  for (const [x, y, size, main] of [[1, 14, 12, 1], [-12, 19, 13, 2], [12, 20, 12, 2]]) broadLeaf(sprite, at(x), y, size, main);
  pumpkin(sprite, at(1), 29, 17, 13.5);
  sprite.stroke([[at(1), 14], [at(-7), 9], [at(-14), 15], [at(-18), 30]], 1.6, ramps.leaf[5]);
  broadLeaf(sprite, at(-16), 41, 8, 3);
  broadLeaf(sprite, at(18), 41, 6.5, 3);
  sprite.outline(NATURE_LINE);
  return sprite;
}

function beetPlant(seed) {
  const sprite = new Sprite(46, 42);
  const next = random(seed);
  const lean = seed % 2 ? 0.08 : -0.1;
  for (const [turn, length, width, main] of [[-0.42, 23, 10, 2], [0.5, 22, 10, 2], [-1.15, 17, 9, 3], [1.15, 16, 9, 2], [-0.72, 19, 9, 4], [0.78, 17, 9, 3], [0.04, 23, 11, 4]]) {
    leaf(sprite, 23, 32, -PI / 2 + turn + lean + (next() - 0.5) * 0.16, length + next() * 2, width, { main, bend: turn * 0.3, vein: beetRoot[3], line: ramps.leaf[1] });
  }
  piece(sprite, beetRoot[0], (part) => {
    part.ellipse(23, 35, 9.5, 7.5, (x, y, u, v) => {
      if (y > 39) return null;
      return u + v < -0.78 ? beetRoot[5] : tone(beetRoot, 0.6 - 0.28 * u - 0.22 * v);
    });
  });
  for (const dx of [-3, 0, 3]) sprite.stroke([[23 + dx * 0.6, 31], [23 + dx, 25]], 1.8, beetRoot[4]);
  sprite.outline(NATURE_LINE);
  return sprite;
}

function sunflower(seed) {
  const sprite = new Sprite(46, 102);
  const flip = seed % 2 ? 1 : -1;
  piece(sprite, ramps.leaf[0], (part) => {
    part.stroke([[23, 99], [23 - flip, 70], [23 + flip * 1.5, 45], [23, 26]], 4.6, (x, y, along, across) => ramps.leaf[across < -0.2 ? 5 : across < 0.4 ? 4 : 3]);
  });
  for (const [side, y, length, width, main] of [[-1, 56, 19, 12, 2], [1, 63, 20, 13, 3], [-1, 78, 21, 14, 3], [1, 86, 19, 12, 3]]) leaf(sprite, 23 + side * flip, y, -PI / 2 + side * flip * 0.95, length, width, { main, bend: side * flip * 0.55 });
  const [cx, cy] = [23, 22];
  const petals = (count, reach, shade, shift) => {
    for (let index = 0; index < count; index += 1) {
      const turn = shift + (index * 2 * PI) / count;
      const bright = cos(turn - PI * 1.25) > 0.1 ? 1 : 0;
      leaf(sprite, cx + cos(turn) * 6, cy + sin(turn) * 6, turn, reach - 6, 7, { ramp: ramps.yellow, main: shade + bright, line: ramps.yellow[1], vein: ramps.yellow[shade + bright] });
    }
  };
  petals(13, 20.5, 2, 0.2);
  petals(11, 17.5, 3, 0.45);
  piece(sprite, ramps.bark[0], (part) => {
    part.ellipse(cx, cy, 8, 7.6, (x, y, u, v) => {
      const reach = hypot(u, v);
      if (reach < 0.42) return (x + y) % 2 ? ramps.bark[1] : ramps.bark[2];
      return tone(ramps.beam, 0.5 - 0.3 * (u + v) * 0.7 - ((x + y) % 2 ? 0.22 : 0));
    });
  });
  sprite.outline(NATURE_LINE);
  return sprite;
}

// ---------------------------------------------------------------- fences, walls and hedges

const CELL = 48;

/**
 * Something that is repeated every 48 pixels. It is drawn over three cells and the middle one is cut out, so that copies join.
 * draw(wide, from, to): the run goes from cell border to cell border; an end stops in the middle cell.
 */
function cell(height, end, draw) {
  const wide = new Sprite(CELL * 3, height);
  draw(wide, end === 'left' ? CELL : -CELL, end === 'right' ? CELL * 2 : CELL * 4);
  const sprite = new Sprite(CELL, height);
  sprite.draw(wide, -CELL, 0);
  return sprite;
}

/** A round post with its sawn top. */
function post(sprite, x, top, bottom, width, seed) {
  const grain = noise(seed);
  const half = width / 2;
  piece(sprite, ramps.beam[0], (part) => {
    part.rect(x - half, top + 2, width, bottom - top - 2, (px, py, u) => tone(ramps.beam, 0.74 - u * 0.5 + (grain(u * 5 + 3, py / 10) - 0.5) * 0.42));
    part.ellipse(x, bottom, half, 1.6, (px, py, u) => tone(ramps.beam, 0.5 - u * 0.25));
    part.ellipse(x, top + 3, half, 3, (px, py, u, v) => (hypot(u, v) > 0.72 ? ramps.beam[4] : hypot(u, v) < 0.3 ? ramps.beam[3] : ramps.beam[5]));
  });
  sprite.stroke([[x - half + 0.5, top + 4], [x, top + 6.4], [x + half - 0.5, top + 4]], 1, ramps.beam[1]);
}

/** Rails that go from post to post, a little crooked. The grain repeats with the cell. */
function rail(sprite, y, from, to, seed) {
  const grain = noise(seed, 6);
  piece(sprite, ramps.beam[0], (part) => {
    for (let x = max(0, from); x < min(sprite.width, to); x += 1) {
      const place = ((x % CELL) + CELL) % CELL;
      const top = y + round(sin(((place + seed * 9) / CELL) * 2 * PI) * 0.8);
      for (let row = 0; row < 7; row += 1) {
        const light = row === 0 ? 0.86 : row === 6 ? 0.22 : 0.58 - row * 0.03 + (grain(place / 8, row / 1.7) - 0.5) * 0.5;
        part.set(x, top + row, tone(ramps.beam, light));
      }
    }
  });
}

function fence(end) {
  return cell(56, end, (wide, from, to) => {
    const [left, right] = [end === 'left' ? CELL * 1.5 : from, end === 'right' ? CELL * 1.5 : to];
    rail(wide, 14, left, right, 1);
    rail(wide, 31, left, right, 4);
    for (let index = 0; index < 3; index += 1) {
      const x = CELL * (index + 0.5);
      if (x < left || x > right) continue;
      post(wide, x, 2, 53, 12, 5);
      for (const y of [17, 34]) wide.rect(x - 2, y, 2, 2, (px, py) => ramps.metal[px + py === x - 2 + y ? 4 : 1]);
      tuft(wide, x - 5, 55, { seed: 3, blades: 5, height: 8, spread: 8 });
      tuft(wide, x + 6, 55, { seed: 8, blades: 4, height: 6, spread: 6 });
    }
  });
}

/**
 * A fence that runs away from us. The rails lead to the post behind this one: the upper one on its left side, the lower one on
 * its right side, so that this post stays visible between them.
 */
function fenceSide() {
  const height = 92;
  const sprite = new Sprite(18, height);
  const foot = height - 2;
  const grain = noise(4);
  for (const [x, top] of [[11, 68], [3, 88]]) {
    piece(sprite, ramps.beam[0], (part) => {
      part.rect(x, foot - top, 4, 48, (px, py, u) => tone(ramps.beam, (u < 0.3 ? 0.9 : u > 0.75 ? 0.36 : 0.68) + (grain(px, py / 9) - 0.5) * 0.4));
    });
    sprite.rect(x + 1, foot - top + 2, 2, 2, ramps.metal[1]);
  }
  post(sprite, 9, foot - 52, foot - 1, 12, 5);
  tuft(sprite, 5, foot + 1, { seed: 3, blades: 5, height: 8, spread: 8 });
  tuft(sprite, 14, foot + 1, { seed: 8, blades: 4, height: 6, spread: 6 });
  return { sprite, foot: [9, foot] };
}

function fenceGate() {
  const sprite = new Sprite(96, 60);
  for (const y of [20, 40]) board(sprite, 14, y, 68, 6, { seed: y, base: 0.44 });
  for (let step = 0; step < 34; step += 1) board(sprite, 15 + step * 2, 41 - round(step * 0.56), 2, 5, { base: 0.36, seed: 3, line: ramps.beam[1] });
  for (let index = 0; index < 6; index += 1) {
    const [x, top] = [15 + index * 11.4, 13 - round(sin((index / 5) * PI) * 5)];
    board(sprite, round(x), top, 9, 53 - top, { seed: index + 20, base: 0.6 });
    // Rounded tops.
    for (const dx of [0, 8]) sprite.set(round(x) + dx, top, ramps.beam[0]);
    sprite.rect(round(x), top - 1, 2, 1, () => null);
    for (const y of [23, 43]) sprite.set(round(x) + 4, y, ramps.beam[0]);
  }
  for (const [x, seed] of [[7, 7], [89, 12]]) post(sprite, x, 2, 56, 12, seed);
  for (const y of [22, 42]) piece(sprite, ramps.metal[0], (part) => part.rect(8, y, 14, 3, (x, py) => ramps.metal[py === y ? 4 : 2]));
  piece(sprite, ramps.metal[0], (part) => part.rect(75, 29, 11, 4, (x, py) => ramps.metal[py < 31 ? 4 : 2]));
  for (const [x, seed] of [[3, 2], [13, 5], [85, 7], [93, 9]]) tuft(sprite, x, 58, { seed, blades: 4, height: 7, spread: 7 });
  return sprite;
}

/** One stone of a wall. */
function stone(sprite, x, y, width, height, seed, base = 0.52) {
  const grain = noise(seed);
  piece(sprite, ramps.rock[0], (part) => {
    part.rect(x, y, width, height, (px, py, u, v) => {
      const [a, b] = [abs(u * 2 - 1), abs(v * 2 - 1)];
      if (a ** 5 + b ** 5 > 1.02) return null;
      const edge = v < 0.24 ? 0.2 : v > 0.82 ? -0.2 : 0;
      return tone(ramps.rock, base + 0.06 - (u - 0.5) * 0.2 + edge + (grain(px / 5, py / 4) - 0.5) * 0.3);
    });
  });
}

/** A cushion of moss, lighter at the top. */
function moss(sprite, x, y, size) {
  piece(sprite, ramps.leaf[1], (part) => {
    for (const [dx, dy, radius] of [[-0.6, 0, 0.3], [0.62, -0.05, 0.26], [-0.1, 0.05, 0.36], [0.28, 0.12, 0.28]]) part.ellipse(x + dx * size, y + dy * size, max(1.6, radius * size), max(1.4, radius * size * 0.8), (px, py, u, v) => ramps.leaf[u + v < -0.2 ? 5 : v < 0.3 ? 4 : 3]);
  });
}

/** x, y, width and height of the stones in one cell, the lower rows first. */
const WALL = [[-6, 33, 17, 11], [12, 34, 13, 10], [26, 33, 15, 11], [2, 22, 15, 11], [18, 23, 18, 11], [37, 22, 12, 11], [-4, 12, 14, 11], [11, 12, 17, 11], [29, 13, 14, 10]];
const CAPS = [[0, 2, 18, 11], [19, 3, 13, 10], [33, 2, 14, 11]];

function stoneWall(end) {
  return cell(48, end, (wide, from, to) => {
    const middle = CELL * 1.5;
    const inside = (x, width) => (end === 'left' ? x + width > middle : end === 'right' ? x < middle : true);
    const span = [max(0, end === 'left' ? middle : from), min(wide.width, end === 'right' ? middle : to)];
    wide.rect(span[0], 8, span[1] - span[0], 36, ramps.rock[0]);
    for (const [stones, base] of [[WALL, 0.46], [CAPS, 0.68]]) {
      for (const shift of [-CELL, 0, CELL, CELL * 2]) {
        stones.forEach(([x, y, width, height], index) => {
          if (inside(x + shift, width)) stone(wide, x + shift, y, width, height, index + 30, base + (index % 3) * 0.04);
        });
        if (base < 0.6) continue;
        // Moss hangs over the edge of the top stones and sits in a joint lower down.
        for (const [x, y, size] of [[18, 12, 9], [7, 34, 7]]) if (inside(x + shift - 4, 8)) moss(wide, x + shift, y, size);
      }
    }
    if (end) {
      // A thicker pillar closes the wall.
      const left = middle - 11;
      [[34, 11, 0.44], [23, 11, 0.48], [12, 11, 0.5]].forEach(([y, height, base], index) => {
        const cut = [9, 13, 8][index];
        stone(wide, left, y, cut, height, 40 + index, base);
        stone(wide, left + cut + 1, y, 21 - cut, height, 50 + index, base - 0.04);
      });
      stone(wide, left - 2, 1, 26, 11, 60, 0.72);
    }
    wide.outline(NATURE_LINE);
    for (const shift of [0, CELL, CELL * 2]) if (inside(shift + 14, 12)) tuft(wide, shift + 24, 47, { seed: 6, blades: 9, height: 7, spread: 22 });
  });
}

const HEDGE_FLOWERS = [[8, 21], [21, 13], [28, 30], [40, 20], [14, 37], [41, 40]];

/** A small white flower with a yellow middle. */
function blossom(sprite, x, y) {
  piece(sprite, ramps.leaf[1], (part) => {
    for (const [dx, dy, shade] of [[-1, -1, 5], [0, -1, 5], [1, -1, 5], [-1, 0, 5], [1, 0, 4], [-1, 1, 4], [0, 1, 4], [1, 1, 3]]) part.set(x + dx, y + dy, ramps.cream[shade]);
    part.set(x, y, ramps.yellow[3]);
  });
}

function hedge(end) {
  const next = random(21);
  const bunches = Array.from({ length: 74 }, () => {
    const [x, v] = [next() * CELL, next()];
    // The flat top catches the light, the front gets darker towards the ground.
    return { x, y: 8 + v * 36, turn: next() * 6, size: 6 + next() * 1.6, light: (v < 0.3 ? 0.84 : 0.62 - v * 0.44) + (next() - 0.5) * 0.24 };
  }).sort((a, b) => a.light - b.light);
  return cell(54, end, (wide) => {
    const [first, last] = [end === 'left' ? CELL + 10 : -99, end === 'right' ? CELL * 2 - 10 : 999];
    // The end of a hedge is rounded.
    const inside = (x, y) => {
      const past = max(first - x, x - last) + 9;
      return past <= 0 || hypot(past, max(0, 18 - y) * 1.1) < 12;
    };
    const wave = (x) => sin((x / CELL) * 2 * PI) * 1.2;
    wide.rect(0, 8, wide.width, 42, (x, y) => (inside(x, y) ? ramps.leaf[y > 34 ? 0 : 1] : null));
    for (const shift of [-CELL, 0, CELL, CELL * 2]) {
      for (const { x, y, turn, size, light } of bunches) {
        if (!inside(x + shift, y)) continue;
        const main = 1 + floor(max(0, min(0.99, light)) * 5);
        leafBunch(wide, x + shift, y + wave(x), size, turn, [ramps.leaf[max(0, main - 2)], ramps.leaf[main - 1], ramps.leaf[main], ramps.leaf[min(6, main + 1)]], 5);
      }
    }
    for (const shift of [-CELL, 0, CELL, CELL * 2]) for (const [x, y] of HEDGE_FLOWERS) if (inside(x + shift, y)) blossom(wide, x + shift, y);
    wide.outline(NATURE_LINE);
    for (const shift of [0, CELL, CELL * 2]) for (const [x, seed] of [[10, 4], [34, 9]]) if (inside(x + shift, 40)) tuft(wide, shift + x, 53, { seed, blades: 8, height: 8, spread: 20 });
  });
}

// ---------------------------------------------------------------- scarecrows

/** Straw that sticks out of a sleeve or from under a hat. */
function strawBunch(sprite, x, y, angle, length, spread, count, seed) {
  const next = random(seed);
  piece(sprite, straw[0], (part) => {
    for (let index = 0; index < count; index += 1) {
      const turn = angle + ((index + 0.5) / count - 0.5) * spread;
      const reach = length * (0.72 + next() * 0.4);
      const shade = 2 + floor(next() * 3.4);
      part.stroke([[x, y], [x + cos(turn) * reach, y + sin(turn) * reach]], (t) => 3.2 - t * 1.6, (px, py, along) => straw[max(1, along < 0.3 ? shade - 1 : shade)]);
    }
  });
}

/** A patch that is sewn on with big stitches. */
function patch(sprite, x, y, width, height, ramp) {
  piece(sprite, ramp[1], (part) => part.rect(x, y, width, height, (px, py, u, v) => ramp[(px + py) % 5 === 0 ? 2 : u + v < 0.7 ? 4 : 3]));
  for (let step = 1; step < width; step += 3) for (const row of [-1, height]) sprite.set(x + step, y + row, ramps.cream[4]);
  for (let step = 1; step < height; step += 3) for (const column of [-1, width]) sprite.set(x + column, y + step, ramps.cream[4]);
}

/** A hat of plaited straw. brim: half its width. */
function strawHat(sprite, x, y, brim, ramp, band, peak) {
  const plait = (px, py) => ((px + (py >> 1) * 2) % 4 < 1 || py % 3 === 0 ? -0.15 : 0.02);
  piece(sprite, ramp[0], (part) => {
    part.stroke([[x - brim, y + 1], [x - brim * 0.5, y - 3], [x + brim * 0.5, y - 3], [x + brim, y + 1]], (t) => 6 + sin(PI * t) * 9, (px, py, along, across) => tone(ramp, 0.66 - along * 0.26 - across * 0.18 + plait(px, py)));
    // Loose straws at the edge.
    for (const [dx, dy] of [[-brim - 2, 4], [-brim + 6, 6], [brim + 2, 4], [brim - 7, 6]]) part.stroke([[x + dx * 0.9, y + 1], [x + dx, y + dy]], 1.6, ramp[3]);
  });
  piece(sprite, ramp[0], (part) => {
    part.polygon([[x - 17, y - 5], [x - 15, y - 17], [x - 9 + peak, y - 25], [x + 7 + peak, y - 26], [x + 14, y - 17], [x + 17, y - 5], [x + 8, y - 2], [x - 8, y - 2]], (px, py, u, v) => tone(ramp, 0.8 - u * 0.38 - v * 0.16 + plait(px, py)));
  });
  piece(sprite, band[0], (part) => {
    part.stroke([[x - 16, y - 8], [x - 6, y - 5.5], [x + 6, y - 5.5], [x + 16, y - 8]], 5, (px, py, along, across) => tone(band, 0.66 - along * 0.34 - across * 0.14));
  });
}

function scarecrow({ hat, band, peak, shirt, trousers, patches, scarf, hair, seed }) {
  const sprite = new Sprite(110, 144);
  const [x, checks] = [55, noise(seed)];
  bark(sprite, [[x, 141], [x, 100]], 9, { ramp: ramps.beam, seed });
  sprite.outline(ramps.beam[0]);
  // The crossbar sticks out behind the hands.
  board(sprite, 6, 76, 98, 6, { seed: seed + 2, base: 0.4 });
  for (const side of [-1, 1]) {
    strawBunch(sprite, x + side * 34, 80, side < 0 ? PI - 0.3 : 0.3, 17, 1.9, 11, seed + side + 3);
    strawBunch(sprite, x + side * 9, 113, PI / 2 + side * -0.1, 14, 0.9, 7, seed + side + 9);
  }
  const cloth = (ramp, x0, slope) => (px, py, u, v) => {
    const fold = (checks((px - x0) / 6, py / 13) - 0.5) * 0.36;
    const stripes = ((px - x0 + 60) % 9 < 3 ? -0.13 : 0) + ((py + round(abs(px - x0) * slope)) % 9 < 3 ? -0.13 : 0);
    return tone(ramp, 0.78 - u * 0.26 - v * 0.18 + fold + stripes);
  };
  // Trousers with a ragged hem.
  piece(sprite, trousers[0], (part) => {
    part.polygon([[x - 19, 96], [x + 19, 96], [x + 21, 112], [x + 17, 118], [x + 13, 114], [x + 9, 119], [x + 4, 115], [x + 1, 108], [x - 2, 115], [x - 7, 119], [x - 11, 114], [x - 16, 118], [x - 21, 112]], (px, py, u, v) => tone(trousers, 0.72 - u * 0.36 + (checks(px / 4, py / 12) - 0.5) * 0.4 - (v < 0.2 ? 0.2 : 0)));
  });
  sprite.rect(x, 104, 1, 9, trousers[0]);
  for (const side of [-1, 1]) {
    piece(sprite, shirt[0], (part) => {
      part.stroke([[x + side * 12, 74], [x + side * 26, 77], [x + side * 38, 82]], (t) => 17 + t * 4, cloth(shirt, x, 0.3));
      // Ragged cuffs.
      for (const dy of [-6, 0, 6]) part.stroke([[x + side * 38, 82 + dy], [x + side * 45, 83 + dy * 1.1]], (t) => 6 - t * 4, cloth(shirt, x, 0.3));
    });
  }
  piece(sprite, shirt[0], (part) => {
    part.polygon([[x - 15, 65], [x + 15, 65], [x + 20, 76], [x + 19, 92], [x + 22, 102], [x + 15, 105], [x + 7, 102], [x, 106], [x - 8, 102], [x - 15, 105], [x - 22, 102], [x - 19, 92], [x - 20, 76]], cloth(shirt, x, 0));
  });
  // The rope around the waist.
  piece(sprite, burlap[0], (part) => {
    part.stroke([[x - 20, 95], [x, 97.5], [x + 20, 95]], 3.4, (px) => burlap[px % 4 === 0 ? 1 : px % 4 === 1 ? 5 : 3]);
    part.stroke([[x + 6, 98], [x + 8, 106]], 2.4, burlap[4]);
  });
  for (const [dx, y, width, height, ramp] of patches) patch(sprite, x + dx, y, width, height, ramp);
  for (const [turn, dx] of [[2.2, -8], [0.95, 8], [1.57, 0]]) strawBunch(sprite, x + dx, 63, turn, 10, 1.2, 6, seed + dx + 20);
  if (hair) for (const side of [-1, 1]) for (const [turn, length] of [[1.35, 24], [0.95, 20], [0.5, 15]]) strawBunch(sprite, x + side * 15, 41, side > 0 ? turn : PI - turn, length, 0.7, 6, seed + length + side);
  else for (const side of [-1, 1]) strawBunch(sprite, x + side * 16, 40, side > 0 ? 0.7 : PI - 0.7, 15, 1.5, 8, seed + side + 30);
  // The head: a sack with a sewn smile.
  piece(sprite, burlap[0], (part) => part.ellipse(x, 47, 19, 17.5, (px, py, u, v) => tone(burlap, 0.86 - u * 0.2 - v * 0.24 - (hypot(u + 0.15, v + 0.1) > 0.86 ? 0.12 : 0) - ((px + py * 2) % 6 === 0 ? 0.05 : 0))));
  for (const side of [-1, 1]) {
    sprite.ellipse(x + side * 8, 47, 2.6, 3.4, ramps.bark[0]);
    sprite.rect(x + side * 8 - 1, 45, 1, 2, ramps.cream[5]);
    sprite.ellipse(x + side * 12.5, 53, 3, 2, ramps.orange[4]);
  }
  sprite.polygon([[x - 2, 50], [x + 3, 50], [x + 0.5, 54.5]], (px) => ramps.orange[px < x ? 3 : 2]);
  sprite.stroke([[x - 8, 55], [x - 4, 58], [x + 4, 58], [x + 8, 55]], 1.2, ramps.bark[1]);
  for (const dx of [-5, -1, 3]) sprite.rect(x + dx, 56 + (abs(dx + 1) < 3 ? 1 : 0), 1, 3, ramps.bark[1]);
  if (scarf) {
    piece(sprite, scarf[0], (part) => {
      part.stroke([[x - 16, 62], [x - 6, 67], [x + 6, 67], [x + 16, 62]], 7, (px, py, along, across) => tone(scarf, 0.68 - along * 0.3 - across * 0.2 - (px % 6 < 2 ? 0.14 : 0)));
      part.polygon([[x + 5, 66], [x + 13, 66], [x + 15, 82], [x + 6, 80]], (px, py, u, v) => tone(scarf, 0.6 - u * 0.2 - (py % 6 < 2 ? 0.16 : 0)));
    });
  }
  strawHat(sprite, x, 33, 33, hat, band, peak);
  sprite.outline(THING_LINE);
  for (const [dx, more] of [[-7, 0], [5, 4]]) tuft(sprite, x + dx, 142, { seed: seed + more, blades: 6, height: 10, spread: 12 });
  return sprite;
}

// ---------------------------------------------------------------- the market

/** A striped awning that hangs over the front, with a scalloped edge. stripes: a ramp for each. */
export function awning(sprite, { left, right, top, bottom, inset, drop, stripes }) {
  const folds = noise(stripes.length);
  const count = stripes.length;
  const borders = (y) => {
    const v = max(0, min(1, (y - top) / (bottom - top)));
    return [left + inset * (1 - v), right - inset * (1 - v), v];
  };
  piece(sprite, THING_LINE, (part) => {
    for (let y = top; y < bottom; y += 1) {
      const [from, to, v] = borders(y);
      for (let x = round(from); x < round(to); x += 1) {
        const place = max(0, (x - from) / (to - from)) * count;
        const [stripe, u] = [min(count - 1, floor(place)), place % 1];
        const ramp = stripes[stripe];
        // Every stripe bulges a little, and there is a fold where the cloth lies on the frame.
        let light = 0.88 - v * 0.16 - u * 0.2 - (x / sprite.width) * 0.08 + (folds(place * 3.2, v * 2.2) - 0.5) * 0.24;
        if (v < 0.05) light += 0.12;
        if (abs(v - 0.52) < 0.02) light -= 0.14;
        if (v > 0.93) light += 0.1;
        part.set(x, y, stripe && (x - from) - (stripe * (to - from)) / count < 1 ? ramp[1] : tone(ramp, light));
      }
    }
  });
  const step = (right - left) / count;
  stripes.forEach((ramp, index) => {
    piece(sprite, THING_LINE, (part) => {
      const x = left + index * step;
      part.rect(round(x), bottom, round(x + step) - round(x), drop, (px, py, u, v) => {
        const inside = v < 0.45 || hypot((u - 0.5) * 2, (v - 0.45) / 0.55) < 1.02;
        if (!inside) return null;
        if (v < 0.1) return ramp[1];
        const hem = v > 0.45 ? hypot((u - 0.5) * 2, (v - 0.45) / 0.55) > 0.74 : abs(u - 0.5) > 0.43;
        return tone(ramp, 0.62 - u * 0.1 - v * 0.2 - (hem ? 0.16 : 0));
      });
    });
  });
}

/** Wooden wall made of boards next to each other. */
function planking(sprite, x, y, width, height, count, options) {
  for (let index = 0; index < count; index += 1) {
    const [from, to] = [round((index * width) / count), round(((index + 1) * width) / count)];
    board(sprite, x + from, y, to - from, height, { ...options, seed: (options.seed ?? 1) + index, base: (options.base ?? 0.5) + (index % 3) * 0.03 });
  }
}

/** Onions or garlic, tied to a string. */
function braid(sprite, x, y, ramp) {
  sprite.stroke([[x, y - 4], [x, y + 8]], 1.6, straw[3]);
  for (const [dx, dy] of [[-3, 2], [3, 4], [-3, 8], [3, 10], [0, 14]]) ball(sprite, x + dx, y + dy, 3.6, 3.4, ramp, { base: 0.5 });
}

function stall({ stripes, back, front, hanging, ground }) {
  const sprite = new Sprite(224, 206);
  const [left, right] = [24, 200];
  // The back wall lies in the shade of the awning.
  planking(sprite, left, 74, right - left, 82, 9, { ramp: ramps.log, base: 0.2, seed: 60 });
  for (const draw of hanging) draw(sprite);
  // Two steps with crates, the higher one at the back.
  back.forEach((options, index) => crate(sprite, 31 + index * 54, 101, 53, { depth: 16, front: 10, seed: index + 70, ...options }));
  board(sprite, 27, 126, 170, 5, { seed: 5, base: 0.42 });
  front.forEach((options, index) => crate(sprite, 28 + index * 56.5, 128, 55, { depth: 18, front: 12, seed: index + 80, ...options }));
  // The counter: a thick top, boards at the front and feet.
  for (const x of [22, 188]) board(sprite, x, 188, 14, 15, { seed: x, base: 0.44 });
  sprite.rect(37, 188, 150, 9, ramps.log[0]);
  planking(sprite, 22, 166, 180, 26, 11, { ramp: ramps.beam, base: 0.46, seed: 90 });
  board(sprite, 20, 182, 184, 6, { seed: 12, base: 0.52, nails: true });
  board(sprite, 14, 157, 196, 10, { seed: 14, base: 0.66 });
  for (const x of [16, 198]) board(sprite, x, 68, 11, 90, { seed: x, base: 0.56 });
  for (const x of [16, 198]) for (const y of [90, 150]) sprite.rect(x + 4, y, 2, 2, (px, py) => ramps.metal[px + py === x + 4 + y ? 4 : 1]);
  for (const draw of ground) draw(sprite);
  board(sprite, 12, 4, 200, 7, { seed: 8, base: 0.6 });
  awning(sprite, { left: 3, right: 221, top: 9, bottom: 62, inset: 13, drop: 18, stripes });
  sprite.outline(THING_LINE);
  return sprite;
}

function greenStall() {
  const [green, cream] = [ramps.leaf.slice(1), ramps.cream];
  const greens = (sprite, x, y) => cabbage(sprite, x, y, 9);
  return stall({
    stripes: [green, cream, green, cream, green, cream, green, cream, green],
    hanging: [50, 81, 112, 143, 174].map((x, index) => (s) => braid(s, x, 80, index % 2 ? ramps.orange : cream)),
    back: [
      { columns: 3, things: (s, x, y) => cabbage(s, x, y, 9, lettuceLeaf) },
      { columns: 5, rows: 1, things: (s, x, y, n) => cob(s, x, y + 14, -PI / 2 + (n - 2) * 0.14, 21, 9) },
      { columns: 3, things: greens },
    ],
    front: [
      { columns: 4, tag: ramps.red, things: (s, x, y) => tomato(s, x, y + 1, 7) },
      { columns: 6, rows: 1, tag: ramps.orange, things: (s, x, y) => { for (const turn of [-0.7, 0.7, 0]) leaf(s, x, y + 3, -PI / 2 + turn, 10, 5, { main: 4 }); carrot(s, x, y + 5, PI / 2, 18, 9); } },
      { columns: 4, tag: eggplant, things: (s, x, y) => { ball(s, x, y + 2, 6, 7.6, eggplant); calyx(s, x, y - 5); } },
    ],
    ground: [
      (s) => pumpkin(s, 40, 190, 17, 12.5),
      (s) => pumpkin(s, 64, 195, 11, 8.5),
      (s) => sack(s, 178, 172, 30, 31, (part) => { for (const [x, y] of [[170, 172], [186, 172], [178, 169], [174, 175], [183, 175]]) potato(part, x, y, 5.6); }),
    ],
  });
}

function redStall() {
  const { red, cream, blue } = ramps;
  return stall({
    stripes: [red, cream, blue, cream, red, cream, blue, cream, red],
    hanging: [(s) => grapes(s, 48, 84), (s) => grapes(s, 72, 86), (s) => grapes(s, 99, 84, lettuceLeaf), (s) => grapes(s, 125, 86, lettuceLeaf)],
    back: [
      { columns: 4, things: (s, x, y) => orange(s, x, y + 1, 7) },
      { columns: 4, things: (s, x, y) => lemon(s, x, y + 1, 7.5) },
      { columns: 5, rows: 1, things: (s, x, y, n) => baguette(s, x, y + 14, -PI / 2 + (n - 2) * 0.16, 25, 9) },
    ],
    front: [
      { columns: 4, tag: ramps.red, things: (s, x, y) => apple(s, x, y + 1, 7) },
      { columns: 4, tag: lettuceLeaf, things: (s, x, y) => apple(s, x, y + 1, 7, lettuceLeaf) },
      { columns: 3, tag: crust, things: (s, x, y, n) => (n < 2 ? loaf(s, x, y, 21, 13) : bun(s, x, y + 1, 9)) },
    ],
    ground: [
      (s) => basket(s, 44, 181, 38, 22, (part) => { for (const [x, y] of [[34, 179], [44, 176], [54, 179], [39, 182], [49, 182]]) apple(part, x, y, 5.8, x % 2 ? ramps.red : ramps.yellow); }),
      (s) => sack(s, 182, 176, 30, 27, (part) => { for (const [x, turn] of [[174, -0.22], [190, 0.24], [182, 0]]) baguette(part, x, 182, -PI / 2 + turn, 20, 8); }),
    ],
  });
}

export function wheel(sprite, x, y, radius) {
  piece(sprite, ramps.log[0], (part) => {
    part.ellipse(x, y, radius, radius, (px, py, u, v) => {
      const reach = hypot(u, v);
      if (reach > 0.72) return tone(ramps.beam, 0.52 - (u + v) * 0.2 + (reach > 0.9 ? 0.12 : 0));
      if (reach > 0.64) return ramps.beam[0];
      return ramps.log[0];
    });
    for (let index = 0; index < 4; index += 1) {
      const turn = 0.2 + (index * PI) / 4;
      const [dx, dy] = [cos(turn) * radius * 0.66, sin(turn) * radius * 0.66];
      part.stroke([[x - dx, y - dy], [x + dx, y + dy]], 3, (px, py, along, across) => ramps.beam[abs(across) > 0.6 ? 1 : 3]);
    }
  });
  ball(sprite, x, y, radius * 0.24, radius * 0.24, ramps.metal);
}

function fruitCart() {
  const sprite = new Sprite(148, 124);
  const crates = (y, options) => options.forEach(([x, width, columns, things], index) => crate(sprite, x, y, width, { columns, depth: 17, front: 10, seed: y + index, things }));
  // The shafts to push it, on the right.
  piece(sprite, ramps.beam[0], (part) => part.stroke([[112, 80], [130, 76], [144, 66]], 6, (x, y, along, across) => tone(ramps.beam, 0.56 - across * 0.24)));
  board(sprite, 122, 80, 6, 38, { seed: 3, base: 0.44 });
  // The back board carries a sign with an apple.
  board(sprite, 10, 22, 112, 60, { ramp: ramps.log, base: 0.24, seed: 6 });
  for (const x of [40, 86]) board(sprite, x, 9, 6, 20, { seed: x, base: 0.5 });
  piece(sprite, ramps.beam[0], (part) => part.rect(32, 2, 68, 18, (x, y, u, v) => (abs(u * 2 - 1) ** 6 + abs(v * 2 - 1) ** 6 > 1.1 ? null : ramps.plaster[v < 0.14 ? 5 : v > 0.86 || u > 0.97 ? 2 : (y * 3 + (x >> 3)) % 11 === 0 ? 3 : 4])));
  apple(sprite, 48, 12, 5.4);
  lemon(sprite, 66, 12, 6);
  apple(sprite, 84, 12, 5.4, lettuceLeaf);
  crates(23, [[13, 34, 3, (s, x, y) => orange(s, x, y, 6.4)], [49, 34, 3, (s, x, y) => tomato(s, x, y, 6.4)], [85, 34, 3, (s, x, y) => lemon(s, x, y, 6.8)]]);
  crates(48, [[12, 52, 4, (s, x, y) => apple(s, x, y, 7)], [67, 52, 4, (s, x, y) => apple(s, x, y, 7, lettuceLeaf)]]);
  planking(sprite, 8, 74, 116, 24, 8, { ramp: ramps.beam, base: 0.48, seed: 40 });
  board(sprite, 5, 73, 122, 8, { seed: 9, base: 0.64, nails: true });
  board(sprite, 6, 95, 120, 6, { seed: 15, base: 0.46 });
  priceTag(sprite, 60, 84, ramps.red);
  for (const x of [32, 98]) wheel(sprite, x, 103, 18);
  sprite.outline(THING_LINE);
  return sprite;
}

/** An umbrella seen a little from above. Pixels are sorted into its panels by their angle around the pole. */
function umbrella(sprite, x, top, radius, rise, sag, panels) {
  const folds = noise(5);
  const base = top + rise;
  piece(sprite, THING_LINE, (part) => {
    for (let py = top; py < base + sag + 8; py += 1) {
      for (let px = floor(x - radius); px <= x + radius; px += 1) {
        const v = min(1, (py + 0.5 - top) / rise);
        const reach = radius * sqrt(1 - (1 - v) ** 2);
        const across = (px + 0.5 - x) / reach;
        if (abs(across) >= 1) continue;
        const place = (Math.asin(across) / PI + 0.5) * panels.length;
        const [panel, u] = [floor(place), place % 1];
        // The rim hangs down between the ribs.
        const rim = base + sag * sqrt(1 - ((px + 0.5 - x) / radius) ** 2) + sin(PI * u) * 5 - 2;
        if (py > rim) continue;
        const ramp = panels[panel];
        let light = 0.84 - v * 0.2 - ((across + 1) / 2) * 0.24 - u * 0.1 + (folds(place * 2, py / 14) - 0.5) * 0.16;
        if (py > rim - 6) light -= 0.18;
        if (rim - py >= 6 && rim - py < 7) light -= 0.3;
        part.set(px, py, u < 0.06 && panel ? ramp[1] : tone(ramp, light));
      }
    }
  });
  ball(sprite, x, top - 1, 4, 4, ramps.yellow);
}

function umbrellaTable() {
  const sprite = new Sprite(120, 144);
  const x = 60;
  // A stool on each side.
  for (const side of [-1, 1]) {
    for (const dx of [-7, 5]) board(sprite, x + side * 42 + dx, 116, 4, 24, { base: 0.4, seed: dx + 9 });
    piece(sprite, ramps.beam[0], (part) => part.ellipse(x + side * 42, 117, 12, 5, ramps.beam[1]));
    piece(sprite, ramps.beam[0], (part) => part.ellipse(x + side * 42, 114, 12, 5, (px, py, u, v) => tone(ramps.beam, 0.76 - u * 0.14 - v * 0.14 - (floor((v + 1) * 5) % 3 === 0 ? 0.14 : 0))));
  }
  // The foot of the table, then the pole, then the round top with a cloth on it.
  piece(sprite, ramps.beam[0], (part) => part.ellipse(x, 136, 17, 5, (px, py, u, v) => tone(ramps.beam, 0.5 - u * 0.2 - v * 0.3)));
  board(sprite, x - 5, 100, 10, 36, { seed: 4, base: 0.46 });
  piece(sprite, ramps.cream[0], (part) => {
    for (let px = x - 37; px < x + 37; px += 1) {
      const u = (px + 0.5 - x) / 37;
      const top = 98 + 11 * sqrt(1 - u * u);
      // The cloth hangs in folds that get narrower towards the sides.
      const fold = Math.asin(u) * 6.5;
      const bottom = top + 11 + sin(fold) * 1.8;
      for (let py = floor(top); py < bottom; py += 1) {
        const light = 0.7 - u * 0.16 + cos(fold) * 0.15;
        part.set(px, py, bottom - py < 4 && bottom - py > 1 ? tone(ramps.red, light - 0.1) : tone(ramps.cream, light));
      }
    }
  });
  board(sprite, x - 3, 44, 6, 56, { seed: 11, base: 0.6 });
  const top = new Sprite(120, 144);
  top.ellipse(x, 98, 37, 11, (px, py, u, v) => {
    // Checked cloth, flatter towards the back.
    const check = (((px - x + 200) >> 3) + ((py + 200) >> 2)) % 2;
    if (hypot(u, v) > 0.92) return ramps.cream[4];
    return check ? ramps.red[u > 0.3 ? 3 : 4] : ramps.cream[u + v > 0.6 ? 4 : 5];
  });
  top.outline(ramps.cream[0]);
  // The pole goes through the table, so its front stays visible.
  sprite.draw(top, 0, 0);
  board(sprite, x - 3, 60, 6, 36, { seed: 11, base: 0.6 });
  // A jug, a mug and a plate of bread.
  piece(sprite, denim[0], (part) => {
    part.ellipse(39, 93, 6.5, 7, (px, py, u, v) => tone(denim, 0.68 - u * 0.3 - v * 0.2));
    part.rect(36, 82, 7, 6, (px, py, u) => tone(denim, 0.8 - u * 0.4));
    part.stroke([[43, 84], [48, 87], [45, 94]], 1.8, denim[3]);
  });
  piece(sprite, ramps.cream[0], (part) => part.ellipse(80, 98, 12, 4, (px, py, u, v) => ramps.cream[hypot(u, v) > 0.7 ? 5 : 3]));
  bun(sprite, 75, 94, 5.5);
  bun(sprite, 85, 94, 5.5);
  bun(sprite, 80, 91, 5.5);
  umbrella(sprite, x, 7, 57, 41, 9, [ramps.red, ramps.cream, ramps.red, ramps.cream, ramps.red, ramps.cream, ramps.red]);
  sprite.outline(THING_LINE);
  return sprite;
}

// ---------------------------------------------------------------- small things

function vegetableBasket() {
  const sprite = new Sprite(72, 64);
  basket(sprite, 35, 36, 64, 24, (s) => {
    for (const [x, turn, main] of [[15, -2.5, 2], [22, -1.3, 2], [17, -1.9, 3]]) leaf(s, x, 30, turn, 14, 10, { ramp: cabbageLeaf, main });
    for (const [x, y, turn] of [[49, 17, -1.65], [57, 20, -1.2]]) for (const spread of [-0.6, 0.6, 0]) frond(s, x, y, turn + spread * 1.25, 13, spread ? 3 : 4);
    carrot(s, 59, 21, 2.1, 22, 10);
    carrot(s, 49, 18, 1.9, 22, 10);
    cabbage(s, 16, 27, 10);
    pumpkin(s, 33, 27, 13, 11);
    tomato(s, 13, 36, 6);
    tomato(s, 24, 38, 5.6);
    tomato(s, 47, 38, 5.6);
  });
  sprite.outline(THING_LINE);
  return sprite;
}

function fruitBasket() {
  const sprite = new Sprite(62, 52);
  basket(sprite, 31, 26, 58, 24, (s) => {
    apple(s, 17, 14, 7.5);
    orange(s, 32, 12, 7.5);
    apple(s, 46, 15, 7.5, lettuceLeaf);
    leaf(s, 32, 7, -0.5, 9, 5, { main: 4 });
    lemon(s, 11, 23, 7);
    apple(s, 25, 23, 7.5);
    grapes(s, 40, 20);
    orange(s, 51, 25, 6);
  });
  sprite.outline(THING_LINE);
  return sprite;
}

function emptyBasket() {
  const sprite = new Sprite(56, 44);
  // A handle over the opening.
  piece(sprite, wicker[0], (part) => {
    part.stroke([[8, 20], [13, 7], [28, 3], [43, 7], [48, 20]], 4, (x, y, along, across) => wicker[floor(along * 26 + across) % 3 ? (across < 0 ? 4 : 3) : 1]);
  });
  basket(sprite, 28, 20, 52, 22);
  sprite.outline(THING_LINE);
  return sprite;
}

function wateringCan() {
  const sprite = new Sprite(50, 42);
  const { metal } = ramps;
  const shine = (px, py, along, across) => tone(metal, 0.62 - across * 0.24);
  piece(sprite, metal[0], (part) => part.stroke([[34, 14], [43, 12], [46, 21], [37, 30]], 3, shine));
  piece(sprite, metal[0], (part) => part.stroke([[20, 32], [13, 24], [8, 14]], (t) => 6.5 - t * 2, (px, py, along, across) => tone(metal, 0.56 + across * 0.24)));
  piece(sprite, metal[0], (part) => part.stroke([[3, 15], [12, 9]], 5.6, (px, py, along, across) => metal[across < 0 ? 5 : (px + py) % 2 ? 1 : 3]));
  piece(sprite, metal[0], (part) => {
    part.polygon([[18, 16], [37, 16], [39, 35], [35, 39], [20, 39], [16, 35]], (px, py, u, v) => (abs(v - 0.3) < 0.04 || abs(v - 0.78) < 0.04 ? metal[1] : u > 0.18 && u < 0.3 ? metal[5] : tone(metal, 0.74 - u * 0.46)));
  });
  piece(sprite, metal[0], (part) => part.ellipse(27.5, 15, 10, 3.6, (px, py, u, v) => (hypot(u, v) > 0.72 ? metal[4] : metal[0])));
  piece(sprite, metal[0], (part) => part.stroke([[18, 14], [21, 5], [33, 4], [37, 14]], 3, shine));
  sprite.outline(THING_LINE);
  return sprite;
}

/** Two striped boards on posts, with a lamp on each post, to close a road. */
function roadBarrier() {
  const sprite = new Sprite(116, 88);
  const [white, red] = [ramps.cream, ramps.red];
  for (const x of [20, 96]) {
    piece(sprite, THING_LINE, (part) => part.rect(x - 14, 78, 28, 6, (px, py, u, v) => tone(ramps.beam, 0.7 - v * 0.4 - u * 0.2)));
    piece(sprite, THING_LINE, (part) => part.rect(x - 4, 18, 8, 62, (px, py, u) => tone(ramps.beam, 0.86 - u * 0.5)));
    piece(sprite, THING_LINE, (part) => part.ellipse(x, 12, 6, 6.5, (px, py, u, v) => ramps.yellow[hypot(u + 0.35, v + 0.35) < 0.45 ? 5 : u + v > 0.6 ? 2 : 4]));
  }
  for (const y of [27, 51]) {
    piece(sprite, THING_LINE, (part) => part.rect(5, y, 106, 15, (px, py, u, v) => (((px + py) / 13) % 2 < 1 ? red : white)[v < 0.15 ? 5 : v > 0.8 ? 2 : py % 5 ? 4 : 3]));
  }
  return sprite;
}

// ---------------------------------------------------------------- the list

/** Something that stands on the ground with its foot at the bottom of its picture. */
const thing = (name, sprite, solid, shadow) => ({ name, sprite, foot: [sprite.width / 2, sprite.height - 2], solid, shadow });
const pair = (name, draw, radius) => [1, 2].map((number) => crop(`${name}-${number}`, draw(number), radius));

// A run of copies throws one long shadow; a fence only throws one below its posts.
const run = (name, draw, depth, shadow = null) => [null, 'left', 'right'].map((end) => {
  const [from, to] = [end === 'left' ? -8 : -24, end === 'right' ? 8 : 24];
  return thing(end ? `${name}-end-${end}` : name, draw(end), [[from, -depth, to - from, depth]], shadow ?? [[(from + to) / 2 + 2, 0, (to - from) / 2 + (end ? 5 : 6), 5]]);
});

const side = fenceSide();
const scarecrows = [
  { hat: straw, band: ramps.leaf.slice(1), peak: -2, shirt: ramps.red, trousers: denim, patches: [[-15, 82, 9, 8, ramps.yellow], [6, 74, 8, 8, denim]], seed: 4 },
  { hat: wicker, band: ramps.red, peak: 3, shirt: denim, trousers: burlap, patches: [[-14, 74, 8, 8, ramps.orange], [6, 86, 9, 8, ramps.leaf.slice(1)]], scarf: ramps.orange, hair: true, seed: 17 },
];

saveGroup('garden', [
  ...pair('carrot', carrotPlant, 14),
  ...pair('cabbage', cabbagePlant, 19),
  ...pair('lettuce', lettucePlant, 17),
  ...pair('tomato', tomatoPlant, 16),
  ...pair('corn', cornPlant, 15),
  ...pair('wheat', wheatPlant, 21),
  ...pair('pumpkin', pumpkinPlant, 21),
  ...pair('beet', beetPlant, 14),
  ...pair('sunflower', sunflower, 14),
  ...run('fence', fence, 10, [[4, -1, 12, 4]]),
  { name: 'fence-side', ...side, solid: [[-5, -48, 10, 48]], shadow: [[4, -24, 7, 26]] },
  thing('fence-gate', fenceGate(), [[-48, -10, 96, 10]], [[2, -1, 48, 5]]),
  ...run('stone-wall', stoneWall, 14),
  ...run('hedge', hedge, 16),
  ...scarecrows.map((clothes, index) => thing(`scarecrow-${index + 1}`, scarecrow(clothes), [[-7, -8, 14, 9]], [[5, -2, 26, 8]])),
  thing('stall-green', greenStall(), [[-98, -44, 196, 45]], [[6, -8, 108, 22]]),
  thing('stall-red', redStall(), [[-98, -44, 196, 45]], [[6, -8, 108, 22]]),
  thing('fruit-cart', fruitCart(), [[-62, -30, 124, 31]], [[5, -5, 66, 14]]),
  thing('umbrella-table', umbrellaTable(), [[-52, -24, 104, 25]], [[6, -8, 56, 15]]),
  thing('basket-vegetables', vegetableBasket(), [[-28, -14, 56, 15]], [[4, -3, 32, 8]]),
  thing('basket-fruit', fruitBasket(), [[-24, -12, 48, 13]], [[4, -3, 28, 7]]),
  thing('basket-empty', emptyBasket(), [[-21, -11, 42, 12]], [[4, -3, 25, 7]]),
  thing('road-barrier', roadBarrier(), [[-54, -12, 108, 13]], [[5, -3, 56, 8]]),
  thing('watering-can', wateringCan(), [[-12, -8, 24, 9]], [[4, -2, 20, 5]]),
]);
