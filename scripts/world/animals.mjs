/**
 * Farm animals and a dog, all facing right: the game mirrors them for the other side.
 * Every animal is a function of a pose, so that all its frames share the same shapes and only the moving parts differ.
 */
import { Sprite, noise, ramps, random } from './kit.mjs';
import { saveGroup } from './atlas.mjs';

const coats = {
  white: ['#5d4a50', '#94807c', '#c6b4a5', '#e4d8c7', '#f6efe2', '#fffdf6'],
  black: ['#141118', '#1f1b25', '#2b2631', '#3a3340', '#4e4654', '#6b6270'],
  brown: ['#331916', '#4e271d', '#6e3a27', '#8b4d31', '#a66540', '#c18559'],
  pig: ['#7d3646', '#b8626c', '#de8b8c', '#f2ada6', '#fbcabf', '#fee4d9'],
  face: ['#4a3230', '#76544a', '#a37f68', '#cbab8b', '#e6ceae', '#f7e8cf'],
  wool: ['#5f5050', '#94847c', '#c0b1a2', '#ded2c0', '#f3ebdc', '#fffdf4'],
  fox: ['#5a2212', '#8c3a16', '#b9551c', '#db7428', '#ee9645', '#f9bb74'],
  hazel: ['#4b3329', '#745441', '#9d7a5c', '#c09d79', '#d9bd98', '#eed9b9'],
  rust: ['#48190f', '#742a14', '#9f421c', '#c4602a', '#dd8443', '#f0aa66'],
  teal: ['#0f2430', '#17404a', '#1f6163', '#2f857b', '#54ab93', '#90d0b0'],
  navy: ['#141b38', '#1f2d58', '#2d447f', '#4163a8', '#648cc8', '#97b8e2'],
  skin: ['#6f2f3c', '#a55260', '#d27f80', '#eba59d', '#f8c8bb', '#fee3d6'],
  hoof: ['#1b1518', '#2c2325', '#443636', '#5f4e4a', '#7d6a62', '#9c887c'],
  gold: ['#6b3d12', '#9c6219', '#cf9427', '#eebd40', '#fbdf78', '#fff5c0'],
};
/** The colour that is some tones lighter (or darker, below 0) in its own ramp. */
const steps = new Map([...Object.values(ramps), ...Object.values(coats)].flatMap((ramp) => ramp.map((color, index) => [color, [ramp, index]])));
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
function shift(color, by) {
  const [ramp, index] = steps.get(color) ?? [[color], 0];
  return ramp[clamp(index + by, 0, ramp.length - 1)];
}
const LINE = '#1c1218';

/** A closed smooth line through the points, for polygon. */
function blob(points) {
  const count = points.length;
  const path = [];
  points.forEach((b, index) => {
    const [a, c, d] = [points[(index + count - 1) % count], points[(index + 1) % count], points[(index + 2) % count]];
    for (let step = 0; step < 10; step += 1) {
      const t = step / 10;
      path.push([0, 1].map((axis) => 0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t ** 3)));
    }
  });
  return path;
}

/** How much light falls on every pixel of a shape, 0 to 1, as if it was a soft cushion whose edge curves over a width of round. */
function cushion(mask, round) {
  // Only the box around the shape is worked out.
  let [left, right, top, bottom] = [mask.width, 0, mask.height, 0];
  mask.pixels.forEach((value, index) => {
    if (value < 0) return;
    const [x, y] = [index % mask.width, Math.floor(index / mask.width)];
    [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
  });
  const [width, height] = [right - left + 1, bottom - top + 1];
  let field = new Float32Array(width * height);
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : field[y * width + x]);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) if (mask.has(left + x, top + y)) field[y * width + x] = Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41);
  }
  for (let y = height - 1; y >= 0; y -= 1) {
    for (let x = width - 1; x >= 0; x -= 1) {
      if (mask.has(left + x, top + y)) field[y * width + x] = Math.min(at(x, y), at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41);
    }
  }
  field = field.map((distance) => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, distance / round)) ** 2)) * round);
  const reach = Math.max(1, Math.round(round / 6));
  for (let pass = 0; pass < 4; pass += 1) {
    const [dx, dy] = pass % 2 ? [0, 1] : [1, 0];
    field = field.map((_, index) => {
      const [x, y] = [index % width, Math.floor(index / width)];
      let sum = 0;
      for (let step = -reach; step <= reach; step += 1) sum += at(x + dx * step, y + dy * step);
      return sum / (reach * 2 + 1);
    });
  }
  return (x, y) => {
    const [px, py] = [Math.floor(x) - left, Math.floor(y) - top];
    const [slopeX, slopeY] = [(at(px + 1, py) - at(px - 1, py)) / 2, (at(px, py + 1) - at(px, py - 1)) / 2];
    const facing = (slopeX * 0.5 + slopeY * 0.86) / Math.hypot(slopeX, slopeY, 1);
    return clamp(0.6 + facing * 0.42 - 0.14 * (py / height - 0.4), 0, 0.999);
  };
}

/**
 * A part of an animal with fur. draw(mask) paints its shape in any colour. coat(x, y) is the ramp at a place, so that patches get a
 * furry edge. hair: [length, direction in radians] of the strands. fluff: how far strands stick out over the edge.
 */
function part(size, draw, coat, { round = 10, hair = [5, 1.2], fluff = 0, seed = 1, light = 0, contrast = 1, line = true } = {}) {
  const mask = new Sprite(...size);
  draw(mask);
  const cushioned = cushion(mask, round);
  const lightAt = (x, y) => clamp(0.6 + (cushioned(x, y) - 0.6) * contrast + light, 0, 0.999);
  const rampAt = typeof coat === 'function' ? coat : () => coat;
  const toneAt = (x, y, more = 0) => {
    const ramp = rampAt(x, y);
    // The darkest tone is kept for the lines.
    return ramp[clamp(Math.floor((lightAt(x, y) + more) * ramp.length), 1, ramp.length - 1)];
  };
  const result = new Sprite(...size);
  for (let y = 0; y < size[1]; y += 1) for (let x = 0; x < size[0]; x += 1) if (mask.has(x, y)) result.set(x, y, toneAt(x, y));
  // Strands on a fixed grid: they stay where they are when the shape changes between frames.
  const next = random(seed);
  const [length, direction] = hair;
  for (let gridY = 0; length && gridY < size[1]; gridY += 3) {
    for (let gridX = 0; gridX < size[0]; gridX += 4) {
      const [x, y, turn, long, more] = [gridX + next() * 4, gridY + next() * 3, direction + (next() - 0.5) * 0.7, length * (0.6 + next() * 0.7), (next() - 0.5) * 0.24];
      if (!mask.has(Math.floor(x), Math.floor(y))) continue;
      const color = toneAt(x, y, more);
      for (let step = 0; step < long; step += 1) {
        const [px, py] = [Math.floor(x + Math.cos(turn) * step), Math.floor(y + Math.sin(turn) * step)];
        const inside = mask.has(px, py);
        if (inside || (fluff && mask.has(Math.floor(px - Math.cos(turn) * fluff), Math.floor(py - Math.sin(turn) * fluff)))) result.set(px, py, color);
        // The root of a strand is two pixels wide.
        if (step < long * 0.4 && mask.has(px + 1, py)) result.set(px + 1, py, color);
      }
    }
  }
  if (line) result.outline((x, y) => rampAt(x, y)[0]);
  return result;
}

