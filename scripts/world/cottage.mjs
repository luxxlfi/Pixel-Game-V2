import { NATURE_LINE, Sprite, THING_LINE, leafBunch, noise, ramps, random, tuft } from './kit.mjs';
import { saveGroup } from './atlas.mjs';

const slate = ['#1c2736', '#2c3d50', '#40586d', '#597488', '#7a95a5', '#a4bac3'];
const iron = ['#15141b', '#26252f', '#3b3a46', '#585864', '#80818b', '#b3b5ba'];
const greenIron = ['#13251f', '#1f3c30', '#305945', '#48785a', '#6b9a74', '#a1c49c'];
const clay = ['#4a2018', '#70331f', '#97482a', '#b9623a', '#d5804f', '#eba878'];
const shutter = ['#16302a', '#22493a', '#2f6640', '#458247', '#649e50', '#8dbb63'];
const glow = ['#a9541a', '#d98324', '#f2aa35', '#fbcb55', '#fee58c', '#fff8d2'];
const stoneRamp = ['#3a3230', '#5d5049', '#7f7168', '#9c8d80', '#b8a998', '#d2c5b2', '#e6dcc9'];

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
/** Colour of a ramp by its number, which may be a fraction or lie outside the ramp. */
const shade = (ramp, index) => ramp[clamp(Math.floor(index), 0, ramp.length - 1)];

// ---- Materials. Each returns a function that gives the colour of a spot on the material.

/** Stones in rows with dark joints. x and y are pixels on the wall, light makes them lighter or darker. */
function masonry(seed, { row = 14, width = 24, ramp = stoneRamp } = {}) {
  const pick = noise(seed);
  const spots = noise(seed + 1);
  return (x, y, light = 0) => {
    const flatY = Math.floor(y + spots(x / 22, y / 60) * 3);
    const j = Math.floor(flatY / row);
    const edge = (i) => Math.round((i + (j & 1) * 0.5 + (pick(i, j * 7) - 0.5) * 0.55) * width);
    let i = Math.floor(x / width) - 2;
    while (edge(i + 1) <= x) i += 1;
    const [left, right] = [Math.floor(x) - edge(i), edge(i + 1) - 1 - Math.floor(x)];
    const [above, below] = [flatY - j * row, (j + 1) * row - 1 - flatY];
    if (right <= 0 || below <= 0 || Math.min(left, right - 1) + Math.min(above, below - 1) < 2) return shade(ramp, 0.4 + light * 0.5);
    let index = 2.9 + pick(i, j * 7 + 3) * 1.5 + light + (spots(x / 4, y / 3) - 0.5) * 1.3;
    if (above === 0 || (left === 0 && below > 3)) index += 1.1;
    if (below === 1 || right === 1) index -= 1.2;
    return shade(ramp, index);
  };
}

/** Wood with grain that runs down (vertical) or to the right. across: 0 to 1 over the width of the piece. */
function grain(seed, { ramp = ramps.beam, vertical = false, light = 0 } = {}) {
  const lines = noise(seed);
  return (x, y, across = 0.5) => {
    const [over, along] = vertical ? [x, y] : [y, x];
    const vein = lines(over * 0.8, along / 15) - 0.5;
    const fine = lines(over * 1.9 + 40, along / 6) - 0.5;
    return shade(ramp, 3 + light + vein * 2.6 + fine * 0.9 - (across - 0.5) * 1.1);
  };
}

/** Roof tiles with a rounded lower end. u runs along the eave, v down the slope. */
function tiles(seed, { ramp = ramps.roofRed, width = 18, row = 15, round = 4 } = {}) {
  const pick = noise(seed);
  const wear = noise(seed + 1);
  return (u, v, light = 0) => {
    const j = Math.floor(v / row);
    const down = v - j * row;
    const moved = u + (j & 1) * width * 0.5 + pick(5, j) * 3;
    const i = Math.floor(moved / width);
    const side = moved - i * width;
    const bend = Math.abs((side + 0.5) / width - 0.5) * 2;
    const end = row - 1.2 - round * bend ** 3 - pick(i, j + 50) * 1.5;
    if (down > end) return shade(ramp, 0.3 + light * 0.4);
    if (side < 1) return shade(ramp, 1 + light * 0.6);
    const own = pick(i, j);
    let index = 2.35 + own * 1.35 + light + (wear(u / 7, v / 9) - 0.5) * 0.6;
    if (own > 0.93) index += 0.8;
    if (down < 2.5) index -= 1.1;
    if (end - down < 2.2) index += 0.9;
    else if (side < 3.5) index += 0.6;
    else if (side > width - 3) index -= 0.7;
    return shade(ramp, index);
  };
}

const plasterSpots = noise(71);
/** Plaster with patches and short trowel marks. */
function plaster(x, y, light = 0) {
  const patch = plasterSpots(x / 26, y / 17) - 0.5;
  const mark = plasterSpots(x / 9 + 50, y * 0.7);
  let index = 4.35 + patch * 1.5 + light;
  if (mark > 0.86) index -= 0.9;
  else if (mark < 0.1) index += 0.7;
  return shade(ramps.plaster, index);
}

// ---- Parts

/** A beam or board with a dark line around it. */
function beam(sprite, x, y, width, height, { seed = 1, ramp = ramps.beam, light = 0 } = {}) {
  const vertical = height > width;
  const wood = grain(seed, { ramp, vertical, light });
  sprite.rect(x, y, width, height, (px, py, u, v) => {
    const [left, top, right, bottom] = [px - x, py - y, x + width - 1 - px, y + height - 1 - py];
    if (Math.min(left, right) === 0 || Math.min(top, bottom) === 0) return Math.min(left, right) + Math.min(top, bottom) === 0 ? null : ramp[0];
    if (top === 1 || (vertical && left === 1)) return shade(ramp, 4.4 + light);
    if (bottom === 1 || (vertical && right === 1)) return shade(ramp, 1.4 + light);
    return wood(px, py, vertical ? u : v);
  });
}

function slantedBeam(sprite, from, to, width, seed, light = 0) {
  const lines = noise(seed);
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  sprite.stroke([from, to], width, (x, y, along, across) => {
    if (Math.abs(across) > 0.84) return ramps.beam[0];
    return shade(ramps.beam, 3 + light - across * 1.2 + (lines(across * width * 0.5 + 9, (along * length) / 14) - 0.5) * 2.4);
  });
}

function nail(sprite, x, y) {
  sprite.set(x, y, ramps.beam[0]);
  sprite.set(x - 1, y - 1, ramps.beam[5]);
}

/**
 * A round body seen from slightly above: barrel, pot, ring of a well. radius(v) is half its width at height v (0 top, 1 bottom).
 * paint(x, y, turn, v, side): turn runs from 0 to 1 around the front, side from -1 to 1.
 */
function drum(sprite, centerX, top, height, curve, radius, paint) {
  const widest = Math.max(radius(0), radius(0.5), radius(1));
  for (let y = Math.floor(top); y <= top + height + curve; y += 1) {
    for (let x = Math.floor(centerX - widest); x <= centerX + widest; x += 1) {
      const offset = x + 0.5 - centerX;
      const v = (y + 0.5 - top - curve * Math.sqrt(Math.max(0, 1 - (offset / widest) ** 2))) / height;
      if (v < 0 || v > 1 || Math.abs(offset) >= radius(v)) continue;
      const side = offset / radius(v);
      const color = paint(x, y, Math.asin(side) / Math.PI + 0.5, v, side);
      if (color) sprite.set(x, y, color);
    }
  }
}

/** Light on a round body: brightest a little to the left, dark at the right. */
const roundLight = (side) => 0.7 - Math.abs(side + 0.4) ** 1.6 * 1.7;

