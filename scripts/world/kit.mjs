/**
 * Drawing kit for the sprites of the world. One pixel here is one pixel in the world, where the character is 116 pixels tall.
 * The light comes from the top left. Colours come from the ramps below, dark to light, so that everything matches.
 */
export const ramps = {
  leaf: ['#16302f', '#234b43', '#33693f', '#4c8445', '#6b9f4e', '#8fb95a', '#b4d16c'],
  leafBlue: ['#122a38', '#1d4250', '#2c5c66', '#3f7673', '#578f82', '#74a98f', '#97c4a0'],
  leafAutumn: ['#4a2320', '#74392a', '#9c5a30', '#c07d38', '#d99e48', '#edbf60', '#f8dc8a'],
  leafPink: ['#43202f', '#6b384f', '#95516f', '#bd7089', '#da91a2', '#efb3bc', '#fbd7da'],
  leafPine: ['#14241c', '#20372b', '#2f4f38', '#45683f', '#5f8145', '#7f9c4c', '#a7b95c'],
  leafWillow: ['#1d3329', '#2f5339', '#477045', '#658d48', '#86a74c', '#a7c056', '#c8d873'],
  bark: ['#241c1e', '#3a2c2a', '#533e34', '#6f5440', '#8c6c4e', '#a98a62', '#c7aa7e'],
  rock: ['#2b2f33', '#43474a', '#5c605f', '#777a74', '#93948a', '#b0afa0', '#cfccba'],
  stone: ['#3a3230', '#564a46', '#73655e', '#8f8076', '#ab9c8e', '#c7baa9'],
  grass: ['#4f7038', '#618540', '#729848', '#80a64f', '#90b45a', '#a4c46a'],
  dirt: ['#7d6238', '#9b7b48', '#b5945b', '#c9aa6e', '#dcc087', '#ead39f'],
  soil: ['#3b2418', '#51311f', '#684026', '#7d5130', '#93643e', '#a97a50'],
  water: ['#1d4d61', '#2a6d7e', '#3b8695', '#57a2aa', '#82c0bf', '#b9dfd6'],
  thatch: ['#4a3826', '#6a5436', '#867046', '#a08a55', '#b8a365', '#cfbd7b', '#e2d498'],
  log: ['#351c20', '#4a2a2b', '#5f3a36', '#744b40', '#8a5e4b', '#a17558'],
  beam: ['#4f2c22', '#6f4130', '#8f5a3d', '#ab724a', '#c48d5a', '#d9a96f'],
  plank: ['#3f2a1c', '#5a3f27', '#785836', '#967347', '#b08e58', '#c9a96e'],
  roofRed: ['#4c1a12', '#74271a', '#9a3a22', '#bb512c', '#d4703c', '#e59457'],
  roofGreen: ['#1d3320', '#2c4a2a', '#3f6436', '#567d43', '#739555', '#93ad6b'],
  barnRed: ['#3c1416', '#5c1f1e', '#7c2d27', '#9b3e31', '#b65640', '#cd7556'],
  plaster: ['#8a6a45', '#b08f62', '#d0b183', '#e6cd9f', '#f3e1ba', '#fbf1d6'],
  metal: ['#1f2630', '#38434f', '#566573', '#7b8a94', '#a3b0b5', '#d0d8d8'],
  glass: ['#2c3560', '#44508a', '#5f6fae', '#8093c8', '#aabbe0', '#dfe8f5'],
  cream: ['#8f7f6c', '#b3a38c', '#d3c5ab', '#e9dec6', '#f6efdd', '#fffaf0'],
  red: ['#5a1518', '#861f20', '#b03028', '#d14a35', '#e87350', '#f7a47c'],
  yellow: ['#7a4a14', '#a86d1c', '#d09428', '#eab83c', '#f8d662', '#fdec9c'],
  orange: ['#7c3212', '#a94b16', '#d2691e', '#ec8b30', '#f8ac54', '#fdce8a'],
  blue: ['#1d2d5e', '#2b4a8c', '#3d6cb5', '#5b8fd2', '#86b3e6', '#b9d7f5'],
  purple: ['#38205a', '#54348a', '#7450b0', '#9874cc', '#ba9ce2', '#dcc8f3'],
};
/** Outline of plants and stones, and of things made by people. */
export const NATURE_LINE = '#14262b';
export const THING_LINE = '#26161a';