/** Makes the pixels under a shape one tone darker, such as the shadow of the head on the body. The tone of the lines is not used. */
function shade(sprite, draw) {
  const mask = new Sprite(sprite.width, sprite.height);
  draw(mask);
  const darker = (color) => (steps.get(color)?.[1] > 1 ? shift(color, -1) : color);
  sprite.recolor((color, x, y) => (mask.has(x, y) ? darker(color) : color));
}

/** Moves the animal up by bob, and turns the pixels at its outer edge into one dark line. */
function finish(canvas, bob = 0, line = LINE) {
  const sprite = new Sprite(canvas.width, canvas.height);
  sprite.draw(canvas, 0, -bob);
  const edge = [];
  for (let y = 0; y < sprite.height; y += 1) {
    for (let x = 0; x < sprite.width; x += 1) {
      if (sprite.has(x, y) && !(sprite.has(x - 1, y) && sprite.has(x + 1, y) && sprite.has(x, y - 1) && sprite.has(x, y + 1))) edge.push([x, y]);
    }
  }
  for (const [x, y] of edge) sprite.set(x, y, line);
  return sprite;
}

/** Rows of pixels: every letter is a colour of the key, a point is nothing. */
function stamp(sprite, left, top, rows, key) {
  rows.forEach((row, y) => [...row].forEach((letter, x) => key[letter] && sprite.set(left + x, top + y, key[letter])));
}
/** Closed eyes: a curved line, light on a dark coat. */
function closedEye(sprite, x, y, width, color = EYE.k) {
  sprite.rect(x + 1, y + 1, width - 2, 1, color);
  sprite.set(x, y, color);
  sprite.set(x + width - 1, y, color);
}
const EYE = { k: '#1d1016', d: '#3d1f1c', b: '#74402a', w: '#ffffff', l: '#cdbfc0' };
const BIG_EYE = ['.kkkk.', 'kwwkkk', 'kwwkkk', 'kwkkkk', 'kkkkkk', 'kkkkdk', 'kdkbdk', '.bbbb.'];
const BIG_EYE_FAR = ['.kkk.', 'kwwkk', 'kwwkk', 'kwkkk', 'kkkkk', 'kkkdk', 'kdbdk', '.bbb.'];

/** Steps of the legs in four frames: [forward, lifted] for the first pair (near front, far hind) and the second pair. */
const STEPS = [[[1, 0], [-1, 0]], [[0, 0], [0.1, 1]], [[-1, 0], [1, 0]], [[0.1, 1], [0, 0]]];
const STANDING = [[0, 0], [0, 0]];

const W = '#000000';

/** Where the foot of a leg stands: it swings around x by reach, and is lifted by up to lift. */
const footOf = (x, ground, [forward, lifted], reach, lift) => [x + forward * reach, ground - lifted * lift];
function legShape(mask, [hipX, hipY], [footX, footY], lifted, wide, narrow) {
  const bend = lifted * wide * 0.2;
  mask.stroke([[hipX, hipY], [(hipX + footX) / 2 + bend, (hipY + footY) / 2 - lifted], [footX, footY - narrow / 2]], (t) => wide + (narrow - wide) * t, W);
}
function hoof(sprite, [x, y], width, height) {
  const half = width / 2;
  sprite.polygon([[x - half + 1, y - height], [x + half - 1, y - height], [x + half + 1, y - 1], [x + half, y], [x - half - 1, y], [x - half - 1, y - 1]], (px, py, u) => coats.hoof[clamp(Math.floor(4 - u * 3), 1, 4)]);
  sprite.rect(x - half, y - height, width - 1, 1, coats.hoof[0]);
  sprite.rect(x + 1, y - height + 2, 1, height - 2, coats.hoof[0]);
}