function water(sprite, x, y, radiusX, radiusY, seed = 1) {
  const waves = noise(seed);
  sprite.ellipse(x, y, radiusX, radiusY, (px, py, u, v) => {
    const wave = waves(px / 9, py / 1.6);
    // The edge at the back lies in the shadow of the wall.
    if (v < -0.5 + (1 - Math.abs(u)) * 0.12) return ramps.water[1];
    if (wave > 0.76) return ramps.water[u < 0.2 ? 5 : 4];
    return shade(ramps.water, 2.2 + v * 0.8 - u * 0.5 + wave * 0.9);
  });
}

/** A flower seen from the front: five petals around a heart, which is brown in a yellow flower. */
function blossom(sprite, x, y, size, ramp, { turn = -Math.PI / 2 } = {}) {
  const petals = 5;
  const [heart, heartShadow] = ramp === ramps.yellow ? [ramps.orange[1], ramps.orange[0]] : [ramps.yellow[4], ramps.orange[2]];
  // Every petal has its own dark rim, so that they do not melt into one blob.
  const petal = (index, grow, paint) => {
    const angle = turn + (index * 2 * Math.PI) / petals;
    const [reach, radius] = [size * 0.6, size * 0.42 + grow];
    sprite.ellipse(x + 0.5 + Math.cos(angle) * reach, y + 0.5 + Math.sin(angle) * reach, radius, radius, paint(angle));
  };
  for (let index = 0; index < petals; index += 1) petal(index, 1, () => ramp[1]);
  for (let index = 0; index < petals; index += 1) {
    petal(index, 0.5, () => ramp[2]);
    petal(index, -0.1, (angle) => (px, py, u, v) => ramp[u + v < -0.2 ? 5 : Math.cos(angle - Math.PI * 1.25) > -0.2 ? 4 : 3]);
  }
  const middle = Math.max(1, Math.round(size * 0.3));
  sprite.ellipse(x + 0.5, y + 0.5, middle, middle, (px, py, u, v) => (u + v > 0.5 ? heartShadow : heart));
}

/** A row of plants: bunches of leaves in a mound with flowers on top. flowers: list of ramps that take turns. */
function flowerBed(sprite, x, y, width, height, { flowers, seed = 1, leaf = 6, bloom = 5, gap = 11, hang = 0 }) {
  const next = random(seed);
  const spots = [];
  for (let row = 0; row < 3; row += 1) {
    for (let place = x + leaf * 0.5; place <= x + width - leaf * 0.5; place += leaf * 0.95) {
      const side = ((place - x) / width) * 2 - 1;
      const mound = height * (1 - 0.45 * side * side);
      spots.push([place + (next() - 0.5) * 3, y - mound * (0.85 - row * 0.36) + (next() - 0.5) * 3, 3.6 - row * 0.8 - side * 0.5]);
    }
  }
  for (const [px, py, light] of spots) {
    const main = clamp(Math.floor(light + next() * 0.9), 2, 5);
    leafBunch(sprite, px, py, leaf, next() * 6, [ramps.leaf[main - 2], ramps.leaf[main - 1], ramps.leaf[main], ramps.leaf[main + 1]]);
  }
  for (let place = x + 6; place < x + width - 4 && hang; place += 14 + next() * 9) {
    sprite.stroke([[place, y - 2], [place + next() * 4 - 2, y + hang * (0.5 + next() * 0.5)]], 2, ramps.leaf[2]);
    leafBunch(sprite, place + 1, y + hang * 0.6, leaf * 0.7, next() * 6, [ramps.leaf[0], ramps.leaf[2], ramps.leaf[3], ramps.leaf[4]]);
  }
  const count = Math.round(width / gap);
  for (let index = 0; index < count; index += 1) {
    const side = ((index + 0.5) / count) * 2 - 1;
    const lift = index % 2 ? 0.5 : 0.95;
    blossom(sprite, Math.round(x + ((index + 0.5) / count) * width), Math.round(y - height * lift * (1 - 0.35 * side * side)), bloom, flowers[index % flowers.length], { turn: next() * 6 });
  }
}

/** Lantern of iron and warm glass; x is its middle. */
function lantern(sprite, x, top, width, height) {
  const [roofEnd, glassEnd] = [top + Math.round(height * 0.32), top + Math.round(height * 0.86)];
  const metal = (px, py, u) => shade(iron, 3.6 - u * 2.4);
  sprite.ellipse(x, top + 2, 2.6, 2.6, metal);
  sprite.polygon([[x - width * 0.16, top + 3], [x + width * 0.16, top + 3], [x + width * 0.3, top + height * 0.16], [x + width / 2, roofEnd], [x - width / 2, roofEnd], [x - width * 0.3, top + height * 0.16]], (px, py, u, v) => shade(iron, 4.2 - u * 2.8 - (v > 0.86 ? 1.5 : 0)));
  const half = (y) => width * (0.4 - 0.1 * ((y - roofEnd) / (glassEnd - roofEnd)));
  for (let y = roofEnd; y < glassEnd; y += 1) {
    const reach = Math.round(half(y));
    sprite.rect(x - reach, y, reach * 2, 1, (px, py) => {
      const side = px + 0.5 - x;
      if (Math.abs(side) > reach - 2) return iron[side < 0 ? 2 : 1];
      if (width > 24 && Math.abs(Math.abs(side) - reach * 0.42) < 1) return iron[1];
      const far = Math.hypot(side / reach, (y - (roofEnd + glassEnd) / 2 - 1) / (height * 0.3));
      return shade(glow, 5.7 - far * 3.6);
    });
  }
  sprite.rect(x - width * 0.36, glassEnd, width * 0.72, Math.max(2, height * 0.08), metal);
  sprite.rect(x - width * 0.16, glassEnd + Math.max(2, height * 0.08), width * 0.32, 2, iron[1]);
}

