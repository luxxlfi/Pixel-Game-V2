/** The log cabin of the player, the smoke of its chimney, and the things in its yard. */
import { Sprite, THING_LINE, noise, ramps, random, smooth, tone, tuft } from './kit.mjs';
import { saveGroup } from './atlas.mjs';

const LOG_END = ['#4a2a2b', '#6b4037', '#825240', '#9a674c', '#b3805d', '#c99a72'];

const CRATE = ['#33210f', '#55371a', '#785224', '#99702f', '#b58d3f', '#cfab58'];
const RED_CRATE = ['#331a1a', '#542c28', '#743f35', '#935643', '#ae7054', '#c88f6c'];
const COAL = ['#131216', '#222026', '#323039', '#464450', '#65636f', '#8d8b96'];
const BURLAP = ['#3d322c', '#5c4d42', '#7a6956', '#97846b', '#b19d80', '#cab899'];
const ROPE = ['#46332f', '#725a50', '#967c6d', '#b79d89', '#d4bea7', '#eadac4'];
const LINEN = ['#4a3630', '#6d5447', '#8c6f5c', '#a68872', '#bfa38b', '#d6bea5'];
const NET = ['#28323f', '#3d4c5e', '#647a8c'];
const STUMP = ['#331719', '#582b20', '#7d4326', '#a1602f', '#c17e40', '#d9a05c'];
const SPLIT = ['#4a3324', '#7a5f3c', '#a08552', '#c0a566', '#d9c27e', '#ecdba0'];
const SMOKE = ['#8f979b', '#abb2b4', '#c5cbca', '#dbdfdc', '#eff1ed'];

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const fraction = (value) => value - Math.floor(value);

// ---------------------------------------------------------------- Wood

/** Paint of a round log that lies from left to right. shade(x, y) makes parts darker, for example below a roof. */
function lyingLog(top, height, { ramp = ramps.log, seed = 1, shade = () => 0 } = {}) {
  const [grain, blotch] = [noise(seed), noise(seed + 50)];
  return (x, y) => {
    const v = (y + 0.5 - top) / height;
    if (v > 0.95) return ramp[0];
    let light = v < 0.08 ? 0.5 : v < 0.24 ? 0.92 : 0.8 - Math.max(0, v - 0.34) * 0.96;
    const line = grain(x / 26, v * 13);
    if (line > 0.7) light -= 0.17;
    else if (line < 0.24) light += 0.1;
    light += (blotch(x / 40, v * 2) - 0.5) * 0.14;
    return tone(ramp, clamp(light - shade(x, y), 0.02));
  };
}

/** The sawn end of a log, with rings and a crack. */
function logEnd(sprite, x, y, radius, { ramp = LOG_END, seed = 1, shade = 0 } = {}) {
  const wobble = noise(seed);
  const crack = random(seed)() * 6.28;
  sprite.ellipse(x, y, radius, radius * 0.98, (px, py, u, v) => {
    const reach = Math.hypot(u, v);
    const facing = (-u - v) * 0.7;
    if (reach > 0.9) return ramps.log[0];
    if (reach > 0.72) return tone(ramps.log, clamp(0.55 + facing * 0.42 - shade));
    const turn = Math.atan2(v, u);
    const ring = fraction(reach * 3.1 + wobble(Math.cos(turn) * 2 + 5, Math.sin(turn) * 2 + 5) * 0.8);
    const split = Math.abs(Math.atan2(Math.sin(turn - crack), Math.cos(turn - crack))) * reach * radius < 0.8 && reach > 0.12;
    return tone(ramp, clamp(0.6 + facing * 0.2 - (ring < 0.32 ? 0.2 : 0) - (split ? 0.32 : 0) - shade, 0.02));
  });
}

/** A straight beam from one point to another. Its ends are cut upright, like the boards along the edge of a roof. */
function board(sprite, [x1, y1], [x2, y2], thickness, { ramp = ramps.beam, seed = 1, base = 0.62 } = {}) {
  const grain = noise(seed);
  const half = thickness / 2;
  sprite.polygon([[x1, y1 - half], [x2, y2 - half], [x2, y2 + half], [x1, y1 + half]], (x, y) => {
    const along = (x + 0.5 - x1) / (x2 - x1);
    const v = (y + 0.5 - (y1 + (y2 - y1) * along - half)) / thickness;
    const toEnd = Math.min(along, 1 - along) * Math.abs(x2 - x1);
    if (toEnd < 1 || v < 1.2 / thickness || v > 1 - 1.4 / thickness) return ramp[0];
    const line = grain(x / 17, v * 7);
    return tone(ramp, clamp(base + 0.24 - v * 0.52 - (line > 0.66 ? 0.17 : 0) + (line < 0.25 ? 0.09 : 0), 0.17));
  });
}

/** A shadow that falls on wood: one or more steps darker in the same ramp. */
function darken(sprite, left, top, width, height, ramp, steps = 1) {
  sprite.rect(left, top, width, height, (x, y) => {
    const step = ramp.indexOf(sprite.get(x, y));
    return step < 0 ? null : ramp[Math.max(0, step - steps)];
  });
}

/** Outlines a group of things. Those that have a line of their own already do not get a second one. */
function outlineGroup(sprite) {
  const open = (x, y) => sprite.has(x, y) && sprite.get(x, y) !== THING_LINE;
  sprite.outline((x, y) => (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1) ? THING_LINE : null));
}

/** Upright planks side by side. */
function planks(sprite, left, top, width, height, count, { ramp = ramps.plank, seed = 1, base = 0.66 } = {}) {
  const grain = noise(seed);
  const next = random(seed);
  const shades = Array.from({ length: count }, () => (next() - 0.5) * 0.16);
  sprite.rect(left, top, width, height, (x, y, u) => {
    const place = u * count;
    const index = Math.min(count - 1, Math.floor(place));
    const across = (place - index) * (width / count);
    if (across < 1 && index) return ramp[0];
    const line = grain(x * 0.8 + index * 9, y / 15);
    const edge = across < 2.4 ? 0.14 : across > width / count - 1.4 ? -0.16 : 0;
    return tone(ramp, clamp(base + shades[index] + edge - (line > 0.68 ? 0.17 : 0) + (line < 0.22 ? 0.08 : 0), 0.17));
  });
}

// ---------------------------------------------------------------- Straw

const LAYER = 46;
const BUNDLE = 27;

/**
 * Straw roof. down: distance from the ridge, along the straw. side: distance along the ridge.
 * Layers overlap like shingles: each ends in a frayed edge that throws a shadow on the next one.
 */
function straw(seed, base) {
  const [fray, stalk, bend, patch] = [noise(seed), noise(seed + 1), noise(seed + 2), noise(seed + 3)];
  const bundleAt = (layer, side) => fraction((side + layer * 11 + (bend(layer * 3.7, side / 30) - 0.5) * 16) / BUNDLE);
  const edge = (layer, side) => {
    if (layer < 0) return -99;
    const round = Math.sin(Math.PI * bundleAt(layer, side));
    return (layer + 1) * LAYER + round * 6 - 5 + (fray(side / 1.7, layer * 5) - 0.5) * 9;
  };
  return (down, side) => {
    let layer = Math.max(0, Math.floor(down / LAYER) - 1);
    while (down >= edge(layer, side)) layer += 1;
    const [toEdge, fromEdge] = [edge(layer, side) - down, down - edge(layer - 1, side)];
    const bundle = bundleAt(layer, side);
    let light = base + 0.1 - bundle * 0.16 - down * 0.0006 + (patch(down / 50, side / 50) - 0.5) * 0.12;
    const line = stalk(down / 19 + layer * 7, side * 0.95);
    light += line > 0.64 ? -0.17 : line < 0.32 ? 0.14 : 0;
    // The gap between two bundles is only open near their ends.
    if (bundle > 0.93 && toEdge < 26) light -= toEdge < 14 ? 0.34 : 0.18;
    if (fromEdge < 3) light -= 0.44;
    else if (fromEdge < 9) light -= 0.24;
    else if (fromEdge < 14) light -= 0.08;
    if (toEdge < 7) light += 0.08;
    return tone(ramps.thatch, clamp(light, 0.02, 0.99));
  };
}