function cow(coat, { legs = STANDING, bob = 0, tail = 0, ear = 0, blink = false, chew = 0, nod = 0 }) {
  const size = [172, 124];
  const canvas = new Sprite(...size);
  const ground = 116 + bob;
  const [white, dark] = [coats.white, coat];
  const spot = noise(7);
  const wobble = (x, y) => (spot(x / 7, y / 7) - 0.5) * 0.55;
  const inside = (x, y, spots) => spots.some(([cx, cy, rx, ry]) => Math.hypot((x - cx) / rx, (y - cy) / ry) + wobble(x, y) < 1);
  const patches = [[62, 50, 19, 19], [100, 58, 14, 24], [30, 72, 10, 12], [80, 94, 8, 7], [122, 62, 10, 18]];
  const bodyCoat = (x, y) => (inside(x, y, patches) ? dark : white);
  const leg = (mask, hipX, hoofX, back, pair) => {
    const foot = footOf(hoofX, ground - back, legs[pair], 9, 5);
    legShape(mask, [hipX, 80], foot, legs[pair][1], 21, 14);
    return foot;
  };

  // Tail, behind everything.
  const tailEnd = [12 + tail * 5, 84 - Math.abs(tail) * 3];
  canvas.draw(part(size, (mask) => mask.stroke([[27, 47], [17, 50], [12 + tail * 2, 66], tailEnd], (t) => 6 - t, W), white, { round: 3, hair: [0] }), 0, 0);
  canvas.draw(part(size, (mask) => mask.stroke([[tailEnd[0], tailEnd[1] - 5], [tailEnd[0] - 1, tailEnd[1] + 5], [tailEnd[0] + 2 - tail * 2, tailEnd[1] + 15]], (t) => 5 + 8 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)), W), dark, { round: 5, hair: [8, 1.5], fluff: 2 }), 0, 0);

  const farFeet = [];
  const far = part(size, (mask) => {
    farFeet.push(leg(mask, 110, 113, 4, 1), leg(mask, 50, 53, 4, 0));
  }, white, { round: 7, hair: [4, 1.5], light: -0.17 });
  canvas.draw(far, 0, 0);
  farFeet.forEach((foot) => hoof(canvas, foot, 15, 9));

  canvas.draw(part(size, (mask) => {
    mask.ellipse(58, 92, 10, 7, W);
    mask.stroke([[54, 95], [54, 101]], 4, W);
    mask.stroke([[62, 95], [62, 101]], 4, W);
  }, coats.skin, { round: 5, hair: [0], light: -0.12 }), 0, 0);

  const nearFeet = [];
  const body = part(size, (mask) => {
    mask.polygon(blob([[27, 45], [42, 37], [67, 38.5], [94, 37], [114, 43], [123, 62], [118, 82], [102, 91], [72, 96], [44, 92], [24, 82], [18, 62]]), W);
    nearFeet.push(leg(mask, 98, 98, 0, 0), leg(mask, 33, 34, 0, 1));
  }, bodyCoat, { round: 24, hair: [5, 1.9], seed: 4 });
  // Lines of the thigh and the shoulder.
  shade(body, (mask) => {
    mask.stroke([[46, 66], [48, 80], [43, 92]], (t) => 1.4 + t * 1.6, W);
    mask.stroke([[86, 72], [86, 84], [90, 94]], (t) => 1.4 + t * 1.6, W);
  });
  // The head throws a shadow on the neck.
  shade(body, (mask) => mask.ellipse(124, 60, 28, 26, W));
  canvas.draw(body, 0, 0);
  nearFeet.forEach((foot) => hoof(canvas, foot, 15, 9));

  // Head, turned a little to the viewer.
  const [hx, hy] = [128, 42 + nod];
  const ears = (side) => part(size, (mask) => {
    if (side < 0) mask.polygon(blob([[hx - 17, hy - 17], [hx - 28, hy - 20 + ear * 2], [hx - 38, hy - 13 + ear * 5], [hx - 32, hy - 5 + ear * 4], [hx - 17, hy - 7]]), W);
    else mask.polygon(blob([[hx + 18, hy - 17], [hx + 27, hy - 22 + ear], [hx + 34, hy - 17 + ear * 2], [hx + 29, hy - 9 + ear * 2], [hx + 18, hy - 8]]), W);
  }, dark, { round: 6, hair: [4, 2.8] });
  const inner = (side) => part(size, (mask) => {
    if (side < 0) mask.polygon(blob([[hx - 18, hy - 13], [hx - 27, hy - 15 + ear * 2], [hx - 33, hy - 12 + ear * 5], [hx - 28, hy - 8 + ear * 4]]), W);
    else mask.polygon(blob([[hx + 18, hy - 13], [hx + 26, hy - 17 + ear], [hx + 30, hy - 15 + ear * 2], [hx + 26, hy - 11 + ear * 2]]), W);
  }, coats.skin, { round: 4, hair: [0], light: -0.08 });
  const horn = (points) => part(size, (mask) => mask.stroke(points, (t) => 8 - 5 * t, W), ramps.cream, { round: 4, hair: [0] });
  for (const side of [1, -1]) {
    canvas.draw(ears(side), 0, 0);
    canvas.draw(inner(side), 0, 0);
  }
  canvas.draw(horn([[hx - 11, hy - 21], [hx - 17, hy - 27], [hx - 15, hy - 34]]), 0, 0);
  canvas.draw(horn([[hx + 14, hy - 21], [hx + 19, hy - 27], [hx + 17, hy - 33]]), 0, 0);

  // Collar with a bell, on the chest below the head.
  canvas.draw(part(size, (mask) => mask.stroke([[hx - 24, hy + 13], [hx - 15, hy + 25], [hx + 1, hy + 28]], 6, W), ramps.red, { round: 3, hair: [0] }), 0, 0);
  const bell = [hx - 3, hy + 33];
  canvas.draw(part(size, (mask) => mask.polygon(blob([[bell[0] - 4, bell[1] - 6], [bell[0] + 4, bell[1] - 6], [bell[0] + 7, bell[1] + 5], [bell[0], bell[1] + 7], [bell[0] - 7, bell[1] + 5]]), W), coats.gold, { round: 5, hair: [0], contrast: 1.3 }), 0, 0);
  canvas.rect(bell[0] - 6, bell[1] + 3, 12, 1, coats.gold[1]);
  canvas.rect(bell[0] - 1, bell[1] + 5, 3, 3, coats.gold[0]);

  const headCoat = (x, y) => {
    const [u, v] = [x - hx + wobble(x, y) * 4, y - hy];
    const blaze = u > 1 - v * 0.12 - (v < -14 ? (-14 - v) * 0.9 : 0) && u < 12 + (v < -14 ? (-14 - v) * 0.5 : 0) + (v > 4 ? (v - 4) * 0.8 : 0);
    return blaze || (v > 13 && u > -6) ? white : dark;
  };
  const head = part(size, (mask) => {
    mask.polygon(blob([[hx - 13, hy - 23], [hx + 3, hy - 26], [hx + 17, hy - 22], [hx + 24, hy - 10], [hx + 24, hy + 6], [hx + 18, hy + 19], [hx - 2, hy + 21], [hx - 18, hy + 13], [hx - 24, hy - 2], [hx - 22, hy - 15]]), W);
  }, headCoat, { round: 16, hair: [4, 1.7], seed: 9, light: 0.03 });
  canvas.draw(head, 0, 0);
  // Curly hair between the horns.
  canvas.draw(part(size, (mask) => {
    for (const [x, y, r] of [[-7, -24, 5], [1, -27, 6], [9, -24, 5], [2, -20, 5]]) mask.ellipse(hx + x, hy + y, r, r, W);
  }, white, { round: 5, hair: [5, 1.4], fluff: 2 }), 0, 0);

  // Muzzle; the jaw moves sideways when the cow chews.
  const jaw = chew;
  canvas.draw(part(size, (mask) => mask.ellipse(hx + 8 + jaw, hy + 20, 13, 6, W), coats.skin, { round: 5, hair: [0], light: -0.12 }), 0, 0);
  canvas.draw(part(size, (mask) => mask.polygon(blob([[hx - 8, hy + 12], [hx + 2, hy + 6], [hx + 16, hy + 6], [hx + 25, hy + 11], [hx + 24, hy + 19], [hx + 9, hy + 22], [hx - 6, hy + 20]]), W), coats.skin, { round: 8, hair: [0], light: 0.04 }), 0, 0);
  canvas.ellipse(hx + 2, hy + 13, 2.2, 2.6, coats.skin[0]);
  canvas.ellipse(hx + 18, hy + 13, 2, 2.6, coats.skin[0]);

  const [near, distant] = [[hx - 12, hy - 8], [hx + 14, hy - 8]];
  if (blink) {
    closedEye(canvas, near[0], near[1] + 5, 8, coat === coats.black ? EYE.l : EYE.k);
    closedEye(canvas, distant[0], distant[1] + 5, 6, coat === coats.black ? EYE.l : EYE.k);
  } else {
    stamp(canvas, near[0], near[1], ['..kkkk..', '.kkkkkk.', 'kkwwkkkk', 'kwwwkkkl', 'kwwwkkkl', 'kkwkkkkl', 'kkkkkkkl', 'kdkkkddl', '.bbddwb.', '..lbbl..'], EYE);
    stamp(canvas, distant[0], distant[1], ['..kkk.', '.kkkkk', 'kwwkkk', 'kwwkkl', 'kwwkkl', 'kkkkkl', 'kkkkkl', 'kdkddl', '.bddw.', '..bb..'], EYE);
  }
  return finish(canvas, bob);
}