/** A window with panes, and if wanted shutters and a box of flowers. x is the middle of the glass. */
function windowPart(sprite, x, top, width, height, { arched = false, shutters = 0, flowers = null, seed = 1 }) {
  const left = x - width / 2;
  const inside = (px, py, grow) => {
    const [dx, dy] = [px + 0.5 - x, py + 0.5 - top];
    if (Math.abs(dx) > width / 2 + grow || dy < -grow || dy > height + grow) return false;
    return !arched || dy > width / 2 || Math.hypot(dx, dy - width / 2) <= width / 2 + grow;
  };
  const wood = grain(seed, { ramp: ramps.beam, vertical: true });
  const bar = Math.round(top + height * (arched ? 0.5 : 0.42));
  sprite.rect(left - 7, top - 7, width + 14, height + 14, (px, py) => {
    if (inside(px, py, 0)) {
      const [dx, dy] = [px + 0.5 - x, py - top];
      if (!inside(px, py, -1)) return ramps.beam[0];
      if (Math.abs(dx) < 2 || (py >= bar && py < bar + 3)) return ramps.beam[Math.abs(dx) < 2 ? (dx < -1 ? 4 : 3) : py === bar ? 4 : 2];
      // Curtains hang in the upper corners, the light falls across the glass in slanted bands.
      const drape = Math.abs(dx) / (width / 2) - 0.42 - 0.5 * (dy / (height * 0.62)) ** 2;
      if (drape > 0 && dy < height * 0.62) return drape < 0.07 ? ramps.cream[1] : ramps.cream[(px & 3) === 0 ? 2 : dy < 5 ? 3 : 4];
      const band = (((px + py * 0.8 - left) % 26) + 26) % 26;
      return shade(ramps.glass, (dy < 4 ? 0.6 : 1.5) + (dy / height) * 1.4 + (band < 5 ? 1.7 : band < 8 ? 0.8 : 0));
    }
    if (!inside(px, py, 6)) return null;
    if (!inside(px, py, 5)) return ramps.beam[0];
    return inside(px + 1, py + 1, 5) && !inside(px - 1, py - 1, 5) ? ramps.beam[5] : wood(px, py, (px - left) / width);
  });
  for (const side of shutters ? [-1, 1] : []) {
    const start = side < 0 ? left - 6 - shutters : left + width + 6;
    const [shutterTop, tall] = [top + (arched ? 5 : -2), height + (arched ? -3 : 4)];
    sprite.rect(start, shutterTop, shutters, tall, (px, py) => {
      const [dx, dy] = [px - start, py - shutterTop];
      const edge = Math.min(dx, dy, shutters - 1 - dx, tall - 1 - dy);
      if (edge === 0) return shutter[0];
      const middle = Math.abs(dy - Math.floor(tall / 2)) < 2;
      if (edge < 4 || middle) return shutter[(dx === 1 || dy === 1 ? 5 : dx > shutters - 4 || dy > tall - 4 ? 2 : 4) - (side > 0 ? 1 : 0)];
      if (edge === 4) return shutter[1];
      return shutter[[4, 3, 2, 1][dy & 3]];
    });
    for (const hinge of [0.2, 0.78]) sprite.rect(side < 0 ? start + shutters - 5 : start, shutterTop + tall * hinge, 5, 2, iron[1]);
  }
  beam(sprite, left - 9, top + height + 4, width + 18, 6, { seed: seed + 1, light: 0.6 });
  if (!flowers) return;
  const [boxLeft, boxTop, boxWidth] = [left - 11, top + height + 12, width + 22];
  for (const place of [boxLeft + 6, boxLeft + boxWidth - 11]) sprite.rect(place, boxTop + 12, 5, 7, (px, py, u) => (u < 0.7 ? ramps.beam[2] : ramps.beam[0]));
  beam(sprite, boxLeft, boxTop, boxWidth, 14, { seed: seed + 2, ramp: ramps.beam });
  sprite.rect(boxLeft + 2, boxTop + 7, boxWidth - 4, 1, ramps.beam[1]);
  for (const place of [boxLeft + 4, boxLeft + boxWidth - 4]) nail(sprite, place, boxTop + 4);
  flowerBed(sprite, boxLeft + 1, boxTop, boxWidth - 2, 11, { flowers, seed: seed + 3, leaf: 5.5, bloom: 4.4, gap: 11, hang: 8 });
}

// ---- The cottage

const COTTAGE = { width: 484, height: 484, middle: 174, wallLeft: 24, wallRight: 324, ground: 464, wingRight: 460, wingGround: 450, deep: 112, door: 207, sill: 454 };

/** Height of the front edge of the roof: steep at the top, a little flatter at the eaves. */
const rake = (x) => {
  const away = Math.abs(x + 0.5 - COTTAGE.middle);
  return 126 + 1.25 * away - 0.00122 * away * away;
};

/** Something drawn apart from the rest, so that it gets its own dark line where it covers other parts. */
function layer(target, draw) {
  const part = new Sprite(target.width, target.height);
  draw(part);
  part.outline(THING_LINE);
  target.draw(part, 0, 0);
}

function wing(sprite) {
  const { wallRight, wingRight, wingGround } = COTTAGE;
  const stones = masonry(31, { row: 11, width: 21 });
  layer(sprite, (part) => {
    part.rect(wallRight - 10, 296, wingRight - wallRight + 10, wingGround - 296, (x, y) => {
      if (y >= 420) return stones(x, y - 420, -0.4 - (y > 444 ? 0.6 : 0));
      // Shadow of the big house on the left and of the roof above.
      const shadow = (x < wallRight + 11 ? -1.2 : 0) + (y < 328 ? -1.3 : y < 332 ? -0.6 : 0);
      return plaster(x, y, -0.35 + shadow);
    });
    beam(part, wallRight - 10, 414, wingRight - wallRight + 12, 9, { seed: 32, light: -0.4 });
    beam(part, wingRight - 14, 300, 14, 116, { seed: 33, light: -0.5 });
    windowPart(part, 385, 340, 42, 50, { shutters: 21, flowers: [ramps.red, ramps.yellow, ramps.leafPink], seed: 34 });
  });
  const roof = tiles(41, { width: 17, row: 16 });
  layer(sprite, (part) => {
    part.polygon([[300, 178], [464, 178], [476, 308], [300, 308]], (x, y) => {
      const lean = ((y - 178) / 130) * 12;
      const light = -0.2 + (y < 200 ? 0.4 : 0) - (x < 350 ? 0.9 : 0);
      return x > 458 + lean ? shade(ramps.roofRed, (y - 176) % 16 < 2 ? 0 : x > 461 + lean ? 1.6 : 3.4) : roof(x, y - 180, light);
    });
    beam(part, 300, 306, 175, 9, { seed: 42, light: -0.3 });
  });
  layer(sprite, (part) => {
    for (let x = 330; x < 466; x += 17) {
      part.rect(x, 171, 17, 11, (px, py, u, v) => shade(ramps.roofRed, u < 0.07 ? 0 : 4.6 - v * 2.6 - (u > 0.85 ? 0.8 : 0)));
    }
  });
}

function mainRoof(sprite) {
  const { middle, deep } = COTTAGE;
  const roof = tiles(51, { width: 19, row: 19, round: 3.5 });
  const uneven = noise(52);
  layer(sprite, (part) => {
    part.rect(6, 0, 336, 320, (x, y) => {
      const depth = rake(x) - y - 0.5;
      const away = Math.abs(x + 0.5 - middle);
      // The tiles at the back and at the eaves do not end in a straight line.
      const tile = depth / 19;
      const bend = Math.abs((tile % 1) - 0.5) * 2;
      if (depth < 0 || depth > deep - uneven(Math.floor((away * 1.38) / 19), 9) * 4 || away > 167 - 3 * bend ** 3 - uneven(Math.floor(tile), 1) * 2) return null;
      if (away > 162) return shade(ramps.roofRed, tile % 1 < 0.1 ? 0.5 : (x < middle ? 3.9 : 1.7) + uneven(Math.floor(tile), 2));
      const chimneyShadow = x > 108 && x < 132 && y < rake(x) - 50 && y > rake(x) - 100 + (x - 108) ? -1.1 : 0;
      return roof(depth, away * 1.38, (x < middle ? 0.55 : -0.35) + chimneyShadow + (depth > deep - 3 ? 0.6 : 0));
    });
  });
  // Rounded tiles over the ridge.
  layer(sprite, (part) => {
    for (let index = 0; index < 7; index += 1) {
      const top = 8 + index * 17;
      part.rect(middle - 9, top, 18, 18, (x, y, u, v) => {
        if (v > 0.9) return ramps.roofRed[0];
        const light = 4.9 - Math.abs(u - 0.3) * 4 - (v < 0.16 ? 1.2 : 0) + (v > 0.76 ? 0.8 : 0) + ((index * 5) % 3) * 0.25;
        return shade(ramps.roofRed, light);
      });
    }
  });
}