// ---------------------------------------------------------------- Stone

/** Courses of stones. */
function masonry(seed, height = 15, length = 24) {
  const next = random(seed);
  const shades = Array.from({ length: 97 }, () => (next() - 0.5) * 0.3);
  const rough = noise(seed);
  return (x, y, shade = 0) => {
    const row = Math.floor(y / height);
    const place = (x + (row % 2) * length * 0.5 + (row % 3) * 5) / length;
    const stone = Math.floor(place);
    const [across, down] = [(place - stone) * length, y - row * height];
    if (across < 1.2 || down < 1.2) return ramps.stone[0];
    const corner = (across < 2.6 || across > length - 1.6) && (down < 2.6 || down > height - 1.6);
    if (corner) return ramps.stone[0];
    let light = 0.56 + shades[Math.abs(row * 13 + stone * 7) % 97] - down * 0.011;
    if (down < 3.2 || across < 3) light += 0.16;
    if (down > height - 2.5) light -= 0.14;
    if (rough(x / 4, y / 3) > 0.72) light -= 0.12;
    return tone(ramps.stone, clamp(light - shade, 0.17));
  };
}

// ---------------------------------------------------------------- Cabin

const RIDGE = 236;
const DOOR = 274;
const SILL = 590;
const SLOPE = 0.43;
const ROOF_DEPTH = 302;
const LOG = 40;
const EAVES = 231;
/** The front edge of the main roof. */
const roofFront = (x) => 321 + Math.abs(x - RIDGE) * SLOPE;
const WING_SILL = SILL - 34;
const wingRoofFront = (x) => 384 + (x - 466) * 0.29;

/** Glass between orange boards. half makes it a half circle. */
function window(sprite, left, top, width, height) {
  const [frame, glass] = [ramps.beam, ramps.glass];
  const pane = (x, y) => tone(glass, (x - left) + (y - top) * 0.6 < width * 0.62 ? 0.66 : (x - left) + (y - top) * 0.6 < width * 0.8 ? 0.8 : 0.42);
  sprite.rect(left - 1, top - 1, width + 2, height + 2, ramps.log[0]);
  sprite.rect(left, top, width, height, (x, y, u) => tone(frame, 0.72 - u * 0.24));
  sprite.rect(left + 5, top + 6, width - 10, height - 11, glass[0]);
  sprite.rect(left + 6, top + 7, width - 12, height - 13, pane);
  sprite.rect(left + 6, top + 7, width - 12, 2, glass[1]);
  const middle = left + width / 2;
  sprite.rect(middle - 2, top + 5, 4, height - 10, (x) => frame[x < middle ? 4 : 2]);
  sprite.rect(left + 5, top + height * 0.36, width - 10, 4, (x, y, u, v) => frame[v < 0.5 ? 4 : 2]);
  // The lintel and the sill stick out a little.
  for (const [y, tall] of [[top - 4, 8], [top + height - 3, 8]]) {
    sprite.rect(left - 5, y - 1, width + 10, tall + 2, ramps.log[0]);
    sprite.rect(left - 4, y, width + 8, tall, (x, py, u, v) => tone(frame, v < 0.3 ? 0.88 : v < 0.7 ? 0.64 : 0.4));
  }
}

function halfRoundWindow(sprite, x, y, radius) {
  const [frame, glass] = [ramps.beam, ramps.glass];
  const upper = (paint) => (px, py, u, v) => (py < y ? paint(px, py, u, v) : null);
  sprite.ellipse(x, y, radius + 2, radius * 0.86 + 2, upper(() => ramps.log[0]));
  sprite.ellipse(x, y, radius, radius * 0.86, upper((px, py, u, v) => tone(frame, 0.72 - u * 0.18 - v * 0.1)));
  sprite.ellipse(x, y, radius - 6, radius * 0.86 - 6, upper((px, py, u, v) => {
    const turn = Math.atan2(-v, u) / Math.PI;
    if ([0.25, 0.5, 0.75].some((bar) => Math.abs(turn - bar) * Math.hypot(u, v) < 0.036)) return frame[3];
    if (Math.hypot(u, v) < 0.24) return frame[3];
    return tone(glass, Math.hypot(u, v) > 0.88 ? 0.2 : turn > 0.5 ? 0.62 : turn > 0.25 ? 0.45 : 0.62);
  }));
  sprite.rect(x - radius - 5, y - 2, radius * 2 + 10, 9, ramps.log[0]);
  sprite.rect(x - radius - 4, y - 1, radius * 2 + 8, 7, (px, py, u, v) => tone(frame, v < 0.3 ? 0.88 : v < 0.7 ? 0.64 : 0.4));
}

/** Logs on top of each other from the ground up. The ends that stick out past the corner are rounded. */
function logWall(sprite, left, right, bottom, rows, { seed, shade, inside = () => true, round = [true, true] }) {
  for (let row = 0; row < rows; row += 1) {
    const top = bottom - (row + 1) * LOG;
    const paint = lyingLog(top, LOG, { seed: seed + row * 3, shade });
    const uneven = (row % 2) * 4;
    const [from, to] = [left + (round[0] ? uneven : 0), right - (round[1] ? 4 - uneven : 0)];
    sprite.rect(from, top, to - from, LOG, (x, y, u, v) => {
      const curve = 7 * (1 - Math.sqrt(1 - (2 * v - 1) ** 2));
      if ((round[0] && x < from + curve) || (round[1] && x >= to - curve) || !inside(x, y)) return null;
      return paint(x, y);
    });
  }
}