/** Random numbers from 0 to 1 that are the same on every run. */
export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise: returns a function (x, y) => 0..1. Divide x and y by the size of the blotches. repeat makes it tile. */
export function noise(seed, repeat = 0) {
  const own = Math.imul(seed, 1274126177);
  const wrap = (value) => (repeat ? ((value % repeat) + repeat) % repeat : value);
  const at = (x, y) => {
    let h = Math.imul(wrap(x), 374761393) ^ Math.imul(wrap(y), 668265263) ^ own;
    h = Math.imul(h ^ (h >>> 13), 1103515245);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = (x - i) * (x - i) * (3 - 2 * (x - i));
    const v = (y - j) * (y - j) * (3 - 2 * (y - j));
    const topLeft = at(i, j);
    const top = topLeft + (at(i + 1, j) - topLeft) * u;
    const bottomLeft = at(i, j + 1);
    const bottom = bottomLeft + (at(i + 1, j + 1) - bottomLeft) * u;
    return top + (bottom - top) * v;
  };
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Colour of a ramp for a brightness from 0 to 1. With mix, neighbouring colours meet in a checkered pattern instead of a hard line. */
export function tone(ramp, light, x = 0, y = 0, mix = 0) {
  const pattern = mix ? (BAYER[(y & 3) * 4 + (x & 3)] / 15 - 0.5) * mix : 0;
  const index = Math.floor(light * ramp.length + pattern);
  return ramp[Math.max(0, Math.min(ramp.length - 1, index))];
}

const colors = new Map();
function toNumber(color) {
  let value = colors.get(color);
  if (value === undefined) {
    value = parseInt(color.slice(1), 16);
    colors.set(color, value);
  }
  return value;
}
const toHex = (value) => `#${value.toString(16).padStart(6, '0')}`;

/** A see-through picture. Every paint argument is a colour, or a function that returns a colour, or null to leave the pixel alone. */
export class Sprite {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.pixels = new Int32Array(width * height).fill(-1);
  }

  has(x, y) {
    return x >= 0 && y >= 0 && x < this.width && y < this.height && this.pixels[y * this.width + x] >= 0;
  }

  get(x, y) {
    return this.has(x, y) ? toHex(this.pixels[y * this.width + x]) : null;
  }

  /** Sets one pixel. null makes it see-through again. */
  set(x, y, color) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.pixels[Math.floor(y) * this.width + Math.floor(x)] = color === null ? -1 : toNumber(color);
  }

  #paint(x, y, paint, a, b) {
    const color = typeof paint === 'function' ? paint(x, y, a, b) : paint;
    if (color) this.set(x, y, color);
  }

  /** paint(x, y, u, v): u and v run from 0 to 1 across the rectangle. */
  rect(left, top, width, height, paint) {
    for (let y = Math.round(top); y < Math.round(top + height); y += 1) {
      for (let x = Math.round(left); x < Math.round(left + width); x += 1) this.#paint(x, y, paint, (x + 0.5 - left) / width, (y + 0.5 - top) / height);
    }
  }

  /** paint(x, y, u, v): u and v run from -1 to 1, with 0 in the middle. */
  ellipse(centerX, centerY, radiusX, radiusY, paint) {
    for (let y = Math.floor(centerY - radiusY); y <= centerY + radiusY; y += 1) {
      for (let x = Math.floor(centerX - radiusX); x <= centerX + radiusX; x += 1) {
        const [u, v] = [(x + 0.5 - centerX) / radiusX, (y + 0.5 - centerY) / radiusY];
        if (u * u + v * v <= 1) this.#paint(x, y, paint, u, v);
      }
    }
  }

  /** points: [[x, y], ...]. paint(x, y, u, v): u and v run from 0 to 1 across the box around the polygon. */
  polygon(points, paint) {
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    for (let y = Math.floor(top); y <= bottom; y += 1) {
      const crossings = [];
      points.forEach(([x1, y1], index) => {
        const [x2, y2] = points[(index + 1) % points.length];
        const middle = y + 0.5;
        if ((y1 <= middle) !== (y2 <= middle)) crossings.push(x1 + ((middle - y1) / (y2 - y1)) * (x2 - x1));
      });
      crossings.sort((a, b) => a - b);
      for (let pair = 0; pair + 1 < crossings.length; pair += 2) {
        for (let x = Math.ceil(crossings[pair] - 0.5); x < crossings[pair + 1] - 0.5; x += 1) {
          this.#paint(x, y, paint, (x + 0.5 - left) / (right - left || 1), (y + 0.5 - top) / (bottom - top || 1));
        }
      }
    }
  }

  /**
   * A smooth line through the points. width: a number, or a function of the place along the line (0 to 1).
   * paint(x, y, along, across): along runs from 0 to 1, across from -1 (left or above, when the line goes down or right) to 1.
   */
  stroke(points, width, paint) {
    const path = smooth(points);
    const widthAt = typeof width === 'function' ? width : () => width;
    // For every pixel the closest point of the line counts.
    const nearest = (this.nearest ??= new Float64Array(this.width * this.height).fill(2));
    const place = (this.place ??= new Float64Array(this.width * this.height * 2));
    const touched = [];
    path.forEach(([px, py, dx, dy], index) => {
      const along = index / (path.length - 1);
      const radius = Math.max(0.5, widthAt(along) / 2);
      for (let y = Math.max(0, Math.floor(py - radius)); y <= Math.min(this.height - 1, py + radius); y += 1) {
        for (let x = Math.max(0, Math.floor(px - radius)); x <= Math.min(this.width - 1, px + radius); x += 1) {
          const ox = x + 0.5 - px;
          const oy = y + 0.5 - py;
          const distance = Math.sqrt(ox * ox + oy * oy) / radius;
          const pixel = y * this.width + x;
          if (distance > 1 || nearest[pixel] <= distance) continue;
          if (nearest[pixel] === 2) touched.push(pixel);
          nearest[pixel] = distance;
          place[pixel * 2] = along;
          place[pixel * 2 + 1] = Math.max(-1, Math.min(1, (ox * dy - oy * dx) / -radius));
        }
      }
    });
    for (const pixel of touched) {
      this.#paint(pixel % this.width, Math.floor(pixel / this.width), paint, place[pixel * 2], place[pixel * 2 + 1]);
      nearest[pixel] = 2;
    }
  }

  /** Draws another sprite on top. flip mirrors it from left to right. */
  draw(other, left, top, { flip = false } = {}) {
    for (let y = 0; y < other.height; y += 1) {
      for (let x = 0; x < other.width; x += 1) {
        const value = other.pixels[y * other.width + (flip ? other.width - 1 - x : x)];
        const [toX, toY] = [Math.round(left) + x, Math.round(top) + y];
        if (value >= 0 && toX >= 0 && toY >= 0 && toX < this.width && toY < this.height) this.pixels[toY * this.width + toX] = value;
      }
    }
  }

  /** Changes every pixel that is there: change(color, x, y) returns the new colour. */
  recolor(change) {
    for (let y = 0; y < this.height; y += 1) for (let x = 0; x < this.width; x += 1) if (this.has(x, y)) this.set(x, y, change(this.get(x, y), x, y));
  }

  /** Adds a line of one pixel around everything that is drawn. Leave a free pixel at the edge of the sprite for it. */
  outline(paint) {
    const edge = [];
    for (let y = 0; y < this.height; y += 1) {
      for (let x = 0; x < this.width; x += 1) {
        if (!this.has(x, y) && (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1))) edge.push([x, y]);
      }
    }
    for (const [x, y] of edge) this.#paint(x, y, paint, 0, 0);
  }
}