function chimney(sprite) {
  const stones = masonry(61, { row: 12, width: 20 });
  layer(sprite, (part) => {
    part.rect(62, 52, 44, 150, (x, y) => (y < rake(x) - 54 ? stones(x - 62, y - 52, x < 70 ? 0.6 : x > 94 ? -1 : -0.1) : null));
    part.rect(62, 62, 44, 6, (x, y, u, v) => shade(stoneRamp, 1.6 - v));
    // A strip of lead where it goes through the roof.
    part.rect(62, 130, 44, 80, (x, y) => (y < rake(x) - 54 && y > rake(x) - 60 ? shade(iron, y > rake(x) - 56 ? 1 : 4 - (x - 62) / 22) : null));
  });
  layer(sprite, (part) => {
    part.rect(56, 34, 56, 29, (x, y, u) => {
      if (y < 53) {
        const hole = x > 63 && x < 104 && y > 38 && y < 49;
        return hole ? (y < 43 ? stones(x, y, -2.2) : iron[0]) : shade(stoneRamp, 6.2 - u * 1.4 - ((x - 56) % 19 === 0 ? 2 : 0));
      }
      return stones(x + 5, y - 52, u > 0.8 ? -0.6 : 0.5);
    });
  });
}

function gableWall(sprite) {
  const { middle, wallLeft, wallRight, ground } = COTTAGE;
  const stones = masonry(81, { row: 12, width: 23 });
  layer(sprite, (part) => {
    part.rect(wallLeft, 126, wallRight - wallLeft, ground - 126, (x, y) => {
      const under = y - rake(x);
      if (under < 0) return null;
      if (y >= 432) return stones(x, y - 432, (x < 60 ? 0.4 : x > 290 ? -0.6 : 0) - (y > 458 ? 0.7 : 0));
      const shadow = under < 24 ? -1.4 : under < 28 ? -0.7 : 0;
      const beamShadow = y >= 299 && y < 304 ? -1 : 0;
      return plaster(x, y, Math.min(shadow, beamShadow) + (x < middle ? 0.2 : -0.1));
    });
    bareBricks(part, 291, 404, 19, 15, 77);
    bareBricks(part, 62, 312, 20, 9, 78);
    slantedBeam(part, [82, 290], [130, 190], 10, 82, 0.2);
    slantedBeam(part, [266, 290], [218, 190], 10, 83, -0.3);
    beam(part, middle - 6, 140, 12, 52, { seed: 84 });
    beam(part, middle - 56, 186, 112, 11, { seed: 85, light: -0.2 });
    beam(part, wallLeft, 298, 14, 128, { seed: 86, light: 0.3 });
    beam(part, wallRight - 14, 298, 14, 128, { seed: 87, light: -0.4 });
    beam(part, wallLeft - 2, 284, wallRight - wallLeft + 4, 15, { seed: 88 });
    for (const x of [wallLeft + 7, 84, 174, 264, wallRight - 7]) for (const y of [289, 294]) nail(part, x, y);
    beam(part, wallLeft - 2, 425, wallRight - wallLeft + 4, 9, { seed: 89 });
    // The gable above the wide beam, cut off by the roof on both sides.
    part.recolor((color, x, y) => (y < rake(x) ? null : color));
  });
  windowPart(sprite, middle, 211, 36, 46, { arched: true, shutters: 18, flowers: [ramps.yellow, ramps.red], seed: 91 });
  windowPart(sprite, 90, 344, 44, 54, { shutters: 22, flowers: [ramps.leafPink, ramps.yellow, ramps.red], seed: 95 });
}

/** A spot where the plaster has come off and the bricks show. */
function bareBricks(sprite, x, y, radiusX, radiusY, seed) {
  const bricks = masonry(seed, { row: 7, width: 13, ramp: [ramps.plaster[0], ...clay.slice(2), ramps.plaster[2]] });
  const edge = noise(seed + 1);
  const bare = (px, py) => Math.hypot((px - x) / radiusX, (py - y) / radiusY) + (edge(px / 6, py / 5) - 0.5) * 0.7 < 0.85;
  sprite.rect(x - radiusX * 1.3, y - radiusY * 1.3, radiusX * 2.6, radiusY * 2.6, (px, py) => {
    if (!bare(px, py)) return bare(px, py - 1) || bare(px - 1, py) ? ramps.plaster[5] : null;
    return bare(px, py - 2) && bare(px - 1, py) ? bricks(px, py, -0.4) : ramps.plaster[0];
  });
}

/** Ends of the tiles and the board below them along the front edge of the roof. */
function roofEdge(sprite) {
  const wood = noise(101);
  layer(sprite, (part) => {
    part.rect(6, 120, 336, 210, (x, y) => {
      const under = y + 0.5 - rake(x);
      if (under < -5 || under >= 17) return null;
      const away = Math.abs(x + 0.5 - COTTAGE.middle);
      const right = x > COTTAGE.middle ? -0.7 : 0.4;
      if (under < 3) return shade(ramps.roofRed, away % 14 < 1.5 ? 0 : 3.8 + right - (under > 1 ? 1.2 : 0));
      if (under < 4) return ramps.beam[0];
      if (under < 6) return shade(ramps.beam, 5 + right);
      if (under > 15.5) return ramps.beam[1];
      return shade(ramps.beam, 3.3 + right + (wood(under * 0.8, away / 16) - 0.5) * 2.4);
    });
  });
  // A wooden point where both boards meet.
  layer(sprite, (part) => {
    const { middle } = COTTAGE;
    part.polygon([[middle - 9, 122], [middle + 9, 122], [middle + 9, 146], [middle, 156], [middle - 9, 146]], (x, y, u) => grain(103, { vertical: true, light: 0.4 })(x, y, u));
    part.ellipse(middle, 137, 3.5, 3.5, (x, y, u, v) => ramps.beam[u + v > 0 ? 1 : 0]);
  });
}

function doorPart(sprite) {
  const { door, sill } = COTTAGE;
  const [half, tall, rim] = [44, 140, 13];
  const spring = sill - tall + half;
  const reach = (x, y) => (y < spring ? Math.hypot(x + 0.5 - door, y + 0.5 - spring) : Math.abs(x + 0.5 - door));
  const pick = noise(111);
  const wood = grain(112, { ramp: ramps.beam, vertical: true, light: -0.2 });
  layer(sprite, (part) => {
    part.rect(door - half - rim, spring - half - rim, (half + rim) * 2, tall + rim, (x, y) => {
      const far = reach(x, y) - half;
      if (far < 0 || far > rim) return null;
      const side = x < door ? 0 : 1;
      const [length, block] = y < spring ? [(Math.atan2(spring - y, x + 0.5 - door) / Math.PI) * 172, 19] : [(y - spring) + side * 400 + 200, 16];
      const [place, index] = [((length % block) + block) % block, Math.floor(length / block)];
      if (place < 1.3) return stoneRamp[1];
      let light = 3.6 + pick(index, 1) * 1.3 + (side ? -0.3 : 0.3) + (pick(x / 4, y / 4) - 0.5) * 1.2;
      if (far > rim - 2) light += side && y > spring - 20 ? -0.8 : 1;
      if (far < 2) light -= side ? -0.4 : 1.3;
      return shade(stoneRamp, light);
    });
  });
  sprite.rect(door - half, sill - tall, half * 2, tall, (x, y) => {
    const far = half - reach(x, y);
    if (far < 0) return null;
    if (far < 1.2) return THING_LINE;
    // The opening is deep: its left side and the arch throw a shadow on the door.
    const shadow = far < 4 || (x < door - half + 7) ? 1 : 0;
    const plank = (x - door + half) % 15;
    if (plank === 0) return ramps.beam[0];
    const color = wood(x, y, 0.2 + plank / 24);
    const index = ramps.beam.indexOf(color) + (plank === 1 ? 1 : 0) - shadow;
    return ramps.beam[clamp(index, 0, 5)];
  });
  // Iron bands with a pointed end, on the hinge side.
  for (const y of [sill - 104, sill - 28]) {
    sprite.rect(door - half + 2, y - 3, 62, 7, (x, py) => {
      const [along, off] = [x - door + half - 2, Math.abs(py - y)];
      if (off > 3 - Math.max(0, along - 54) / 2.6) return null;
      if (off === 3) return iron[0];
      return along % 14 === 7 && off < 2 ? iron[4] : iron[py < y ? 3 : 2];
    });
  }
  // A little round window.
  sprite.ellipse(door, sill - 88, 12, 12, ramps.beam[0]);
  sprite.ellipse(door, sill - 88, 11, 11, (x, y, u, v) => ramps.beam[u + v < -0.2 ? 5 : 3]);
  sprite.ellipse(door, sill - 88, 7.5, 7.5, (x, y, u, v) => (Math.abs(x + 0.5 - door) < 1 || Math.abs(y + 0.5 - sill + 88) < 1 ? ramps.beam[1] : glow[u + v < -0.2 ? 4 : 2]));
  // Handle on its plate.
  sprite.rect(door + 28, sill - 72, 8, 18, (x, y, u, v) => iron[u < 0.2 || v < 0.1 ? 3 : 1]);
  sprite.ellipse(door + 32, sill - 65, 3.6, 3.6, (x, y, u, v) => (u + v < -0.3 ? ramps.yellow[4] : ramps.yellow[2]));
  layer(sprite, (part) => {
    const stones = masonry(115, { row: 14, width: 29 });
    part.rect(door - 60, sill, 120, 13, (x, y, u, v) => {
      if ((x === door - 60 || x === door + 59) && v < 0.2) return null;
      return v < 0.12 ? stoneRamp[2] : v > 0.88 ? stoneRamp[6] : stones(x - door + 60, y - sill, 1.5 - u * 0.7);
    });
    part.rect(door - 60, sill + 13, 120, 11, (x, y, u) => stones(x - door + 74, y - sill + 1, -0.7 - u * 0.5));
  });
}