function door(sprite, x, bottom) {
  const [width, height, frame] = [92, 140, 10];
  const [left, top] = [x - width / 2, bottom - height];
  sprite.rect(left - frame - 1, top - frame - 1, width + frame * 2 + 2, height + frame + 1, ramps.log[0]);
  const grain = noise(31);
  sprite.rect(left - frame, top, width + frame * 2, height, (px, y, u) => {
    const inner = px < x ? px - left + frame : px - x - width / 2;
    return tone(ramps.beam, 0.8 - (inner / frame) * 0.42 - (grain(px / 2, y / 14) > 0.66 ? 0.17 : 0) + (u > 0.5 ? -0.06 : 0));
  });
  sprite.rect(left - frame - 5, top - frame - 2, width + frame * 2 + 10, frame + 3, ramps.log[0]);
  board(sprite, [left - frame - 4, top - frame / 2], [left + width + frame + 4, top - frame / 2], frame + 2, { seed: 32, base: 0.7 });
  sprite.rect(left, top + 1, width, height - 1, ramps.plank[0]);
  planks(sprite, left + 2, top + 3, width - 4, height - 5, 5, { seed: 33, base: 0.68 });
  // Shadow of the frame, on the top and the left of the door.
  sprite.rect(left + 2, top + 3, width - 4, 5, (px, y) => (sprite.get(px, y) === ramps.plank[0] ? null : ramps.plank[2]));
  sprite.rect(left + 2, top + 3, 3, height - 5, ramps.plank[2]);
  // Two cross boards with iron nails.
  for (const y of [top + 22, bottom - 34]) {
    sprite.rect(left + 5, y - 1, width - 10, 15, ramps.plank[0]);
    sprite.rect(left + 6, y, width - 12, 12, (px, py, u, v) => tone(ramps.plank, (v < 0.2 ? 0.95 : v < 0.7 ? 0.78 : 0.55) - (grain(px / 13, py) > 0.68 ? 0.17 : 0)));
    for (let nail = 0; nail < 5; nail += 1) {
      const nailX = Math.round(left + 10 + nail * 17.6);
      sprite.rect(nailX, y + 5, 3, 3, ramps.metal[1]);
      sprite.set(nailX, y + 5, ramps.metal[4]);
    }
  }
  // Handle: a ring on a plate.
  const [handleX, handleY] = [left + width - 17, bottom - 66];
  sprite.ellipse(handleX, handleY + 7, 8, 9, (px, py, u, v) => (Math.hypot(u, v) > 0.42 ? ramps.metal[0] : null));
  sprite.ellipse(handleX, handleY + 7, 7, 8, (px, py, u, v) => (Math.hypot(u, v) > 0.66 ? ramps.metal[u + v < 0 ? 4 : 2] : null));
  sprite.rect(handleX - 5, handleY - 6, 10, 9, ramps.metal[0]);
  sprite.rect(handleX - 4, handleY - 5, 8, 7, (px, py, u, v) => ramps.metal[u + v < 0.7 ? 4 : 2]);
}

/** A flat stone in front of the door. It lies lower than the sill, so whoever stands on it is drawn in front of the door. */
function doorStep(sprite, x, top) {
  const rough = noise(77);
  sprite.polygon([[x - 58, top], [x + 58, top], [x + 61, top + 9], [x + 57, top + 15], [x - 57, top + 15], [x - 61, top + 8]], (px, py, u, v) => {
    if (v < 0.1) return ramps.stone[0];
    if (v > 0.62) return tone(ramps.stone, v > 0.92 ? 0.2 : 0.38);
    if (Math.abs(u - 0.37 - v * 0.03) < 0.007 || Math.abs(u - 0.7 + v * 0.02) < 0.007) return ramps.stone[1];
    return tone(ramps.stone, 0.76 - u * 0.14 - (rough(px / 7, py / 2) > 0.62 ? 0.16 : 0));
  });
}

function chimney(sprite, left, top) {
  const width = 66;
  const wall = masonry(11, 15, 25);
  // Straw lies against the foot of the wall.
  const fray = noise(13);
  const bottom = (x) => top + 99 + (left + width - x) * SLOPE + (fray(x / 2.6, 0) - 0.5) * 13;
  sprite.rect(left + 4, top + 40, width - 8, 110, (x, y, u) => {
    if (y > bottom(x)) return null;
    if (u < 0.02 || u > 0.98 || y > bottom(x) - 2) return ramps.stone[0];
    return wall(x - left, y - top, (u > 0.72 ? 0.17 : 0) + (y < top + 56 ? 0.2 : 0) + 0.1);
  });
  // The cap: a flat top with the opening, and a front of large stones.
  const cap = (grow, paint) => {
    sprite.rect(left - grow, top + 5 - grow, width + grow * 2, 41 + grow * 2, paint);
    sprite.rect(left + 4 - grow, top + 1 - grow, width - 8 + grow * 2, 48 + grow * 2, paint);
  };
  cap(0, ramps.stone[0]);
  const rough = noise(12);
  cap(-1.4, (x, y) => {
    const [across, down] = [x - left, y - top];
    if (down > 32) return down < 34 ? ramps.stone[1] : wall(across + 6, down - 34 + 30, across > 50 ? 0.24 : 0.12);
    if (Math.abs(across - 33) < 1 || (Math.abs(down - 17) < 1 && (across < 16 || across > 50))) return ramps.stone[2];
    return tone(ramps.stone, 0.84 - (across / width) * 0.14 - (rough(across / 6, down / 4) > 0.64 ? 0.16 : 0) + (down < 4 || across < 4 ? 0.12 : 0));
  });
  sprite.rect(left + 15, top + 9, width - 30, 17, ramps.stone[0]);
  sprite.rect(left + 17, top + 11, width - 34, 13, (x, y, u, v) => (v < 0.45 ? '#1c1719' : '#2a2224'));
}