/** Wool: round locks with a small curl in each. They sit on a fixed grid, so that they do not jump around between frames. */
function wool(size, draw, { lock = 6, round = 16, seed = 1, light = 0 } = {}) {
  const mask = new Sprite(...size);
  draw(mask);
  const lightAt = cushion(mask, round);
  const ramp = coats.wool;
  const next = random(seed);
  const locks = [];
  for (let row = 0; row * lock < size[1]; row += 1) {
    for (let column = 0; column * lock * 1.25 < size[0]; column += 1) {
      const [x, y] = [(column + (row % 2) / 2) * lock * 1.25 + next() * 3, row * lock + next() * 3];
      const [radius, more, side] = [lock * (0.85 + next() * 0.3), (next() - 0.5) * 0.12, next() < 0.5 ? 1 : -1];
      if (mask.has(Math.floor(x), Math.floor(y))) locks.push({ x, y, radius, side, light: lightAt(x, y) + more + light });
    }
  }
  const result = new Sprite(...size);
  mask.pixels.forEach((value, index) => { if (value >= 0) result.pixels[index] = value; });
  result.recolor(() => ramp[2]);
  for (const { x, y, radius, side, light: own } of locks.sort((a, b) => a.light - b.light)) {
    const main = clamp(Math.floor(own * ramp.length), 2, 4);
    result.ellipse(x + 0.5, y + 1, radius, radius, ramp[main - 1]);
    result.ellipse(x, y, radius * 0.92, radius * 0.88, ramp[main]);
    result.ellipse(x - radius * 0.25, y - radius * 0.3, radius * 0.5, radius * 0.42, ramp[main + 1]);
    const curl = radius * 0.45;
    result.stroke([[x + curl * side, y - curl * 0.4], [x + curl * 0.7 * side, y + curl], [x - curl * 0.7 * side, y + curl * 0.8], [x - curl * 0.5 * side, y - curl * 0.1]], 1, ramp[main - 1]);
  }
  result.outline(ramp[0]);
  return result;
}

function sheep({ legs = STANDING, bob = 0, graze = 0, ear = 0, blink = false, chew = 0, tail = 0 }) {
  const size = [112, 92];
  const canvas = new Sprite(...size);
  const ground = 86 + bob;
  const [hx, hy] = [77 + graze * 2, 38 + graze * 21];
  const leg = (x, back, pair, options) => {
    const foot = footOf(x, ground - back, legs[pair], 5, 3);
    canvas.draw(part(size, (mask) => legShape(mask, [x, 66], foot, legs[pair][1], 11, 8), coats.face, { round: 5, hair: [3, 1.5], ...options }), 0, 0);
    hoof(canvas, foot, 8, 5);
  };
  leg(68, 3, 1, { light: -0.3 });
  leg(34, 3, 0, { light: -0.3 });
  canvas.draw(wool(size, (mask) => mask.ellipse(14, 47 + tail, 5, 6, W), { lock: 4, round: 6, seed: 8 }), 0, 0);
  leg(60, 0, 0, { light: -0.1 });
  leg(25, 0, 1, { light: -0.1 });
  const body = wool(size, (mask) => {
    mask.ellipse(42, 47, 25, 19, W);
    mask.ellipse(27, 48, 14, 16, W);
    mask.ellipse(62, 45, 14, 16, W);
    mask.stroke([[60, 42], [hx - 5, hy + 3]], 20, W);
  }, { seed: 5 });
  shade(body, (mask) => mask.ellipse(hx, hy + 5, 17, 15, W));
  canvas.draw(body, 0, 0);
  const earShape = (side) => (mask) => (side < 0
    ? mask.polygon(blob([[hx - 11, hy - 6], [hx - 18, hy - 6 + ear], [hx - 24, hy + ear * 4], [hx - 18, hy + 3 + ear * 3], [hx - 11, hy]]), W)
    : mask.polygon(blob([[hx + 14, hy - 6], [hx + 20, hy - 7 + ear], [hx + 24, hy - 2 + ear * 2], [hx + 19, hy + 2 + ear], [hx + 13, hy]]), W));
  for (const side of [1, -1]) canvas.draw(part(size, earShape(side), coats.face, { round: 4, hair: [3, 2.6] }), 0, 0);
  canvas.rect(hx - 19, hy - 1 + ear * 3, 5, 2, coats.skin[2]);
  canvas.draw(part(size, (mask) => {
    mask.polygon(blob([[hx - 11, hy - 10], [hx + 2, hy - 13], [hx + 14, hy - 9], [hx + 17, hy + 2], [hx + 13, hy + 11], [hx + 4, hy + 14], [hx - 6, hy + 11], [hx - 13, hy + 2]]), W);
    mask.ellipse(hx + 4 + chew, hy + 12, 6, 4, W);
  }, coats.face, { round: 9, hair: [3, 1.6], light: 0.16 }), 0, 0);
  canvas.draw(wool(size, (mask) => {
    mask.ellipse(hx + 1, hy - 14, 13, 5, W);
    mask.ellipse(hx + 1, hy - 17, 8, 4, W);
  }, { lock: 4, round: 8, seed: 15, light: 0.1 }), 0, 0);
  // Nose and mouth.
  stamp(canvas, hx + 1, hy + 6, ['nnnnnnn', '.nnnnn.', '...m...', '.mm.mm.'], { n: coats.skin[1], m: coats.face[1] });
  if (blink) {
    closedEye(canvas, hx - 8, hy + 1, 6);
    closedEye(canvas, hx + 10, hy + 1, 5);
  } else {
    stamp(canvas, hx - 8, hy - 4, BIG_EYE, EYE);
    stamp(canvas, hx + 10, hy - 4, BIG_EYE_FAR, EYE);
  }
  return finish(canvas, bob);
}