function wallLantern(sprite, x, y) {
  layer(sprite, (part) => {
    part.rect(x + 9, y - 4, 4, 16, iron[2]);
    part.stroke([[x + 11, y + 4], [x + 6, y - 5], [x, y - 3]], 2.4, iron[3]);
    lantern(part, x, y, 19, 32);
  });
}

function ivy(sprite, stems, seed) {
  const next = random(seed);
  const leaves = [];
  for (const [points, reach] of stems) {
    sprite.stroke(points, 2.4, ramps.bark[1]);
    for (let index = 0; index < points.length - 1; index += 1) {
      const [[x1, y1], [x2, y2]] = [points[index], points[index + 1]];
      const count = Math.round(Math.hypot(x2 - x1, y2 - y1) / 3.6);
      for (let step = 0; step < count; step += 1) {
        const t = step / count;
        const off = (next() - 0.5) * 2;
        leaves.push([x1 + (x2 - x1) * t + off * reach, y1 + (y2 - y1) * t + (next() - 0.5) * 8, 3.5 - off * 1.1 + (next() - 0.5) * 1.6]);
      }
    }
  }
  leaves.sort((a, b) => a[2] - b[2]);
  for (const [x, y, light] of leaves) {
    const main = clamp(Math.round(light), 1, 5);
    leafBunch(sprite, x, y, 4.6 + next() * 2, next() * 6, [ramps.leaf[Math.max(0, main - 2)], ramps.leaf[main - 1], ramps.leaf[main], ramps.leaf[main + 1]]);
  }
}

function cottage() {
  const { width, height, wallLeft, wallRight, ground, wingRight, wingGround, door } = COTTAGE;
  const sprite = new Sprite(width, height);
  wing(sprite);
  mainRoof(sprite);
  chimney(sprite);
  gableWall(sprite);
  roofEdge(sprite);
  doorPart(sprite);
  wallLantern(sprite, 287, 340);
  const leaves = new Sprite(width, height);
  ivy(leaves, [
    [[[452, 446], [455, 420], [449, 392], [456, 366], [451, 340], [457, 316], [452, 300]], 6],
    [[[452, 398], [440, 384], [434, 366]], 4],
    [[[454, 350], [441, 338], [428, 327], [414, 326]], 4],
    [[[454, 442], [438, 434], [424, 438], [412, 434]], 5],
    [[[455, 312], [464, 298], [460, 282]], 4],
  ], 121);
  leaves.outline(NATURE_LINE);
  sprite.draw(leaves, 0, 0);
  const next = random(131);
  for (let x = wallLeft + 4; x < wingRight; x += 11 + next() * 9) {
    if (Math.abs(x - door) < 72) continue;
    tuft(sprite, x, (x < wallRight + 6 ? ground : wingGround) + 2, { height: 9 + next() * 7, spread: 12, seed: Math.round(x) });
  }
  return sprite;
}

// ---- Things along the street

/** places: where the flowers are, the ones at the back first. */
function flowerPot(ramp, seed, places) {
  const sprite = new Sprite(54, 62);
  const next = random(seed);
  drum(sprite, 27, 39, 16, 4, (v) => 17 - v * 4, (x, y, turn, v, side) => {
    const light = 3 + roundLight(side) + (next() - 0.5) * 0.5;
    if (v < 0.4) return shade(clay, light - 1.2);
    return shade(clay, v > 0.6 && v < 0.7 ? light + 0.9 : light);
  });
  drum(sprite, 27, 36, 7, 4, () => 19, (x, y, turn, v, side) => shade(clay, 3.5 + roundLight(side) + (v < 0.25 ? 1 : v > 0.8 ? -1.4 : 0)));
  const plant = new Sprite(54, 62);
  for (const [x, y, main] of [[13, 34, 3], [40, 34, 3], [21, 36, 3], [33, 36, 2], [10, 26, 4], [44, 26, 3], [15, 18, 4], [39, 18, 4], [27, 14, 5], [27, 27, 4], [18, 29, 4], [36, 29, 3]]) {
    leafBunch(plant, x + next() * 2 - 1, y + next() * 2 - 1, 7, next() * 6, [ramps.leaf[main - 2], ramps.leaf[main - 1], ramps.leaf[main], ramps.leaf[main + 1]]);
  }
  for (const [x, y, size = 6] of places) blossom(plant, x, y, size, ramp, { turn: next() * 6 });
  plant.outline(NATURE_LINE);
  sprite.outline(THING_LINE);
  sprite.draw(plant, 0, 0);
  return sprite;
}

function flowerBox() {
  const sprite = new Sprite(102, 52);
  beam(sprite, 3, 26, 96, 13, { seed: 141, ramp: ramps.beam, light: 0.2 });
  beam(sprite, 3, 38, 96, 12, { seed: 142, ramp: ramps.beam, light: -0.4 });
  for (const x of [3, 89]) {
    beam(sprite, x, 24, 10, 27, { seed: 143 + x, light: x < 50 ? 0.5 : -0.3 });
    for (const y of [31, 44]) nail(sprite, x + 5, y);
  }
  sprite.outline(THING_LINE);
  const plants = new Sprite(102, 52);
  flowerBed(plants, 6, 26, 90, 17, { flowers: [ramps.leafPink, ramps.yellow, ramps.blue, ramps.red], seed: 145, leaf: 6.5, bloom: 5.5, gap: 13 });
  plants.outline(NATURE_LINE);
  sprite.draw(plants, 0, 0);
  return sprite;
}