function cabin() {
  const sprite = new Sprite(584, 616);
  const [cornerLeft, cornerRight, wingCorner] = [66, 408, 536];

  // The wing stands a little further back, half behind the main house.
  const wingShade = (x, y) => clamp(0.44 - (y - wingRoofFront(x) - 22) * 0.024, 0, 0.44) + clamp(0.34 - (x - 446) * 0.016, 0, 0.34);
  logWall(sprite, 420, 566, WING_SILL, 5, { seed: 120, shade: wingShade, inside: (x, y) => y > wingRoofFront(x) - 6, round: [false, true] });
  for (let row = 0; row < 4; row += 1) logEnd(sprite, wingCorner, WING_SILL + 8 - 19 - row * LOG, 20, { seed: 140 + row, shade: row === 3 ? 0.24 : 0.04 });
  darken(sprite, 503, 458, 6, 58, ramps.log);
  darken(sprite, 468, 512, 42, 5, ramps.log);
  window(sprite, 471, 456, 34, 56);
  const wingStraw = straw(201, 0.54);
  const [wingTop, wingRim] = [noise(204), noise(202)];
  for (let x = 462; x < 582; x += 1) {
    for (let y = 150; y < 440; y += 1) {
      const side = y - wingRoofFront(x) + 224;
      const color = side > wingTop(x / 7, 1) * 5 && side < 224 ? wingStraw(x - 466 + 26, side) : null;
      if (color && x < 574 + (wingRim(side / 1.8, 0) - 0.5) * 10 - Math.abs(fraction(side / 27) - 0.5) * 5) sprite.set(x, y, color);
    }
  }
  // The main roof throws a shadow on the lower one.
  const shadowEdge = noise(203);
  sprite.recolor((color, x, y) => {
    const step = ramps.thatch.indexOf(color);
    const edge = 478 + (shadowEdge(y / 3, 0) - 0.5) * 8;
    return step < 0 || x > edge + 5 ? color : ramps.thatch[Math.max(0, step - (x > edge ? 1 : 2))];
  });
  board(sprite, [452, wingRoofFront(452) + 8], [571, wingRoofFront(571) + 8], 19, { seed: 210, base: 0.56 });

  // Main house. The roof throws a shadow on the logs below it.
  const shade = (x, y) => clamp(0.46 - (y - roofFront(x) - 26) * 0.024, 0, 0.42);
  logWall(sprite, 28, 446, SILL, 7, { seed: 20, shade, inside: (x, y) => y > roofFront(x) - 6 && (y > SILL - 5 * LOG || (x > 40 && x < 432)) });
  for (const [index, x] of [cornerLeft, cornerRight].entries()) {
    for (let row = 0; row < 4; row += 1) logEnd(sprite, x, SILL + 13 - 20 - row * LOG, 21, { seed: 60 + index * 10 + row, shade: row === 3 ? 0.3 : 0 });
  }
  // Shadows of what sticks out: the corners, the windows and the door.
  for (const [left, top, width, height] of [[84, 460, 7, 130], [426, 460, 7, 130], [97, 550, 45, 5], [154, 550, 45, 5], [138, 485, 5, 58], [195, 485, 5, 58], [331, 440, 6, 150], [196, 415, 80, 5]]) {
    darken(sprite, left, top, width, height, ramps.log);
  }
  halfRoundWindow(sprite, RIDGE, 408, 35);
  window(sprite, 101, 482, 36, 60);
  window(sprite, 158, 482, 36, 60);
  doorStep(sprite, DOOR, SILL);
  door(sprite, DOOR, SILL);

  // Main roof.
  const [leftStraw, rightStraw] = [straw(301, 0.68), straw(302, 0.59)];
  const [rimNoise, topNoise] = [noise(303), noise(304)];
  for (let x = 1; x < 476; x += 1) {
    const down = Math.abs(x + 0.5 - RIDGE);
    for (let y = 8; y < 430; y += 1) {
      const side = y - roofFront(x) + ROOF_DEPTH;
      if (side >= ROOF_DEPTH + 2 || side < topNoise(x / 7, 1) * 5) continue;
      if (down > EAVES - Math.abs(fraction(side / BUNDLE) - 0.5) * 7 + (rimNoise(side / 1.8, 3) - 0.5) * 9) continue;
      sprite.set(x, y, (x < RIDGE ? leftStraw : rightStraw)(down, side + (x < RIDGE ? 0 : 14)));
    }
  }

  // Boards along the front edge. A shorter one below makes them look thick, and they cross at the top.
  for (const way of [1, -1]) {
    const point = (reach, drop) => [RIDGE + way * reach, 321 + reach * SLOPE + drop];
    const seed = 400 + way;
    const base = way < 0 ? 0.68 : 0.56;
    board(sprite, point(96, 27), point(204, 25), 16, { seed: seed + 5, base: base - 0.14 });
    board(sprite, point(-66, 10), point(226, 10), 21, { seed, base });
  }

  // The ridge beam lies on top and shows its sawn end.
  const beamGrain = noise(500);
  const wave = noise(501);
  sprite.rect(RIDGE - 25, 2, 50, 316, (x, y) => {
    const half = 21.5 + (wave(y / 16, x < RIDGE ? 1 : 9) - 0.5) * 2.4;
    const u = (x + 0.5 - RIDGE) / half;
    if (Math.abs(u) > 1 || y < 2 + 13 * (1 - Math.sqrt(Math.max(0, 1 - u * u)))) return null;
    if (Math.abs(u) > 0.93) return ramps.beam[0];
    const line = beamGrain(x / 2.6, y / 30);
    return tone(ramps.beam, clamp(0.74 - Math.abs(u + 0.35) * 0.4 - (line > 0.64 ? 0.17 : 0) + (line < 0.28 ? 0.1 : 0) + (y < 12 ? 0.1 : 0), 0.18, 0.92));
  });
  for (const [x, y, way] of [[RIDGE - 21, 104, -1], [RIDGE + 21, 214, 1]]) {
    sprite.stroke([[x, y + 4], [x + way * 11, y - 5]], 9, ramps.beam[0]);
    sprite.stroke([[x - way * 3, y + 4], [x + way * 10, y - 4]], 6, (px, py, along) => ramps.beam[along > 0.75 ? 4 : 2]);
  }
  logEnd(sprite, RIDGE, 317, 23, { ramp: ramps.beam, seed: 8 });

  chimney(sprite, 72, 62);
  sprite.outline(THING_LINE);

  // Grass along the walls, but not in front of the door.
  const next = random(9);
  for (const [from, to, y] of [[34, 206, SILL + 3], [340, 446, SILL + 3], [452, 556, WING_SILL + 4]]) {
    // The logs at the corners reach further down.
    const ground = (x) => y + ([cornerLeft, cornerRight, wingCorner].some((corner) => Math.abs(x - corner) < 20) ? 10 : 1);
    for (let x = from; x < to; x += 9 + next() * 16) tuft(sprite, x, ground(x) + next() * 3, { seed: 900 + Math.round(x), height: 8 + next() * 7, spread: 11, blades: 6 });
  }
  return sprite;
}

// ---------------------------------------------------------------- Smoke

/** A puff that grows, gets holes and falls apart. */
function smoke() {
  const lobes = [[0, 0.44, 0.52], [-0.48, 0.16, 0.5], [0.48, 0.18, 0.5], [-0.22, -0.42, 0.56], [0.32, -0.34, 0.54], [0, 0, 0.5]];
  const holes = [[0.34, 0.3, 0.5], [-0.42, 0.02, 0.46], [0.12, -0.5, 0.4], [-0.16, 0.6, 0.36], [0.74, -0.14, 0.34], [-0.62, 0.52, 0.3], [-0.66, -0.4, 0.26]];
  return [14, 20, 27, 32, 36].map((size, index) => {
    const sprite = new Sprite(40, 40);
    const radius = size / 2;
    for (const [dx, dy, r] of lobes) {
      sprite.ellipse(20 + dx * radius, 20 + dy * radius, r * radius, r * radius, (x, y, u, v) => tone(SMOKE, clamp(0.68 - u * 0.2 - v * 0.3 - (Math.hypot(u, v) > 0.8 && u + v > 0 ? 0.24 : 0))));
    }
    const wobble = noise(601 + index);
    const open = [0, 0, 0.4, 0.72, 0.94][index];
    for (const [dx, dy, r] of open ? holes : []) sprite.recolor((color, x, y) => (Math.hypot(x + 0.5 - 20 - dx * radius, y + 0.5 - 20 - dy * radius) < r * radius * open * (0.65 + wobble(x / 3, y / 3) * 0.75) ? null : color));
    sprite.recolor((color, x, y) => (sprite.has(x, y + 1) && sprite.has(x + 1, y) ? color : SMOKE[1]));
    return sprite;
  });
}

// ---------------------------------------------------------------- Yard

/** A crate seen from the front and above: the top is a panel of planks in a frame, and so is the front, which is darker. */
function crate(width, topHeight, frontHeight, { ramp = CRATE, seed = 1, open = false, count = 5 } = {}) {
  const sprite = new Sprite(width, topHeight + frontHeight);
  const grain = noise(seed);
  const panel = (top, height, base, inside) => {
    const [left, wide, frame] = [1, width - 2, 6];
    sprite.rect(left, top, wide, height, (x, y) => {
      const [across, down] = [x - left, y - top];
      const upright = across < frame || across >= wide - frame;
      const depth = upright ? Math.min(across, wide - 1 - across) : Math.min(down, height - 1 - down);
      if (depth >= frame - 1) return ramp[0];
      const line = upright ? grain(x / 2, y / 12) : grain(x / 12, y / 2);
      const lit = depth === 0 && (across === 0 || down === 0) ? 0.17 : 0;
      return tone(ramp, clamp(base + 0.1 + lit - (upright && across > frame ? 0.12 : 0) - (line > 0.68 ? 0.16 : 0), 0.17));
    });
    // The upright boards of the frame end in a joint with a nail.
    for (const x of [left, left + wide - frame]) {
      for (const y of [top + 2, top + height - 4]) sprite.rect(x + 2, y, 2, 2, ramp[0]);
    }
    if (inside) planks(sprite, left + frame, top + frame, wide - frame * 2, height - frame * 2, count, { ramp, seed: seed + top, base: base - 0.04 });
    else sprite.rect(left + frame, top + frame, wide - frame * 2, height - frame * 2, (x, y, u, v) => (v < 0.3 ? ramp[1] : ramp[0]));
    // Shadow of the frame on the panel.
    darken(sprite, left + frame, top + frame, wide - frame * 2, 2, ramp);
    darken(sprite, left + frame, top + frame, 2, height - frame * 2, ramp);
  };
  panel(1, topHeight, 0.74, !open);
  sprite.rect(1, topHeight, width - 2, 1, ramp[0]);
  panel(topHeight + 1, frontHeight - 2, 0.42, true);
  sprite.outline(THING_LINE);
  return sprite;
}