/** Points close together on a smooth line through the given ones: [x, y, direction x, direction y]. */
export function smooth(points) {
  if (points.length === 1) return [[...points[0], 1, 0], [...points[0], 1, 0]];
  const path = [];
  for (let index = 0; index < points.length - 1; index += 1) {
    const [a, b, c, d] = [points[Math.max(0, index - 1)], points[index], points[index + 1], points[Math.min(points.length - 1, index + 2)]];
    const steps = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) * 2));
    for (let step = index ? 1 : 0; step <= steps; step += 1) {
      const t = step / steps;
      const at = (axis) => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3);
      const slope = (axis) => 0.5 * (c[axis] - a[axis] + 2 * (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t + 3 * (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t);
      const length = Math.hypot(slope(0), slope(1)) || 1;
      path.push([at(0), at(1), slope(0) / length, slope(1) / length]);
    }
  }
  return path;
}

/** A small bunch of leaves, seen from above: some lobes around a middle, with a dark rim below them. shades: rim, dark, main, light. */
export function leafBunch(sprite, x, y, size, angle, [rim, dark, main, light], lobes = 5) {
  const lobe = (turn, reach, width, paint, dx = 0, dy = 0) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    sprite.stroke([[x + dx + cos * size * 0.12, y + dy + sin * size * 0.12], [x + dx + cos * reach, y + dy + sin * reach]], (t) => width * (0.55 + Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.12)) * 0.5), paint);
  };
  const turns = Array.from({ length: lobes }, (_, index) => angle + (index * 2 * Math.PI) / lobes);
  for (const turn of turns) lobe(turn, size, size * 0.86, rim, 0.6, 1.4);
  for (const turn of turns) {
    // Lobes that point to the light are lighter, and every lobe is lighter on its upper left side.
    const facing = Math.cos(turn - Math.PI * 1.25);
    lobe(turn, size * 0.92, size * 0.62, (px, py, along, across) => {
      const side = across * Math.sin(turn - Math.PI * 1.25) > 0.1;
      if (facing > 0.35) return side ? main : light;
      return facing < -0.45 ? (side ? dark : main) : (side ? dark : main);
    });
  }
  sprite.set(Math.round(x), Math.round(y), dark);
}