function barrel(open) {
  const sprite = new Sprite(54, 66);
  const radius = (v) => 19.5 + Math.sin(Math.PI * clamp(v, 0, 1)) * 4.5;
  const wood = noise(151);
  drum(sprite, 27, 10, 46, 6, radius, (x, y, turn, v, side) => {
    const light = roundLight(side);
    const hoop = [0.13, 0.36, 0.66, 0.89].find((place) => Math.abs(v - place) < 0.052);
    if (hoop) return shade(ramps.metal, 2.5 + light * 1.2 + (v < hoop - 0.02 ? 1.2 : v > hoop + 0.025 ? -1.4 : 0));
    const stave = turn * 8;
    if (stave % 1 < 0.12) return ramps.beam[0];
    return shade(ramps.beam, 2.7 + light + (stave % 1 < 0.3 ? 0.7 : 0) + (wood(Math.floor(stave) * 5 + (stave % 1) * 5, y / 9) - 0.5) * 2 + (wood(Math.floor(stave), 90) - 0.5));
  });
  sprite.ellipse(27, 10, 19.5, 7, (x, y, u, v) => shade(ramps.beam, 4.6 - u * 0.8 + v * 0.4));
  if (open) {
    sprite.ellipse(27, 10.5, 16.5, 5.2, ramps.beam[0]);
    water(sprite, 27, 11.5, 15.5, 4.4, 152);
  } else {
    sprite.ellipse(27, 10.5, 16.5, 5.2, (x, y) => {
      const board = (y - 5) % 4;
      return board === 0 ? ramps.beam[1] : grain(153, { light: 0.6 })(x, y);
    });
    sprite.ellipse(33, 11, 2, 1.4, ramps.beam[0]);
  }
  sprite.outline(THING_LINE);
  return sprite;
}

function bucket(sprite, x, y) {
  sprite.stroke([[x - 9, y + 2], [x - 6, y - 8], [x, y - 11], [x + 6, y - 8], [x + 9, y + 2]], 1.8, iron[3]);
  drum(sprite, x, y, 15, 3, (v) => 10.5 - v * 2.5, (px, py, turn, v, side) => {
    if (Math.abs(v - 0.24) < 0.09 || Math.abs(v - 0.8) < 0.09) return shade(ramps.metal, 3 + roundLight(side));
    return (turn * 6) % 1 < 0.17 ? ramps.beam[0] : shade(ramps.beam, 3.2 + roundLight(side));
  });
  sprite.ellipse(x, y, 10.5, 3.6, ramps.beam[5]);
  sprite.ellipse(x, y + 0.5, 8.5, 2.4, ramps.water[3]);
}

/** A round wall of stones with water in it. */
function stoneRing(sprite, x, y, radius, flat, height, { thick, seed, depth }) {
  const wall = masonry(seed, { row: 13, width: 21 });
  drum(sprite, x, y, height, flat, () => radius, (px, py, turn, v, side) => wall(turn * Math.PI * radius, v * height, roundLight(side) - 0.4 - (v > 0.85 ? 0.7 : 0)));
  const pick = noise(seed + 5);
  sprite.ellipse(x, y, radius, flat, (px, py, u, v) => {
    const stone = (Math.atan2(v, u) / Math.PI + 1) * Math.round(radius / 7);
    const place = stone % 1;
    if (place < 0.09) return stoneRamp[1];
    const far = Math.hypot(u, v);
    return shade(stoneRamp, 4.6 + pick(Math.floor(stone), 2) * 1.1 - u * 0.7 - (far > 0.94 ? (v < 0 ? -1 : 0.9) : 0) + (pick(px / 4, py / 3) - 0.5) * 1.2);
  });
  const [innerX, innerY] = [radius - thick, flat - thick * 0.5];
  const inside = masonry(seed + 9, { row: 9, width: 17 });
  sprite.ellipse(x, y, innerX, innerY, (px, py, u, v) => (u * u + v * v > 0.93 ? stoneRamp[0] : inside(px, py, -1.9 - u * 0.4)));
  // The water lies deeper: the part of its circle that the front wall does not hide.
  const pool = new Sprite(sprite.width, sprite.height);
  water(pool, x, y + depth, innerX - 2, innerY - 1, seed);
  pool.recolor((color, px, py) => (((px + 0.5 - x) / (innerX - 1)) ** 2 + ((py + 0.5 - y) / (innerY - 1)) ** 2 < 1 ? color : null));
  sprite.draw(pool, 0, 0);
}

function well() {
  const sprite = new Sprite(140, 180);
  layer(sprite, (part) => stoneRing(part, 70, 118, 61, 22, 34, { thick: 13, seed: 161, depth: 8 }));
  layer(sprite, (part) => {
    beam(part, 22, 68, 96, 8, { seed: 162, light: 0.3 });
    part.rect(54, 66, 32, 12, (x, y, u, v) => ((x + (y & 1)) % 4 === 0 ? ramps.thatch[1] : shade(ramps.thatch, 5.4 - v * 3.4)));
    part.rect(69, 76, 3, 24, (x, y) => ramps.thatch[(x + y) % 3 === 0 ? 2 : 5]);
    bucket(part, 70.5, 108);
  });
  layer(sprite, (part) => {
    beam(part, 17, 44, 13, 78, { seed: 163, light: 0.4 });
    beam(part, 110, 44, 13, 78, { seed: 164, light: -0.4 });
    for (const x of [23, 116]) nail(part, x, 72);
    // Crank on the right post.
    part.stroke([[122, 71], [129, 71], [129, 84]], 3, iron[3]);
    part.rect(127, 82, 6, 9, (x, y, u) => ramps.beam[u < 0.5 ? 4 : 2]);
  });
  const roof = tiles(165, { ramp: slate, width: 13, row: 11, round: 3 });
  layer(sprite, (part) => {
    part.polygon([[19, 8], [121, 8], [135, 56], [5, 56]], (x, y, u, v) => (v > 0.93 ? slate[0] : roof((x - 70) / (0.86 + v * 0.14) + 200, y - 10, 0.5 - u * 0.9)));
    beam(part, 7, 55, 126, 6, { seed: 166 });
  });
  layer(sprite, (part) => {
    for (let index = 0; index < 7; index += 1) part.rect(17 + index * 15.2, 4, 15.2, 9, (x, y, u, v) => shade(slate, u < 0.08 ? 0 : 4.9 - v * 3 - index * 0.12));
  });
  for (const [x, y] of [[14, 160], [38, 172], [104, 172], [126, 161]]) tuft(sprite, x, y, { height: 9, spread: 13, seed: x });
  return sprite;
}

function pump() {
  const sprite = new Sprite(110, 106);
  layer(sprite, (part) => stoneRing(part, 55, 74, 49, 17, 13, { thick: 10, seed: 171, depth: 3 }));
  layer(sprite, (part) => {
    const metal = (px, py, turn, v, side) => shade(greenIron, 2.9 + roundLight(side) * 1.5);
    const [x, foot] = [58, 74];
    // The lever, its joint, and the spout.
    part.stroke([[x + 2, 15], [x + 16, 11], [x + 30, 20], [x + 38, 42]], (t) => 5 - t * 1.2, (px, py, along, across) => shade(greenIron, 3.4 - across * 1.6));
    part.ellipse(x + 38, 43, 3.5, 4, (px, py, u, v) => shade(greenIron, 3.6 - u - v));
    part.stroke([[x, 34], [x - 16, 33], [x - 22, 37], [x - 22, 44]], 8, (px, py, along, across) => shade(greenIron, 3.2 + across * 1.4));
    part.rect(x - 27, 42, 10, 4, (px, py, u) => shade(greenIron, 4.8 - u * 3));
    drum(part, x, 22, foot - 24, 2, () => 9, metal);
    for (const [y, grow, tall] of [[20, 3, 5], [48, 2, 4], [foot - 7, 4, 6]]) {
      drum(part, x, y, tall, 2, () => 9 + grow, (px, py, turn, v, side) => shade(greenIron, 3 + roundLight(side) * 1.5 + (v < 0.35 ? 0.9 : v > 0.75 ? -1 : 0)));
    }
    part.ellipse(x, 14, 9, 8, (px, py, u, v) => shade(greenIron, 3.4 - (u + v) * 1.5));
    part.rect(x - 2, 3, 4, 6, (px, py, u) => shade(greenIron, 4.5 - u * 3));
    part.ellipse(x, 14, 3, 3, greenIron[0]);
  });
  // Running water and the rings it makes.
  sprite.stroke([[36, 47], [36, 60], [36, 73]], (t) => 4 - t, (x, y, along, across) => ramps.water[across < 0 ? 5 : 4]);
  sprite.ellipse(36, 75, 9, 3, (x, y, u, v) => (u * u + v * v > 0.6 ? ramps.water[5] : ramps.water[4]));
  for (const [x, y] of [[9, 94], [99, 95]]) tuft(sprite, x, y, { height: 8, spread: 11, seed: x });
  return sprite;
}