function coal(sprite, x, y, radius, seed) {
  const next = random(seed);
  const corners = Array.from({ length: 7 }, (_, index) => {
    const turn = (index + next() * 0.6) * (Math.PI * 2 / 7);
    return [x + Math.cos(turn) * radius, y + Math.sin(turn) * radius * 0.9];
  });
  const tilt = (next() - 0.5) * 0.5;
  sprite.polygon(corners.map(([px, py]) => [px + Math.sign(px - x) * 1.2, py + Math.sign(py - y) * 1.2]), COAL[0]);
  // Flat faces that meet at a corner a little above the middle.
  sprite.polygon(corners, (px, py) => {
    const [u, v] = [(px - x) / radius, (py - y) / radius + 0.2];
    if (v < u * tilt - 0.1 && u < 0.35) return COAL[u + v < -0.85 ? 5 : 4];
    if (u > 0.1 + v * 0.3) return COAL[v < -0.1 ? 3 : 1];
    return COAL[v > 0.55 ? 1 : 2];
  });
}

function crateCoal() {
  const sprite = new Sprite(66, 78);
  sprite.draw(crate(64, 46, 28, { ramp: RED_CRATE, seed: 41, open: true }), 1, 3);
  for (const [index, [x, y, r]] of [[20, 15, 10], [36, 12, 11], [50, 17, 9], [13, 28, 9], [28, 25, 10], [44, 27, 11], [55, 31, 7], [17, 39, 9], [33, 38, 10], [49, 40, 8]].entries()) coal(sprite, x, y, r, 700 + index);
  outlineGroup(sprite);
  return sprite;
}

function carrot(sprite, x, y, angle, length, seed) {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const tip = [x + cos * length, y + sin * length];
  const thick = (t) => 10.5 * (1 - t) ** 0.6 + 1.6;
  sprite.stroke([[x, y], tip], (t) => thick(t) + 2.4, ramps.orange[0]);
  sprite.stroke([[x, y], tip], thick, (px, py, along, across) => {
    if (fraction(along * 4.2 + across * 0.12 + seed * 0.31) < 0.13 && across * (seed % 2 ? 1 : -1) > -0.2) return ramps.orange[1];
    return tone(ramps.orange, clamp(0.6 - across * 0.3 * (cos >= 0 ? 1 : -1), 0.17));
  });
}

/** The green of a carrot: a few feathery stalks. */
function carrotLeaves(sprite, x, y, angle, seed) {
  const next = random(seed);
  for (let stalk = -1; stalk <= 1; stalk += 1) {
    const turn = angle + stalk * 0.55;
    const reach = 10 + next() * 5;
    const end = [x + Math.cos(turn) * reach, y + Math.sin(turn) * reach];
    sprite.stroke([[x, y], end], (t) => 4 + Math.sin(t * Math.PI) * 4, ramps.leaf[0]);
    sprite.stroke([[x, y], end], (t) => 2 + Math.sin(t * Math.PI) * 4, (px, py, along, across) => ramps.leaf[fraction(along * 3.4) < 0.3 ? 2 : across < 0 ? 5 : 3]);
  }
}

function crateCarrots() {
  const sprite = new Sprite(74, 80);
  sprite.draw(crate(64, 44, 28, { ramp: ramps.log, seed: 43, open: true }), 4, 7);
  sprite.rect(12, 16, 48, 32, ramps.orange[0]);
  const heap = [[19, 38, -0.5, 20], [52, 24, 2.2, 22], [40, 40, 0.1, 17], [22, 20, 0.7, 22], [36, 18, 1.2, 25], [50, 38, 2.9, 24], [17, 29, 0.35, 25], [54, 30, 2.7, 21], [30, 25, 1, 21], [44, 22, 1.7, 22]];
  heap.forEach(([x, y, angle, length], index) => carrot(sprite, x, y, angle, length, index));
  for (const [index, [x, y, angle]] of [[22, 19, -2.6], [38, 17, -1.7], [52, 23, -0.6], [16, 29, 3], [31, 25, -2.2]].entries()) carrotLeaves(sprite, x, y, angle, 720 + index);
  outlineGroup(sprite);
  return sprite;
}

/** Coarse cloth: threads that cross, in light and shadow. */
const burlap = (light) => (x, y) => tone(BURLAP, clamp(light(x, y), 0.02), x, y, 0.55);

/** A full sack. The width at each height comes from a round body that narrows to the neck. */
function sackBody(sprite, x, top, bottom, radius, neck, seed) {
  const height = bottom - top;
  const half = (y) => {
    const t = clamp((y - top) / height);
    const belly = Math.sqrt(clamp(1 - ((t - 0.62) / 0.62) ** 2)) * radius;
    return Math.max(neck, t > 0.86 ? belly * (1 - (t - 0.86) * 0.5) : belly * clamp(0.3 + t * 1.6));
  };
  const lumps = noise(seed);
  sprite.rect(x - radius, top, radius * 2, height, (px, py) => {
    const wide = half(py);
    const u = (px + 0.5 - x) / wide;
    if (Math.abs(u) > 1) return null;
    const t = (py - top) / height;
    // Folds run from the neck down and fade out.
    const crease = Math.sin(u * 10 + lumps(px / 12, py / 14) * 3);
    const fold = (crease > 0.55 ? 0.15 : crease < -0.6 ? -0.24 : 0) * clamp(1.5 - t * 1.9);
    return burlap(() => 0.95 - Math.abs(u + 0.36) * 0.4 - t * 0.24 + fold + (lumps(px / 10, py / 8) - 0.5) * 0.16)(px, py);
  });
}

function sack() {
  const sprite = new Sprite(58, 62);
  sackBody(sprite, 29, 15, 60, 27, 7, 51);
  // The neck above the string.
  sprite.polygon([[23, 16], [16, 4], [21, 2], [26, 4], [31, 1], [37, 3], [42, 4], [35, 16]], burlap((x, y) => 0.86 - (x - 16) * 0.018 - (Math.abs(((x - 29) * 14) / (24 - y) - Math.round(((x - 29) * 14) / (24 - y) / 6) * 6) < 0.9 ? 0.34 : 0)));
  sprite.ellipse(29.5, 5, 9, 2.6, BURLAP[0]);
  sprite.rect(20, 14, 18, 5, ROPE[0]);
  sprite.rect(21, 15, 16, 3, (x) => ROPE[x % 4 === 0 ? 1 : x < 28 ? 5 : 3]);
  sprite.stroke([[33, 18], [37, 23], [36, 29]], 3.4, ROPE[0]);
  sprite.stroke([[33, 18], [37, 23], [36, 28]], 1.6, ROPE[4]);
  sprite.outline(THING_LINE);
  return sprite;
}