function pig({ legs = STANDING, bob = 0, tail = 0, ear = 0, blink = false, nod = 0, snout = 0 }) {
  const size = [112, 82];
  const canvas = new Sprite(...size);
  const ground = 76 + bob;
  const ramp = coats.pig;
  const leg = (mask, x, back, pair) => {
    const foot = footOf(x, ground - back, legs[pair], 5, 3);
    legShape(mask, [x, 60], foot, legs[pair][1], 14, 10);
    return foot;
  };
  // A tail with one turn.
  canvas.stroke([[18, 38], [12, 40], [8, 35 + tail], [12, 31 + tail], [15, 35 + tail], [10, 39 + tail], [5, 36 - tail]], 4, ramp[0]);
  canvas.stroke([[18, 38], [12, 40], [8, 35 + tail], [12, 31 + tail], [15, 35 + tail], [10, 39 + tail], [5, 36 - tail]], 2.2, ramp[3]);
  const farFeet = [];
  canvas.draw(part(size, (mask) => farFeet.push(leg(mask, 70, 3, 1), leg(mask, 37, 3, 0)), ramp, { round: 6, hair: [3, 1.5], light: -0.2 }), 0, 0);
  farFeet.forEach((foot) => hoof(canvas, foot, 9, 5));
  const nearFeet = [];
  const freckles = noise(31);
  const body = part(size, (mask) => {
    mask.polygon(blob([[19, 30], [34, 22], [54, 21], [72, 25], [82, 40], [77, 57], [60, 66], [38, 66], [20, 60], [13, 45]]), W);
    nearFeet.push(leg(mask, 62, 0, 0), leg(mask, 26, 0, 1));
  }, ramp, { round: 20, hair: [4, 2], seed: 6 });
  body.recolor((color, x, y) => (freckles(x / 8, y / 8) > 0.8 ? shift(color, -1) : color));
  shade(body, (mask) => {
    mask.stroke([[35, 46], [37, 56], [33, 65]], (t) => 1.2 + t, W);
    mask.stroke([[54, 50], [54, 59], [57, 66]], (t) => 1.2 + t, W);
  });
  shade(body, (mask) => mask.ellipse(78, 46, 21, 19, W));
  canvas.draw(body, 0, 0);
  nearFeet.forEach((foot) => hoof(canvas, foot, 10, 5));

  const [hx, hy] = [80, 38 + nod];
  canvas.draw(part(size, (mask) => mask.polygon(blob([[hx - 13, hy - 14], [hx + 2, hy - 18], [hx + 15, hy - 13], [hx + 19, hy], [hx + 15, hy + 13], [hx + 1, hy + 17], [hx - 13, hy + 12], [hx - 18, hy - 1]]), W), ramp, { round: 13, hair: [3, 1.8], light: 0.05, seed: 3 }), 0, 0);
  // Ears that fold over to the front.
  const flap = (points) => canvas.draw(part(size, (mask) => mask.polygon(points, W), ramp, { round: 5, hair: [3, 1.7], light: -0.04 }), 0, 0);
  flap(blob([[hx - 14, hy - 17], [hx - 4, hy - 18], [hx - 5, hy - 10], [hx - 12, hy - 4 + ear * 2], [hx - 17, hy - 8 + ear]]));
  flap(blob([[hx + 8, hy - 18], [hx + 16, hy - 16], [hx + 20, hy - 7 + ear], [hx + 15, hy - 4 + ear * 2], [hx + 9, hy - 11]]));
  // Cheeks, mouth and snout.
  canvas.ellipse(hx - 9, hy + 7, 3.5, 2, ramp[2]);
  canvas.stroke([[hx - 1, hy + 11], [hx + 5, hy + 13], [hx + 12, hy + 11]], 1, ramp[0]);
  canvas.draw(part(size, (mask) => mask.ellipse(hx + 6, hy + 4 + snout, 9, 6.5, W), ramp, { round: 5, hair: [0], light: -0.08, contrast: 1.2 }), 0, 0);
  for (const x of [2, 8]) canvas.rect(hx + x, hy + 2 + snout, 2, 4, ramp[0]);
  if (blink) {
    closedEye(canvas, hx - 9, hy - 1, 5);
    closedEye(canvas, hx + 12, hy - 1, 4);
  } else {
    stamp(canvas, hx - 9, hy - 4, ['.kkk.', 'kwwkk', 'kwwkk', 'kkkkk', 'kkkkk', 'kdkbk', '.bbb.'], EYE);
    stamp(canvas, hx + 12, hy - 4, ['.kk.', 'wwkk', 'wwkk', 'kkkk', 'kkkk', 'dkbk', '.bb.'], EYE);
  }
  return finish(canvas, bob);
}

function dog({ legs = STANDING, bob = 0, tail = 0, ear = 0, blink = false, nod = 0, tongue = 0 }) {
  const size = [92, 84];
  const canvas = new Sprite(...size);
  const ground = 78 + bob;
  const { fox, white } = coats;
  const leg = (mask, x, back, pair) => {
    const foot = footOf(x, ground - back, legs[pair], 7, 4);
    legShape(mask, [x, 58], foot, legs[pair][1], 13, 10);
    mask.ellipse(foot[0] + 1.5, foot[1] - 3, 6, 3.4, W);
    return foot;
  };
  const toes = ([x, y], light) => {
    canvas.rect(x + 1, y - 3, 1, 3, white[light]);
    canvas.rect(x + 4, y - 3, 1, 3, white[light]);
  };
  // The tail curls up over the back, with a white tip.
  const [tipX, tipY] = [20 + tail * 3, 25 + Math.abs(tail)];
  canvas.draw(part(size, (mask) => mask.stroke([[19, 50], [10, 44], [7 + tail, 34], [11 + tail * 2, 26], [tipX, tipY]], (t) => 7 + 5 * Math.sin(Math.PI * Math.min(1, t * 1.1)), W), (x, y) => (x + (y - 30) * -0.8 > 14 + tail * 2 && y < 33 ? white : fox), { round: 6, hair: [5, -1.1], fluff: 2, seed: 2 }), 0, 0);

  const farFeet = [];
  const socks = (x, y) => (y > ground - 11 + Math.sin(x * 1.7) ? white : fox);
  canvas.draw(part(size, (mask) => farFeet.push(leg(mask, 57, 3, 1), leg(mask, 30, 3, 0)), socks, { round: 5, hair: [4, 1.5], light: -0.22 }), 0, 0);
  farFeet.forEach((foot) => toes(foot, 0));
  const nearFeet = [];
  const chest = (x, y) => (Math.hypot((x - 61) / 13, (y - 56) / 15) < 1 || (y > 63 + Math.sin(x) && x > 26 && x < 48 && y < 72) ? white : socks(x, y));
  const body = part(size, (mask) => {
    mask.polygon(blob([[18, 45], [28, 40], [46, 38], [60, 40], [67, 50], [63, 62], [50, 67], [32, 67], [18, 63], [13, 54]]), W);
    nearFeet.push(leg(mask, 50, 0, 0), leg(mask, 21, 0, 1));
  }, chest, { round: 14, hair: [5, 2.1], seed: 7, light: 0.06 });
  shade(body, (mask) => mask.stroke([[28, 48], [32, 57], [28, 67]], (t) => 1.2 + t, W));
  shade(body, (mask) => mask.ellipse(56, 38, 23, 16, W));
  canvas.draw(body, 0, 0);
  nearFeet.forEach((foot) => toes(foot, 1));

  const [hx, hy] = [55, 35 + nod];
  const ears = [
    [[[hx - 17, hy - 6], [hx - 18, hy - 15 + ear], [hx - 15 - ear, hy - 25 + ear * 3], [hx - 8, hy - 20 + ear], [hx - 3, hy - 13]], [[hx - 14, hy - 10], [hx - 13 - ear, hy - 20 + ear * 3], [hx - 7, hy - 13]]],
    [[[hx + 5, hy - 13], [hx + 9, hy - 20], [hx + 16, hy - 25 + ear], [hx + 19, hy - 14], [hx + 18, hy - 6]], [[hx + 9, hy - 13], [hx + 15, hy - 20 + ear], [hx + 16, hy - 10]]],
  ];
  for (const [shape, inner] of ears) {
    canvas.draw(part(size, (mask) => mask.polygon(blob(shape), W), fox, { round: 6, hair: [4, -1.6], seed: 5 }), 0, 0);
    canvas.polygon(inner, (x, y, u) => coats.skin[u < 0.45 ? 2 : 3]);
  }
  const face = (x, y) => {
    const [u, v] = [x - hx - 3, y - hy];
    const blaze = Math.abs(u) < 2.6 + Math.max(0, v - 1) * 1.5 && v > -17;
    return blaze || (v > 5 && Math.abs(u) < 17 + Math.sin(y)) ? white : fox;
  };
  canvas.draw(part(size, (mask) => mask.polygon(blob([[hx - 12, hy - 14], [hx + 2, hy - 17], [hx + 14, hy - 13], [hx + 20, hy - 1], [hx + 17, hy + 11], [hx + 3, hy + 16], [hx - 14, hy + 12], [hx - 20, hy]]), W), face, { round: 13, hair: [4, 1.7], fluff: 2, seed: 11, light: 0.05 }), 0, 0);
  // Smooth snout, lighter than the cheeks, with nose and smile.
  canvas.draw(part(size, (mask) => mask.ellipse(hx + 4, hy + 7, 13, 7, W), white, { round: 6, hair: [0], light: 0.14, contrast: 0.8, line: false }), 0, 0);
  if (tongue) {
    canvas.rect(hx + 2, hy + 10, 6, 4 + tongue, coats.skin[0]);
    canvas.rect(hx + 3, hy + 10, 4, 3 + tongue, coats.skin[2]);
  }
  stamp(canvas, hx, hy + 2, ['.nnnnnnn.', 'nngggnnnn', 'nnnnnnnnn', '.nnnnnnn.', '...nnn...', '....n....', 'm...n...m', '.m.m.m.m.', '..m...m..'], { n: '#231820', g: '#6d5f6b', m: '#5d2f2c' });
  if (blink) {
    closedEye(canvas, hx - 12, hy, 6);
    closedEye(canvas, hx + 13, hy, 5);
  } else {
    stamp(canvas, hx - 12, hy - 5, BIG_EYE, EYE);
    stamp(canvas, hx + 13, hy - 5, BIG_EYE_FAR, EYE);
  }
  return finish(canvas, bob);
}