function lampPost() {
  const sprite = new Sprite(50, 200);
  const metal = (lift = 0) => (x, y, turn, v, side) => shade(iron, 2.4 + lift + roundLight(side) * 1.6);
  const x = 25;
  drum(sprite, x, 58, 126, 1, (v) => 3.6 + v * 1.4, metal());
  for (const [y, radius, tall] of [[56, 8, 4], [62, 6, 4], [112, 7, 4], [148, 8, 5]]) drum(sprite, x, y, tall, 1, () => radius, metal(0.7));
  drum(sprite, x, 153, 26, 2, (v) => 6.5 + v * 3.5, (px, py, turn, v, side) => shade(iron, 2.4 + roundLight(side) * 1.6 - ((turn * 6) % 1 < 0.2 ? 1.2 : 0)));
  drum(sprite, x, 178, 7, 3, () => 14, metal(0.8));
  drum(sprite, x, 184, 8, 4, () => 18, metal(0.3));
  // Two little arms below the lantern.
  for (const side of [-1, 1]) {
    sprite.stroke([[x, 72], [x + side * 10, 70], [x + side * 13, 64]], 2.6, iron[side < 0 ? 3 : 2]);
    sprite.ellipse(x + side * 13, 62, 2.6, 2.6, iron[side < 0 ? 4 : 2]);
  }
  lantern(sprite, x, 3, 42, 54);
  sprite.outline(THING_LINE);
  for (const place of [8, 42]) tuft(sprite, place, 197, { height: 8, spread: 10, seed: place });
  return sprite;
}

function lanternPost() {
  const sprite = new Sprite(84, 158);
  layer(sprite, (part) => slantedBeam(part, [20, 52], [44, 26], 7, 181));
  layer(sprite, (part) => beam(part, 7, 17, 70, 11, { seed: 182, light: 0.3 }));
  layer(sprite, (part) => {
    beam(part, 13, 8, 15, 146, { seed: 183, light: 0.2 });
    part.polygon([[12, 9], [20.5, 3], [29, 9], [29, 12], [12, 12]], (x, y, u, v) => shade(ramps.beam, 5.3 - v * 2 - u));
    for (const y of [20, 25]) nail(part, 21, y);
    // Rope around the post.
    part.rect(12, 60, 17, 9, (x, y, u) => ((y + Math.floor(x / 5)) % 3 === 0 ? ramps.thatch[1] : shade(ramps.thatch, 5.8 - u * 2.4)));
  });
  layer(sprite, (part) => {
    for (let y = 28; y < 38; y += 4) part.ellipse(61, y + 2, 2, 2.4, (x, py, u) => (Math.abs(u) < 0.4 ? null : iron[3]));
    lantern(part, 61, 37, 28, 42);
  });
  for (const x of [11, 21, 31]) tuft(sprite, x, 155, { height: 11, spread: 10, seed: x });
  return sprite;
}

/** A board with a point at one end. */
function arrowBoard(sprite, left, top, width, height, side, seed, ramp, light) {
  const wood = grain(seed, { ramp, light });
  const [tail, tip] = side > 0 ? [left, left + width] : [left + width, left];
  const neck = tip - side * height * 0.55;
  layer(sprite, (part) => {
    part.polygon([[tail, top], [neck, top], [tip, top + height / 2], [neck, top + height], [tail, top + height], [tail + side * 3, top + height / 2]], (x, y, u, v) => {
      if (v < 0.09) return shade(ramp, 5 + light);
      if (v > 0.9) return shade(ramp, 1.2 + light);
      return wood(x, y, v);
    });
  });
}

function signpost() {
  const sprite = new Sprite(94, 124);
  layer(sprite, (part) => {
    beam(part, 41, 7, 13, 114, { seed: 191 });
    part.polygon([[40, 8], [47.5, 3], [55, 8], [55, 11], [40, 11]], (x, y, u, v) => shade(ramps.beam, 5.3 - v * 2 - u));
  });
  arrowBoard(sprite, 22, 15, 68, 19, 1, 192, ramps.beam, 0.7);
  arrowBoard(sprite, 4, 38, 66, 19, -1, 193, ramps.plank, 0.6);
  arrowBoard(sprite, 28, 61, 58, 18, 1, 194, ramps.beam, 0);
  for (const y of [24, 47, 69]) for (const x of [44, 51]) nail(sprite, x, y);
  for (const x of [38, 47, 57]) tuft(sprite, x, 121, { height: 12, spread: 11, seed: x });
  return sprite;
}

/** A note on the board: a sheet with grey lines and a pin. */
function note(sprite, x, y, width, height, { ramp = ramps.cream, pin = ramps.red, picture = false, seed = 1 }) {
  const next = random(seed);
  sprite.rect(x + 1, y + 1, width, height, ramps.beam[0]);
  sprite.rect(x, y, width, height, (px, py, u, v) => (u > 0.75 && v > 0.8 && u + v > 1.75 ? ramp[2] : ramp[v < 0.12 ? 5 : 4]));
  for (let line = y + (picture ? height * 0.6 : 6); line < y + height - 2; line += 3) sprite.rect(x + 2, line, (width - 4) * (0.55 + next() * 0.45), 1, ramp[1]);
  if (picture) blossom(sprite, Math.round(x + width / 2) - 1, Math.round(y + height * 0.36), 4, picture);
  sprite.rect(x + width / 2 - 1, y + 1, 3, 3, (px, py, u, v) => pin[u + v < 0.8 ? 4 : 2]);
}

function noticeBoard() {
  const sprite = new Sprite(124, 126);
  layer(sprite, (part) => {
    beam(part, 15, 22, 12, 101, { seed: 201, light: 0.3 });
    beam(part, 97, 22, 12, 101, { seed: 202, light: -0.4 });
  });
  layer(sprite, (part) => {
    part.rect(20, 32, 84, 60, (x, y) => ((y - 32) % 12 === 0 ? ramps.plank[1] : grain(203, { ramp: ramps.plank, light: 0.1 - (y < 39 ? 1 : 0) })(x, y)));
    beam(part, 17, 30, 7, 65, { seed: 204, light: 0.4 });
    beam(part, 100, 30, 7, 65, { seed: 205, light: -0.3 });
    beam(part, 17, 88, 90, 8, { seed: 206 });
  });
  note(sprite, 28, 41, 19, 24, { seed: 1 });
  note(sprite, 51, 39, 21, 28, { pin: ramps.blue, picture: ramps.leafPink, seed: 2 });
  note(sprite, 77, 42, 18, 18, { ramp: ['#8a6a2c', '#b08a3c', '#d8b45c', '#ecd07c', '#f6e2a0', '#fcf0c4'], seed: 3 });
  note(sprite, 31, 69, 23, 15, { ramp: ['#4f6f7c', '#7394a0', '#9dbcc4', '#bcd6da', '#d5e8e8', '#eef8f6'], pin: ramps.yellow, seed: 4 });
  note(sprite, 74, 64, 20, 20, { pin: ramps.blue, seed: 5 });
  const roof = tiles(207, { width: 14, row: 11, round: 3 });
  layer(sprite, (part) => {
    part.polygon([[15, 6], [109, 6], [120, 32], [4, 32]], (x, y, u, v) => (v > 0.94 ? ramps.roofRed[0] : roof(x + 100, y - 9, 0.4 - u * 0.7)));
    beam(part, 6, 31, 112, 6, { seed: 208 });
  });
  layer(sprite, (part) => {
    for (let index = 0; index < 7; index += 1) part.rect(13 + index * 14, 3, 14, 8, (x, y, u, v) => shade(ramps.roofRed, u < 0.08 ? 0 : 4.8 - v * 2.8));
  });
  for (const x of [14, 26, 96, 109]) tuft(sprite, x, 123, { height: 11, spread: 11, seed: x });
  return sprite;
}