function sackOpen() {
  const sprite = new Sprite(60, 70);
  sackBody(sprite, 30, 16, 68, 27, 24, 53);
  // The rim is turned over and hangs down unevenly.
  const hem = (grow) => smooth([[5, 12], [14, 4], [30, 2], [46, 4], [55, 12], [55, 21], [47, 28], [38, 25], [29, 30], [19, 26], [11, 27], [5, 20], [5, 12]]).map(([x, y]) => [30 + (x - 30) * grow, 14 + (y - 14) * grow + (grow > 1 ? 1 : 0)]);
  sprite.polygon(hem(1.05), BURLAP[0]);
  sprite.polygon(hem(1), burlap((x, y) => {
    const crease = Math.sin((x - 30) * 0.55 + Math.sin(x * 0.21) * 2);
    return 0.96 - (x - 6) * 0.006 - (y > 22 ? 0.12 : 0) + (y > 12 && crease < -0.5 ? -0.2 : 0);
  }));
  sprite.ellipse(30, 12.5, 17.5, 8, BURLAP[0]);
  sprite.ellipse(30, 13.5, 16, 7, (x, y, u, v) => {
    const kernel = (x + (y >> 1) * 2) % 4 === 0 || y % 3 === 0;
    return tone(ramps.yellow, clamp(0.72 - u * 0.12 - v * 0.2 - (kernel ? 0.18 : 0)));
  });
  sprite.ellipse(27, 8.5, 9, 4.5, (x, y, u, v) => tone(ramps.yellow, clamp(0.84 - u * 0.12 - v * 0.14 - ((x + (y >> 1) * 2) % 4 === 0 ? 0.18 : 0))));
  sprite.outline(THING_LINE);
  return sprite;
}

/** Twisted rope along the points. */
function rope(sprite, points, width = 6) {
  const length = points.slice(1).reduce((sum, [x, y], index) => sum + Math.hypot(x - points[index][0], y - points[index][1]), 0);
  sprite.stroke(points, width + 2, ROPE[0]);
  sprite.stroke(points, width, (x, y, along, across) => {
    if (fraction((along * length) / 6 + across * 0.3) < 0.24) return ROPE[1];
    return tone(ROPE, clamp(0.72 - across * 0.24 - (y % 7 === 0 ? 0.05 : 0)));
  });
}

/** Rings of rope on top of each other. */
function ropeCoil(sprite, x, y, radiusX, radiusY) {
  sprite.ellipse(x, y + 8, radiusX, radiusY, ROPE[0]);
  const ring = (centerY, rx, ry) => Array.from({ length: 17 }, (_, index) => {
    const turn = -Math.PI / 2 + (index * Math.PI) / 8;
    return [x + Math.cos(turn) * rx, centerY + Math.sin(turn) * ry];
  });
  rope(sprite, ring(y + 9, radiusX, radiusY));
  rope(sprite, ring(y + 4, radiusX - 1, radiusY));
  sprite.ellipse(x, y, radiusX - 2, radiusY - 1, ROPE[0]);
  rope(sprite, ring(y + 1, radiusX - 7, radiusY - 4), 5);
  rope(sprite, ring(y - 1, radiusX, radiusY));
}

function looseRope() {
  const sprite = new Sprite(66, 74);
  rope(sprite, [[52, 18], [55, 30], [53, 38], [61, 43]], 5);
  ropeCoil(sprite, 32, 14, 23, 9);
  rope(sprite, [[24, 31], [31, 38], [42, 46], [40, 57], [26, 60], [12, 62], [6, 69]], 5);
  sprite.outline(THING_LINE);
  return sprite;
}

function ropeCrate() {
  const sprite = new Sprite(104, 106);
  sprite.draw(crate(58, 40, 36, { seed: 45 }), 36, 8);
  rope(sprite, [[84, 16], [93, 24], [92, 42], [99, 48]], 5);
  ropeCoil(sprite, 66, 14, 22, 9);
  rope(sprite, [[66, 31], [75, 42], [77, 58], [70, 72], [68, 86], [77, 95], [88, 96]], 5);
  sprite.draw(sack(), 1, 40);
  outlineGroup(sprite);
  return sprite;
}

function dryingNet() {
  const sprite = new Sprite(174, 154);
  for (const [index, x] of [14, 160].entries()) {
    const grain = noise(61 + index);
    // Foot, pole and a point at the top.
    sprite.polygon([[x - 12, 146], [x - 8, 142], [x + 8, 142], [x + 12, 146], [x + 12, 152], [x - 12, 152]], (px, y, u, v) => tone(ramps.log, v < 0.4 ? 0.8 - u * 0.2 : 0.42 - u * 0.2));
    sprite.polygon([[x - 5, 7], [x - 1, 2], [x + 1, 2], [x + 5, 7], [x + 5, 146], [x - 5, 146]], (px, y, u) => tone(ramps.log, clamp(0.96 - u * 0.68 - (grain(px / 2, y / 13) > 0.66 ? 0.17 : 0), 0.17)));
  }
  sprite.outline(THING_LINE);
  // The net comes after the outline, so that it stays thin and see-through.
  const [left, right] = [28, 146];
  const top = (x) => 26 + Math.sin(((x - left) / (right - left)) * Math.PI) * 5;
  const bottom = (x) => 122 + Math.sin(((x - left) / (right - left)) * Math.PI) * 4;
  const at = (u, v) => {
    const x = left + (right - left) * u;
    return [x, top(x) + (bottom(x) - top(x)) * v];
  };
  const [columns, rows] = [7, 5.6];
  for (let y = 24; y < 128; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const [u, v] = [((x - left) / (right - left)) * columns, ((y - top(x)) / (bottom(x) - top(x))) * rows];
      if (v < 0 || v > rows) continue;
      const [one, two] = [fraction(u + v + 0.5), fraction(u - v + 0.5)];
      const [a, b] = [Math.min(one, 1 - one), Math.min(two, 1 - two)];
      if (a < 0.13 && b < 0.13) sprite.set(x, y, NET[a + b < 0.12 ? 2 : 0]);
      else if (a < 0.055 || b < 0.055) sprite.set(x, y, NET[a < 0.055 ? 1 : 0]);
    }
  }
  const border = (points) => {
    sprite.stroke(points, 3.4, (x, y, along, across) => NET[across < -0.2 ? 2 : across < 0.5 ? 1 : 0]);
  };
  border([at(0, 0), at(0.5, 0), at(1, 0)]);
  border([at(0, 1), at(0.5, 1), at(1, 1)]);
  border([at(0, 0), at(0, 1)]);
  border([at(1, 0), at(1, 1)]);
  for (const [u, v, x, y] of [[0, 0, 15, 18], [1, 0, 159, 18], [0, 1, 15, 131], [1, 1, 159, 131]]) {
    rope(sprite, [at(u, v), [x, y]], 2);
    sprite.rect(x - 7, y - 4, 13, 8, ROPE[0]);
    sprite.rect(x - 6, y - 3, 11, 6, (px, py, across, down) => ROPE[Math.floor(down * 6) % 3 === 2 ? 1 : across < 0.4 ? 5 : 3]);
  }
  return sprite;
}