/** Rows of feathers: small arcs, one tone darker. draw paints the area that gets them. */
function feathers(sprite, draw, seed) {
  shade(sprite, (mask) => {
    const area = new Sprite(sprite.width, sprite.height);
    draw(area);
    for (let row = 0; row * 4 < sprite.height; row += 1) {
      for (let column = -1; column * 6 < sprite.width; column += 1) {
        const [x, y] = [column * 6 + (row % 2) * 3 + (seed % 3), row * 4 + (seed % 2)];
        if (area.has(x + 2, y)) for (const [dx, dy] of [[0, 0], [1, 1], [2, 2], [3, 2], [4, 1], [5, 0]]) mask.set(x + dx, y + dy, W);
      }
    }
  });
}

/** Legs of a bird, with three toes. */
function birdLeg(canvas, x, top, ground, [forward, lifted], reach, colors, web = false) {
  const [footX, footY] = footOf(x, ground, [forward, lifted], reach, 3);
  const leg = [[x, top], [(x + footX) / 2 - lifted, (top + footY) / 2], [footX, footY - 2]];
  const toes = web ? [[footX - 2, footY - 1], [footX + 1, footY - 4], [footX + 7, footY - 1]] : [[footX - 3, footY - 1], [footX, footY - 3], [footX + 6, footY - 1]];
  // The line around it is drawn here, or the thin leg would become a line itself.
  canvas.stroke(leg, 4.4, colors[0]);
  canvas.polygon([[toes[0][0] - 1, footY], [toes[1][0], toes[1][1] - 1], [toes[2][0] + 1, footY - 1], [toes[2][0], footY]], colors[0]);
  canvas.stroke(leg, 2, colors[2]);
  canvas.polygon(toes, colors[web ? 3 : 2]);
  if (!web) canvas.rect(footX + 1, footY - 2, 1, 1, colors[1]);
}

/** Hens and the rooster. head: how far the head is moved [forward, down]. */
function hen({ body: plumage, neck = plumage, wing = plumage, line, cock = false }, { legs = STANDING, bob = 0, head = [0, 0], blink = false, tail = 0, open = false }) {
  const size = [76, 76];
  const canvas = new Sprite(...size);
  const ground = 70 + bob;
  const orange = ramps.orange;
  birdLeg(canvas, 38, 58, ground - 2, legs[1], 5, [LINE, orange[0], orange[1], orange[2]]);
  // Tail feathers, the ones at the back first.
  const plume = (points, width, ramp, seed) => canvas.draw(part(size, (mask) => mask.stroke(points, (t) => 2 + width * Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.25)), W), ramp, { round: 3, hair: [3, -1.8], seed }), 0, 0);
  if (cock) {
    const sway = tail * 1.5;
    plume([[24, 48], [18, 36], [19 + sway, 25], [26 + sway, 20]], 5, coats.navy, 1);
    plume([[23, 48], [13, 38], [13 + sway, 27], [18 + sway, 21]], 5, coats.teal, 2);
    plume([[23, 50], [12, 44], [9 + sway, 35], [11 + sway, 28]], 5, coats.navy, 3);
    plume([[23, 52], [14, 50], [8 + sway, 45], [7 + sway, 39]], 5, coats.teal, 4);
    plume([[26, 47], [20, 41], [19 + sway, 34]], 5, coats.gold, 5);
  } else {
    plume([[26, 47], [21, 39], [20 + tail, 32]], 5, plumage, 1);
    plume([[25, 49], [17, 42], [15 + tail, 35]], 5, plumage, 2);
    plume([[25, 52], [16, 47], [12 + tail, 41]], 5, plumage, 3);
  }
  const [hx, hy] = [(cock ? 46 : 44) + head[0], (cock ? 30 : 36) + head[1]];
  const body = part(size, (mask) => {
    mask.polygon(blob([[18, 46], [27, 44], [38, 42], [49, 46], [50, 54], [44, 62], [32, 64], [22, 59]]), W);
    if (!cock) mask.stroke([[42, 52], [(43 + hx) / 2 + 1, (50 + hy) / 2], [hx, hy]], (t) => 21 - 7 * t, W);
  }, plumage, { round: 11, hair: [4, 2.4], fluff: 1, seed: 3, light: 0.08 });
  feathers(body, (mask) => mask.ellipse(43, 54, 7, 8, W), 1);
  canvas.draw(body, 0, 0);
  if (cock) {
    canvas.draw(part(size, (mask) => {
      mask.stroke([[41, 50], [(42 + hx) / 2 + 1, (49 + hy) / 2], [hx, hy]], (t) => 18 - 6 * t, W);
    }, neck, { round: 8, hair: [7, 1.9], fluff: 3, seed: 8 }), 0, 0);
  }
  birdLeg(canvas, 31, 63, ground, legs[0], 5, [LINE, ...orange.slice(1)]);
  const wingShape = part(size, (mask) => mask.polygon(blob([[19, 47], [28, 46], [38, 49], [38, 55], [30, 59], [21, 57], [14, 51]]), W), wing, { round: 6, hair: [5, 2.8], seed: 6, light: 0.04 });
  feathers(wingShape, (mask) => mask.ellipse(27, 53, 11, 6, W), 2);
  canvas.draw(wingShape, 0, 0);

  // Comb, head, beak and wattle. The head goes over into the neck, wherever that is.
  const reach = Math.hypot(40 - hx, 53 - hy);
  const toNeck = [(40 - hx) / reach, (53 - hy) / reach];
  const { red } = ramps;
  const lobes = cock ? [[-5, -7, 3], [-1, -10, 3.4], [4, -9, 3]] : [[-4, -7, 2.4], [0, -9, 2.8], [4, -7, 2.2]];
  for (const [x, y, r] of lobes) canvas.ellipse(hx + x, hy + y, r + 1, r + 1, red[0]);
  for (const [x, y, r] of lobes) canvas.ellipse(hx + x, hy + y, r, r, (px, py, u, v) => red[u + v < -0.3 ? 4 : 3]);
  canvas.ellipse(hx, hy, 7.6, 7.6, neck[0]);
  canvas.draw(part(size, (mask) => {
    mask.ellipse(hx, hy, 7, 7, W);
    if (!cock) mask.stroke([[hx, hy], [hx + toNeck[0] * 7, hy + toNeck[1] * 7]], 11, W);
  }, neck, { round: 7, hair: [3, 1.9], seed: 9, light: 0.08, line: false }), 0, 0);
  const wattle = cock ? 7 : 5;
  canvas.rect(hx + 3, hy + 3, 5, wattle + 1, red[0]);
  canvas.rect(hx + 4, hy + 3, 3, wattle, red[3]);
  canvas.rect(hx + 4, hy + 3, 1, wattle - 1, red[4]);
  canvas.polygon([[hx + 5, hy - 3], [hx + 9, hy - 2], [hx + 13, hy + 2], [hx + 5, hy + 4]], orange[0]);
  canvas.polygon([[hx + 6, hy - 2], [hx + 8, hy - 2], [hx + 12, hy + 1], [hx + 6, hy + 1]], orange[4]);
  canvas.rect(hx + 6, hy + 2 + (open ? 1 : 0), 4, 1, orange[2]);
  if (blink) closedEye(canvas, hx, hy, 4);
  else stamp(canvas, hx, hy - 3, ['.kk.', 'kwkk', 'kwkk', 'kkkk', 'kkbk', '.bb.'], EYE);
  return finish(canvas, bob, line);
}