function bench() {
  const sprite = new Sprite(124, 70);
  // Back legs, back rest with three boards, seat seen from above, front legs.
  layer(sprite, (part) => {
    for (const x of [13, 101]) beam(part, x, 5, 10, 54, { seed: 210 + x, light: x < 50 ? 0.2 : -0.5 });
    for (const [index, y] of [4, 15, 26].entries()) beam(part, 7, y, 110, 10, { seed: 213 + index, light: 0.1 - index * 0.3 });
    for (const x of [18, 106]) for (const y of [9, 20, 31]) nail(part, x, y);
  });
  layer(sprite, (part) => {
    for (const x of [9, 104]) beam(part, x, 46, 11, 21, { seed: 220 + x, light: x < 50 ? 0 : -0.6 });
    beam(part, 18, 53, 88, 6, { seed: 222, light: -1 });
  });
  layer(sprite, (part) => {
    for (const [index, y] of [37, 42].entries()) beam(part, 4, y, 116, 6, { seed: 223 + index, light: 1.5 - index * 0.2 });
    beam(part, 4, 47, 116, 7, { seed: 226, light: -0.8 });
  });
  layer(sprite, (part) => {
    for (const x of [3, 113]) {
      beam(part, x + 1, 27, 7, 21, { seed: 230 + x, light: x < 50 ? 0.2 : -0.5 });
      beam(part, x - 1, 23, 10, 7, { seed: 232 + x, light: x < 50 ? 0.9 : 0.4 });
    }
  });
  return sprite;
}

function mailbox() {
  const sprite = new Sprite(44, 86);
  layer(sprite, (part) => {
    beam(part, 17, 36, 11, 47, { seed: 241 });
    slantedBeam(part, [22, 53], [11, 41], 5, 242);
    slantedBeam(part, [23, 53], [34, 41], 5, 243, -0.5);
  });
  layer(sprite, (part) => {
    // The rounded top goes back, the front is a flat plate with a flap.
    const front = (x, y, grow) => Math.abs(x + 0.5 - 20) <= 14.5 - grow && y < 41 - grow && (y > 25 || Math.hypot(x + 0.5 - 20, y + 0.5 - 25) <= 14.5 - grow);
    part.rect(3, 3, 36, 40, (x, y) => {
      if (front(x, y, 0)) {
        if (!front(x, y, 1)) return ramps.red[0];
        if (!front(x, y, 3)) return ramps.red[x < 20 ? 4 : 3];
        if (!front(x, y, 4)) return ramps.red[1];
        if (y >= 21 && y <= 23 && Math.abs(x - 19.5) < 8) return y === 23 ? ramps.red[4] : ramps.red[0];
        return shade(ramps.red, 3.4 - (x - 6) / 26 + (y < 20 ? 0.5 : 0));
      }
      return front(x, y + 7, 0) ? shade(ramps.red, 5.2 - (x - 6) / 11) : null;
    });
    part.rect(18, 29, 4, 5, (x, y, u, v) => ramps.yellow[u + v < 0.8 ? 4 : 2]);
  });
  layer(sprite, (part) => {
    part.rect(36, 14, 3, 17, ramps.metal[4]);
    part.rect(35, 13, 7, 7, (x, y, u, v) => ramps.yellow[v < 0.3 ? 4 : u > 0.7 ? 2 : 3]);
  });
  for (const x of [14, 23, 31]) tuft(sprite, x, 83, { height: 10, spread: 9, seed: x });
  return sprite;
}

/** foot in the middle of the sprite at height bottom, with one block on the ground and one shadow a little to the right. */
function thing(name, sprite, bottom, solid, shadow) {
  return { name, sprite, foot: [Math.round(sprite.width / 2), bottom], solid: solid ? [solid] : [], shadow: [shadow] };
}

const { wallLeft, wallRight, ground, wingRight, wingGround, door, sill } = COTTAGE;
const [footX, footY] = [241, 478];
export const items = [
  {
    name: 'cottage',
    sprite: cottage(),
    foot: [footX, footY],
    solid: [
      [wallLeft - footX, ground - 150 - footY, wallRight - wallLeft, 150],
      [wallRight - footX, ground - 150 - footY, wingRight - wallRight, wingGround - ground + 150],
    ],
    shadow: [[-60, -20, 175, 22], [165, -32, 84, 20]],
    door: [door - footX, sill - footY],
    // The opening of the chimney, where the smoke comes out.
    chimney: [-157, -434],
  },
  thing('well', well(), 174, [-62, -48, 124, 46], [8, -20, 68, 24]),
  thing('pump', pump(), 103, [-49, -40, 98, 38], [7, -16, 53, 18]),
  thing('lamp-post', lampPost(), 196, [-16, -14, 32, 14], [7, -5, 22, 8]),
  { ...thing('lantern-post', lanternPost(), 154, null, [0, 0, 0, 0]), foot: [21, 154], solid: [[-9, -10, 18, 11]], shadow: [[7, -3, 18, 7]] },
  thing('signpost', signpost(), 121, [-9, -10, 18, 11], [7, -3, 20, 7]),
  thing('notice-board', noticeBoard(), 123, [-48, -12, 96, 13], [7, -4, 54, 9]),
  thing('bench', bench(), 67, [-56, -24, 112, 24], [6, -8, 60, 12]),
  thing('mailbox', mailbox(), 83, [-8, -10, 16, 11], [6, -3, 16, 6]),
  thing('barrel', barrel(false), 63, [-20, -16, 40, 16], [6, -6, 24, 9]),
  thing('barrel-water', barrel(true), 63, [-20, -16, 40, 16], [6, -6, 24, 9]),
  thing('pot-pink', flowerPot(ramps.leafPink, 251, [[20, 9], [36, 13], [10, 21, 5], [26, 23], [43, 25, 5], [17, 33, 5], [35, 33, 5]]), 60, [-13, -11, 26, 11], [5, -4, 17, 6]),
  thing('pot-yellow', flowerPot(ramps.yellow, 252, [[33, 9], [17, 13], [43, 20, 5], [29, 22], [11, 27, 5], [38, 32, 5], [22, 33, 5]]), 60, [-13, -11, 26, 11], [5, -4, 17, 6]),
  thing('pot-blue', flowerPot(ramps.blue, 253, [[27, 8], [14, 15, 5], [40, 15, 5], [26, 21], [10, 28, 5], [43, 28, 5], [27, 34, 5]]), 60, [-13, -11, 26, 11], [5, -4, 17, 6]),
  thing('flower-box', flowerBox(), 51, [-47, -18, 94, 18], [6, -5, 50, 9]),
];
saveGroup('cottage', items);