/**
 * Foliage made of balls: [[x, y, radius], ...], the ones at the back first. Each ball is covered with bunches of leaves that get
 * lighter towards the top left. leaf: radius of a bunch. decorate(sprite, x, y, light) can add fruit or flowers on some bunches.
 */
export function foliage(sprite, balls, { ramp, leaf = 8, seed = 1, cover = 1, lobes = 5, decorate = null }) {
  const next = random(seed);
  const [left, right] = [Math.min(...balls.map(([x, , r]) => x - r)), Math.max(...balls.map(([x, , r]) => x + r))];
  const [top, bottom] = [Math.min(...balls.map(([, y, r]) => y - r)), Math.max(...balls.map(([, y, r]) => y + r))];
  const extras = [];
  balls.forEach(([cx, cy, radius]) => {
    sprite.ellipse(cx, cy, radius, radius, (x, y, u, v) => (u * u + v * v < 0.86 ? ramp[u + v > 0.1 ? 0 : 1] : null));
    const bunches = [];
    const count = Math.round(((radius * radius) / (leaf * leaf)) * 5.2 * cover);
    for (let index = 0; index < count; index += 1) {
      const turn = next() * Math.PI * 2;
      const reach = Math.sqrt((index + 0.5) / count);
      const [u, v] = [Math.cos(turn) * reach, Math.sin(turn) * reach];
      const [x, y] = [cx + u * (radius - leaf * 0.45), cy + v * (radius - leaf * 0.45)];
      const own = 0.5 - 0.3 * u - 0.42 * v + 0.12 * Math.sqrt(Math.max(0, 1 - reach * reach));
      const whole = 0.5 - 0.34 * (((x - left) / (right - left)) * 2 - 1) - 0.5 * (((y - top) / (bottom - top)) * 2 - 1);
      bunches.push({ x, y, light: Math.max(0, Math.min(0.999, own * 0.62 + whole * 0.38 + (next() - 0.5) * 0.16)), turn: next() * 6.3, size: leaf * (0.82 + next() * 0.36) });
    }
    // The lightest bunches lie on top.
    bunches.sort((a, b) => a.light - b.light);
    for (const { x, y, light, turn, size } of bunches) {
      const main = 1 + Math.floor(light * (ramp.length - 1.6));
      leafBunch(sprite, x, y, size, turn, [ramp[Math.max(0, main - 2)], ramp[main - 1], ramp[main], ramp[Math.min(ramp.length - 1, main + 1)]], lobes);
      if (decorate) extras.push([x, y, light]);
    }
  });
  for (const [x, y, light] of extras) decorate(sprite, x, y, light, next);
}

/** A trunk or branch along the points, with bark lines. width: number or function of the place along it. */
export function bark(sprite, points, width, { ramp = ramps.bark, seed = 1, contrast = 1 } = {}) {
  const grain = noise(seed);
  sprite.stroke(points, width, (x, y, along, across) => {
    const line = grain(across * 4.5 + 20, along * 7) - 0.5;
    const light = 0.5 - across * 0.34 * contrast + line * 0.5;
    return tone(ramp, light);
  });
}

/** Blades of grass around a spot: a tuft that hides where something meets the ground. */
export function tuft(sprite, x, y, { blades = 7, height = 9, spread = 8, ramp = ramps.leaf, seed = 1 } = {}) {
  const next = random(seed);
  for (let index = 0; index < blades; index += 1) {
    const place = (index + 0.5) / blades - 0.5;
    const lean = place * 1.5 + (next() - 0.5) * 0.5;
    const tall = height * (0.6 + next() * 0.5) * (1 - Math.abs(place) * 0.6);
    const root = x + place * spread;
    const shade = 2 + Math.floor(next() * 3);
    sprite.stroke([[root, y], [root + lean * tall * 0.3, y - tall * 0.6], [root + lean * tall * 0.8, y - tall]], (t) => 2.4 * (1 - t) + 0.6, (px, py, along) => ramp[Math.min(ramp.length - 1, shade + (along > 0.55 ? 1 : 0) - (along < 0.2 ? 1 : 0))]);
  }
}