function axeStump() {
  const sprite = new Sprite(88, 96);
  // Roots, then the block, then the sawn top.
  for (const [index, [x, y, wide]] of [[4, 80, 15], [82, 80, 15], [12, 89, 16], [74, 90, 16], [27, 93, 15], [57, 93, 15], [42, 94, 14]].entries()) {
    const grain = noise(70 + index);
    sprite.stroke([[42 + (x - 42) * 0.35, 66], [42 + (x - 42) * 0.75, y - 7], [x, y]], (t) => wide * (1 - t) + 3, (px, py, along, across) => tone(STUMP, clamp(0.58 - across * 0.22 * (x < 42 ? -1 : 1) - (grain(along * 8, across * 3 + 5) - 0.4) * 0.7)));
  }
  const ridges = noise(79);
  sprite.polygon([[17, 53], [67, 53], [69, 70], [75, 84], [9, 84], [15, 70]], (x, y, u, v) => {
    const ridge = ridges(u * 13, v * 2.2);
    return tone(STUMP, clamp(0.86 - u * 0.42 - v * 0.12 - (ridge > 0.6 ? 0.22 : ridge < 0.3 ? -0.12 : 0), 0.17));
  });
  sprite.ellipse(42, 54, 27, 13.5, STUMP[0]);
  sprite.ellipse(42, 53, 26, 12.5, (x, y, u, v) => {
    const reach = Math.hypot(u, v);
    if (reach > 0.88) return STUMP[u + v < 0 ? 4 : 2];
    const ring = fraction(reach * 4 + ridges(u * 2 + 5, v * 2 + 5) * 0.7);
    return tone(ramps.cream, clamp(0.62 - u * 0.12 - (ring < 0.28 ? 0.2 : 0), 0.17));
  });
  // Old cuts around the axe.
  for (const [x, y, dx] of [[24, 54, 7], [50, 60, 9], [30, 60, 6]]) sprite.stroke([[x, y], [x + dx, y - 2]], 1.6, STUMP[1]);
  // The axe: the blade is stuck in the wood, the handle points up to the right.
  sprite.stroke([[34, 36], [56, 21], [83, 5]], 8, ramps.beam[0]);
  sprite.stroke([[34, 36], [56, 21], [82, 5.5]], 5.4, (x, y, along, across) => tone(ramps.beam, clamp(0.68 - across * 0.32 + (along > 0.92 ? 0.12 : 0), 0.17)));
  const head = [[28, 28], [38, 24], [43, 34], [46, 44], [54, 55], [24, 56], [30, 46], [30, 36]];
  sprite.polygon([[26, 27], [39, 21], [45, 33], [48, 43], [57, 57], [21, 58], [28, 45], [28, 36]], ramps.metal[0]);
  sprite.polygon(head, (x, y, u, v) => {
    if (v > 0.84) return ramps.metal[5];
    if (v > 0.68) return ramps.metal[4];
    return tone(ramps.metal, clamp(0.66 - u * 0.4 + (v < 0.12 ? 0.15 : 0), 0.17));
  });
  sprite.ellipse(35, 34, 3.4, 3.4, ramps.beam[0]);
  sprite.ellipse(35, 34, 2.4, 2.4, ramps.beam[4]);
  sprite.stroke([[24, 57], [40, 59], [56, 57]], 2.6, STUMP[0]);
  sprite.outline(THING_LINE);
  return sprite;
}

/** A piece of split firewood on the ground: bark below, pale wood above, and the sawn end at the near side. */
function billet(sprite, x1, y1, x2, y2, width, seed) {
  const grain = noise(seed);
  const down = y2 > y1 ? 1 : -1;
  sprite.stroke([[x1, y1], [x2, y2]], width + 2, SPLIT[0]);
  sprite.stroke([[x1, y1], [x2, y2]], width, (x, y, along, across) => {
    const place = across * (x2 > x1 ? 1 : -1);
    if (place > 0.42) return ramps.bark[place > 0.72 ? 2 : 3];
    const line = grain(along * 3, across * 4 + 9);
    return tone(SPLIT, clamp(0.84 - (place + 1) * 0.16 - (line > 0.62 ? 0.17 : 0) - (Math.abs(place + 0.12) < 0.1 ? 0.2 : 0)));
  });
  const [endX, endY] = down > 0 ? [x2, y2] : [x1, y1];
  sprite.ellipse(endX, endY, width / 2 + 0.6, width / 2 + 0.6, SPLIT[0]);
  sprite.ellipse(endX, endY, width / 2 - 0.6, width / 2 - 0.6, (x, y, u, v) => (v > 0.55 ? ramps.bark[2] : fraction(Math.hypot(u, v + 0.6) * 2.4) < 0.3 ? SPLIT[2] : SPLIT[3]));
}

function firewoodSplit() {
  const sprite = new Sprite(76, 60);
  billet(sprite, 44, 11, 63, 7, 12, 81);
  billet(sprite, 33, 9, 22, 30, 13, 82);
  billet(sprite, 66, 22, 56, 46, 14, 83);
  billet(sprite, 34, 40, 11, 50, 13, 84);
  // Chips of the last blow.
  for (const [x, y, dx] of [[42, 27, 5], [42, 51, 6], [8, 27, 4], [69, 53, -4]]) {
    sprite.stroke([[x, y], [x + dx, y - 2]], 4, SPLIT[0]);
    sprite.stroke([[x, y], [x + dx, y - 2]], 2.2, SPLIT[4]);
  }
  sprite.outline(THING_LINE);
  return sprite;
}

function firewoodPile() {
  const sprite = new Sprite(104, 74);
  const next = random(91);
  const logs = [];
  for (const [row, count] of [4, 3, 2].entries()) {
    for (let index = 0; index < count; index += 1) logs.push([52 + (index - (count - 1) / 2) * 24 + (next() - 0.5) * 1.4, 60 - row * 19.8 + (next() - 0.5) * 1.4, 11.8 + next() * 0.8]);
  }
  // The logs lie away from us: their upper sides show behind the ends.
  for (const [x, y, radius] of logs) {
    sprite.stroke([[x, y - 6], [x, y]], radius * 2 + 1, ramps.bark[0]);
    sprite.stroke([[x, y - 5], [x, y]], radius * 2 - 1, (px) => tone(ramps.bark, 0.68 - ((px - x) / radius) * 0.3 - (px % 5 === 0 ? 0.15 : 0)));
  }
  sprite.polygon([[14, 62], [38, 14], [66, 14], [90, 62]], (x, y) => (sprite.has(x, y) ? null : ramps.bark[0]));
  logs.forEach(([x, y, radius], index) => {
    const rings = noise(92 + index);
    const crack = next() * 6.28;
    sprite.ellipse(x, y, radius + 0.6, radius + 0.6, ramps.bark[0]);
    sprite.ellipse(x, y, radius - 0.4, radius - 0.4, (px, py, u, v) => {
      const reach = Math.hypot(u, v);
      if (reach > 0.78) return tone(ramps.bark, clamp(0.5 - (u + v) * 0.3, 0.15));
      const turn = Math.atan2(v, u);
      if (Math.abs(Math.sin(turn - crack)) * reach * radius < 0.7 && Math.cos(turn - crack) > 0 && reach > 0.15) return SPLIT[1];
      const ring = fraction(reach * 3 + rings(u * 2 + 5, v * 2 + 5) * 0.8);
      return tone(SPLIT, clamp(0.76 - (u + v) * 0.12 - (ring < 0.32 ? 0.19 : 0)));
    });
  });
  sprite.outline(THING_LINE);
  return sprite;
}

/** A pointed stake. lean moves the tip to the side. */
function stake(sprite, x, bottom, width, height, lean, seed) {
  const grain = noise(seed);
  const [half, point] = [width / 2, width * 0.95];
  const shape = (grow) => [[x - half - grow, bottom + grow], [x - half - grow + lean * 0.75, bottom - height + point], [x + lean, bottom - height - grow * 1.6], [x + half + grow + lean * 0.75, bottom - height + point], [x + half + grow, bottom + grow]];
  sprite.polygon(shape(1), SPLIT[0]);
  sprite.polygon(shape(0), (px, y) => {
    const up = (bottom - y) / height;
    const u = (px + 0.5 - x - lean * up) / half;
    // The point is cut from two sides, and the foot is dark from the soil.
    if (y < bottom - height + point + Math.abs(u) * 3) return SPLIT[u < 0.05 ? 5 : 3];
    const line = grain(u * 2.6 + 5, y / 9);
    return tone(SPLIT, clamp(0.7 - u * 0.26 - (line > 0.62 ? 0.17 : 0) - (up < 0.14 ? 0.24 : 0), 0.17));
  });
}