function duck({ legs = STANDING, bob = 0, head = [0, 0], blink = false, tail = 0 }) {
  const size = [68, 62];
  const canvas = new Sprite(...size);
  const ground = 56 + bob;
  const { orange } = ramps;
  const { white } = coats;
  birdLeg(canvas, 34, 46, ground - 2, legs[1], 4, [LINE, orange[0], orange[1], orange[2]], true);
  const [hx, hy] = [42 + head[0], 23 + head[1]];
  const body = part(size, (mask) => {
    mask.polygon(blob([[10, 30 - tail], [16, 33], [27, 32], [39, 33], [47, 39], [44, 48], [34, 52], [22, 50], [13, 42]]), W);
    mask.stroke([[40, 42], [(42 + hx) / 2 + 1, (40 + hy) / 2], [hx - 1, hy]], (t) => 17 - 6 * t, W);
  }, white, { round: 10, hair: [4, 2.8], fluff: 1, seed: 3, light: 0.09 });
  feathers(body, (mask) => mask.ellipse(42, 44, 6, 6, W), 1);
  canvas.draw(body, 0, 0);
  birdLeg(canvas, 27, 51, ground, legs[0], 4, [LINE, ...orange.slice(1)], true);
  const wing = part(size, (mask) => mask.polygon(blob([[12, 36 - tail], [21, 35], [33, 37], [35, 42], [28, 47], [19, 45]]), W), white, { round: 6, hair: [5, 3], seed: 6, light: 0.04 });
  feathers(wing, (mask) => mask.ellipse(24, 42, 11, 6, W), 2);
  canvas.draw(wing, 0, 0);
  canvas.draw(part(size, (mask) => mask.ellipse(hx, hy, 8.5, 8, W), white, { round: 7, hair: [3, 1.9], seed: 9, light: 0.06, line: false }), 0, 0);
  // Flat bill with a rounded tip.
  canvas.polygon(blob([[hx + 5, hy - 2], [hx + 10, hy - 1], [hx + 15, hy + 2], [hx + 13, hy + 6], [hx + 5, hy + 6]]), orange[0]);
  canvas.polygon(blob([[hx + 6, hy - 1], [hx + 10, hy], [hx + 14, hy + 2], [hx + 12, hy + 4], [hx + 6, hy + 3]]), (x, y, u, v) => orange[v < 0.5 ? 4 : 3]);
  canvas.rect(hx + 6, hy + 5, 6, 1, orange[2]);
  canvas.set(hx + 10, hy + 1, orange[1]);
  if (blink) closedEye(canvas, hx, hy, 4);
  else stamp(canvas, hx, hy - 4, ['.kk.', 'kwkk', 'kwkk', 'kkkk', 'kkbk', '.bb.'], EYE);
  return finish(canvas, bob, '#2a1c22');
}

function chick({ legs = STANDING, bob = 0, head = [0, 0], blink = false, tail = 0 }) {
  const size = [34, 34];
  const canvas = new Sprite(...size);
  const ground = 29 + bob;
  const { yellow, orange } = ramps;
  const small = (x, y, [forward, lifted], color) => {
    const [footX, footY] = footOf(x, y, [forward, lifted], 2, 1);
    canvas.rect(footX - 1, 24, 3, footY - 24, '#4d2a12');
    canvas.rect(footX - 2, footY - 3, 6, 3, '#4d2a12');
    canvas.rect(footX, 24, 1, footY - 25, color);
    canvas.rect(footX - 1, footY - 2, 4, 1, color);
  };
  small(18, ground - 1, legs[1], orange[2]);
  small(13, ground, legs[0], orange[3]);
  const [hx, hy] = [19 + head[0], 15 + head[1]];
  canvas.draw(part(size, (mask) => {
    mask.polygon(blob([[7, 17 - tail], [11, 19], [17, 17], [22, 20], [20, 25], [14, 27], [9, 24]]), W);
    mask.ellipse(hx, hy, 6, 6, W);
  }, yellow, { round: 6, hair: [2, 2.2], fluff: 1, seed: 3, light: 0.08 }), 0, 0);
  canvas.stroke([[10, 20], [13, 23], [16, 21]], 1.4, yellow[2]);
  canvas.polygon([[hx + 5, hy - 1], [hx + 9, hy + 1], [hx + 5, hy + 3]], orange[2]);
  canvas.set(hx + 5, hy, orange[4]);
  if (blink) canvas.rect(hx + 1, hy, 3, 1, EYE.k);
  else stamp(canvas, hx + 1, hy - 2, ['kk.', 'wkk', 'kkk', '.k.'], EYE);
  return finish(canvas, bob, '#4d2a12');
}

/** stretch: 0 sits, 1 is a long leap. */
function rabbit({ bob = 0, stretch = 0, ear = 0, blink = false, nose = 0, nod = 0 }) {
  const size = [68, 66];
  const canvas = new Sprite(...size);
  const ground = 58;
  const { hazel, white } = coats;
  const paw = (points, wide, options) => canvas.draw(part(size, (mask) => mask.stroke(points, wide, W), hazel, { round: 3, hair: [3, 1.6], ...options }), 0, 0);
  const back = 25 - stretch * 5;
  canvas.draw(part(size, (mask) => mask.ellipse(back - 8, 49 - stretch * 2, 4, 4, W), white, { round: 5, hair: [3, 2.6], fluff: 1, light: 0.06 }), 0, 0);
  paw([[40, 48], [42 + stretch * 8, ground - 3 - stretch]], 6, { light: -0.2 });
  const [hx, hy] = [41 + stretch * 2, 36 + nod];
  // Ears, the far one first.
  for (const [x, lean, light] of [[4, 2, -0.12], [-3, -2, 0]]) {
    const tip = [hx + x + lean - stretch * 8 - ear * 2, hy - 19 + stretch * 5 + ear];
    canvas.draw(part(size, (mask) => mask.stroke([[hx + x, hy - 6], [hx + x + lean * 0.4 - stretch * 3, hy - 13], tip], (t) => 4.6 + 2.6 * Math.sin(Math.PI * t), W), hazel, { round: 4, hair: [4, -1.5], light, seed: 4 }), 0, 0);
    canvas.stroke([[hx + x + 0.5, hy - 8], [hx + x + 0.5 + lean * 0.4 - stretch * 3, hy - 13], [tip[0] + 0.5, tip[1] + 2]], (t) => 3 - t * 1.6, coats.skin[light ? 2 : 3]);
  }
  const body = part(size, (mask) => {
    mask.polygon(blob([[back - 6, 49], [back - 1, 41 + stretch], [back + 7, 38 + stretch], [37, 40], [44, 45], [42, 53], [32, 56], [back, 56]]), W);
    mask.stroke([[36, 48], [37 + stretch * 10, ground - 3]], 7, W);
  }, (x, y) => (Math.hypot((x - 46) / 8, (y - 48) / 9) < 1 ? white : hazel), { round: 11, hair: [4, 2.2], fluff: 1, seed: 6, light: 0.05 });
  shade(body, (mask) => mask.stroke([[back + 5, 43], [back + 11, 48], [back + 10, 55]], 1.8, W));
  shade(body, (mask) => mask.ellipse(hx, hy + 5, 12, 9, W));
  canvas.draw(body, 0, 0);
  paw([[back + 2, ground - 4], [back + 10 - stretch * 16, ground - 3]], 6, { light: 0.05 });
  canvas.draw(part(size, (mask) => {
    mask.ellipse(hx, hy, 10.5, 9.5, W);
    mask.ellipse(hx + 5, hy + 3, 7.5, 6, W);
  }, (x, y) => (Math.hypot((x - hx - 7) / 7, (y - hy - 6) / 4.5) < 1 ? white : hazel), { round: 9, hair: [3, 1.9], fluff: 1, seed: 9, light: 0.06 }), 0, 0);
  canvas.rect(hx + 9, hy + 1 + nose, 4, 2, coats.skin[1]);
  canvas.set(hx + 10, hy + 3 + nose, coats.skin[0]);
  canvas.rect(hx + 7, hy + 5, 3, 1, hazel[1]);
  if (blink) closedEye(canvas, hx, hy, 5);
  else stamp(canvas, hx, hy - 5, ['.kkk.', 'kwwkk', 'kwwkk', 'kkkkk', 'kkkdk', 'kdbdk', '.bbb.'], EYE);
  return finish(canvas, bob);
}

/** The two animations of an animal. idle and walk list the pose of every frame. */
function animal(name, draw, { idle, walk, foot, shadow, solid = [] }) {
  return [
    { name: `${name}-idle`, frames: idle.map((pose) => draw(pose)), rate: 3, foot, shadow, solid },
    { name: `${name}-walk`, frames: walk.map((pose, frame) => draw({ legs: STEPS[frame], ...pose })), rate: 7, foot, shadow },
  ];
}

const cowItems = (name, coat) => animal(name, (pose) => cow(coat, pose), {
  idle: [{}, { tail: 1, chew: 2 }, { ear: 1, blink: true }, { tail: -0.6, chew: -2 }],
  walk: [{ nod: 1, tail: 0.6 }, { bob: 2 }, { nod: 1, tail: -0.6 }, { bob: 2 }],
  foot: [74, 116],
  shadow: [[6, -2, 66, 11]],
  solid: [[-52, -12, 104, 14]],
});
const henItems = (name, looks) => animal(name, (pose) => hen(looks, pose), {
  idle: [{}, { tail: 1, blink: true }, { head: [6, 26], open: true }, { head: [5, 16], tail: 1 }],
  walk: [{ head: [2, 0] }, { bob: 1, tail: 1 }, { head: [2, 0] }, { bob: 1, tail: 1 }],
  foot: [34, 70],
  shadow: [[2, -1, looks.cock ? 20 : 18, 4]],
});

saveGroup('animals', [
  ...cowItems('cow', coats.black),
  ...cowItems('cow-brown', coats.brown),
  ...animal('sheep', sheep, {
    idle: [{}, { graze: 0.5, ear: 1 }, { graze: 1 }, { graze: 0.5, chew: 1, blink: true, tail: 1 }],
    walk: [{}, { bob: 2, ear: 1 }, {}, { bob: 2, ear: 1 }],
    foot: [46, 86], shadow: [[4, -2, 38, 7]], solid: [[-30, -8, 60, 10]],
  }),
  ...animal('pig', pig, {
    idle: [{}, { tail: 1, snout: -1 }, { ear: 1, blink: true }, { tail: -1, snout: -1 }],
    walk: [{ nod: 1 }, { bob: 2, ear: 1, tail: 1 }, { nod: 1 }, { bob: 2, ear: 1, tail: -1 }],
    foot: [48, 76], shadow: [[4, -2, 38, 7]], solid: [[-30, -8, 60, 10]],
  }),
  ...animal('dog', dog, {
    idle: [{ tongue: 1 }, { tail: 1, tongue: 2 }, { blink: true, ear: 1 }, { tail: 1, tongue: 2 }],
    walk: [{ nod: 1, tail: 1 }, { bob: 2, ear: 1 }, { nod: 1, tail: -1 }, { bob: 2, ear: 1 }],
    foot: [39, 78], shadow: [[3, -2, 29, 6]],
  }),
  ...henItems('hen', { body: coats.white, line: '#2a1c22' }),
  ...henItems('hen-brown', { body: coats.rust, neck: coats.fox, line: LINE }),
  ...henItems('rooster', { body: coats.rust, neck: coats.gold, wing: coats.teal, line: LINE, cock: true }),
  ...animal('duck', duck, {
    idle: [{}, { tail: 2 }, { head: [1, 2], blink: true }, { tail: 2 }],
    walk: [{ head: [1, 0] }, { bob: 1, tail: 1 }, { head: [1, 0] }, { bob: 1, tail: 1 }],
    foot: [31, 56], shadow: [[2, -1, 18, 4]],
  }),
  ...animal('chick', chick, {
    idle: [{}, { tail: 1 }, { head: [2, 5] }, { blink: true }],
    walk: [{}, { bob: 1, tail: 1 }, {}, { bob: 1, tail: 1 }],
    foot: [16, 29], shadow: [[1, -1, 8, 2]],
  }),
  // The walk of the rabbit is a hop: crouch, leap, highest point, landing.
  ...animal('rabbit', rabbit, {
    idle: [{}, { nose: -1, ear: 1 }, { blink: true }, { nose: -1 }],
    walk: [{ nod: 2, ear: 1 }, { stretch: 0.7, bob: 4 }, { stretch: 1, bob: 6, ear: 1 }, { stretch: 0.4, bob: 1, nod: 1 }],
    foot: [31, 58], shadow: [[2, -1, 16, 4]],
  }),
]);