function stakes(width, list, seed) {
  const sprite = new Sprite(width, 52);
  for (const [index, [x, bottom, wide, height, lean]] of list.entries()) stake(sprite, x, bottom, wide, height, lean, seed + index);
  sprite.outline(THING_LINE);
  for (const [index, [x, bottom, wide]] of list.entries()) tuft(sprite, x + 1, bottom + 2, { seed: seed + index, height: 8, spread: wide + 3, blades: 6 });
  return sprite;
}

/** A piece of cloth. folds: [points, width]: a groove, with a dark side and a light ridge above it. */
function cloth(sprite, points, ramp, folds, seed) {
  const weave = noise(seed);
  const outline = smooth([...points, points[0]]).map(([x, y]) => [x, y]);
  const piece = new Sprite(sprite.width, sprite.height);
  piece.polygon(outline, (x, y, u, v) => tone(ramp, clamp(0.76 - u * 0.12 - v * 0.2 - (weave(x / 9, y / 2.5) > 0.74 ? 0.05 : 0), 0.17)));
  for (const [line, width] of folds) {
    const shift = (points, move) => points.map(([x, y]) => [x + move * 0.6, y + move]);
    const thick = (t) => width * Math.sin(Math.PI * clamp(t, 0.05, 0.95)) + 0.8;
    const change = (step) => (x, y) => {
      const now = ramp.indexOf(piece.get(x, y));
      return now < 0 ? null : ramp[clamp(now + step, 1, ramp.length - 1)];
    };
    piece.stroke(shift(line, -width * 0.7), thick, change(1));
    piece.stroke(shift(line, width * 0.5), (t) => thick(t) * 1.4, change(-1));
    piece.stroke(line, (t) => thick(t) * 0.5, change(-1));
  }
  piece.outline(ramp[0]);
  sprite.draw(piece, 0, 0);
}

function crateCloth() {
  const sprite = new Sprite(124, 142);
  sprite.draw(crate(80, 62, 44, { ramp: ramps.log, seed: 46, count: 7 }), 2, 2);
  sprite.draw(crate(50, 38, 36, { ramp: RED_CRATE, seed: 47, count: 4 }), 71, 36);
  sprite.draw(crate(60, 38, 36, { seed: 48 }), 11, 66);
  cloth(sprite, [[7, 70], [20, 52], [38, 40], [48, 30], [70, 28], [92, 31], [104, 44], [117, 58], [119, 76], [104, 82], [92, 84], [84, 96], [81, 118], [74, 110], [66, 92], [50, 88], [24, 86], [9, 82]], LINEN, [
    [[[62, 36], [84, 40], [104, 54]], 4], [[[96, 48], [106, 60], [108, 76]], 4], [[[92, 58], [88, 74], [80, 108]], 5], [[[84, 74], [74, 88], [74, 104]], 3], [[[10, 78], [26, 60], [46, 44]], 4], [[[40, 46], [56, 38], [74, 34]], 3],
  ], 97);
  cloth(sprite, [[13, 78], [26, 62], [44, 54], [58, 48], [82, 46], [84, 54], [90, 66], [74, 70], [64, 78], [58, 86], [55, 104], [46, 94], [40, 86], [26, 86], [14, 88]], ramps.thatch, [
    [[[20, 78], [44, 66], [78, 56]], 4], [[[30, 84], [52, 76], [84, 65]], 3], [[[44, 78], [50, 88], [54, 100]], 3], [[[34, 62], [52, 56], [72, 50]], 3],
  ], 98);
  outlineGroup(sprite);
  return sprite;
}

function crateStack() {
  const sprite = new Sprite(130, 196);
  sprite.draw(sackOpen(), 53, 2);
  sprite.draw(crateCoal(), 45, 55);
  sprite.draw(sack(), 2, 76);
  sprite.draw(crate(58, 40, 36, { seed: 49 }), 70, 114);
  sprite.draw(crateCarrots(), 9, 114);
  outlineGroup(sprite);
  return sprite;
}

// ---------------------------------------------------------------- List

/** A thing that stands with its lower edge on the ground. depth: how much ground it covers. */
function standing(name, sprite, depth, { inset = 2, middle = sprite.width / 2 } = {}) {
  let bottom = sprite.height;
  while (!Array.from({ length: sprite.width }, (_, x) => sprite.has(x, bottom - 1)).some(Boolean)) bottom -= 1;
  const half = sprite.width / 2 - inset;
  return {
    name,
    sprite,
    foot: [Math.round(middle), bottom - 1],
    solid: depth ? [[Math.round(-half), -depth, Math.round(half * 2), depth]] : [],
    shadow: [[5, -Math.round(depth * 0.4) - 1, Math.round(half + 3), Math.round(depth * 0.45) + 4]],
  };
}

const items = [
  {
    name: 'cabin',
    sprite: cabin(),
    foot: [RIDGE, SILL],
    solid: [[-208, -150, 418, 152], [-190, 0, 42, 14], [152, 0, 42, 14], [210, -150, 122, 150]],
    shadow: [[20, -20, 236, 44], [250, -50, 100, 34]],
    door: [DOOR - RIDGE, 0],
    chimney: [105 - RIDGE, 80 - SILL],
  },
  { name: 'smoke', frames: smoke(), foot: [20, 20], rate: 5 },
  { ...standing('drying-net', dryingNet(), 9), shadow: [[-68, -3, 15, 4], [78, -3, 15, 4], [5, -3, 62, 2]] },
  standing('rope-crate', ropeCrate(), 30, { inset: 6 }),
  standing('rope', looseRope(), 0, { inset: 8 }),
  standing('axe-stump', axeStump(), 24, { inset: 12 }),
  standing('firewood-split', firewoodSplit(), 0),
  standing('firewood-pile', firewoodPile(), 24),
  standing('stakes-1', stakes(48, [[10, 48, 12, 42, 1], [25, 49, 11, 33, 0], [39, 48, 12, 38, -1]], 101), 10),
  standing('stakes-2', stakes(56, [[36, 46, 11, 40, 9], [12, 48, 12, 44, 1], [24, 49, 10, 30, -4]], 111), 10),
  standing('stakes-3', stakes(70, [[23, 45, 12, 38, -2], [43, 45, 12, 42, 2], [10, 48, 11, 30, -3], [33, 49, 12, 34, 0], [58, 48, 11, 34, 5]], 121), 12),
  standing('crate', crate(58, 36, 28, { seed: 5 }), 30),
  standing('crate-large', crate(78, 50, 38, { seed: 6, count: 7 }), 40),
  standing('crate-coal', crateCoal(), 32),
  standing('crate-carrots', crateCarrots(), 32, { inset: 5, middle: 36 }),
  standing('crate-cloth', crateCloth(), 62, { inset: 6 }),
  standing('crate-stack', crateStack(), 54, { inset: 6 }),
  standing('sack', sack(), 18, { inset: 5 }),
  standing('sack-open', sackOpen(), 18, { inset: 5 }),
];
saveGroup('cabin', items);
