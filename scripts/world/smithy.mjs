/** The house of the smith in the village, with an open forge on its left side. Run: node scripts/world/smithy.mjs */
import { Sprite, THING_LINE, noise, ramps, random, tone, tuft } from './kit.mjs';
import { saveGroup } from './atlas.mjs';
import { beam, grain, layer, masonry, nail, plaster, slantedBeam, tiles } from './cottage.mjs';
import { ball, board } from './garden.mjs';

const { abs, floor, hypot, max, min } = Math;
const crimson = ['#34101a', '#64192a', '#8a2333', '#ad2f3b', '#c74741', '#de6c54'];
const rubble = ['#26272d', '#3c3e44', '#54565b', '#6c6e71', '#868785', '#a1a19b', '#bdbbb1'];
const timber = ['#2c1712', '#4a271b', '#673826', '#824a31', '#9d6240', '#b97e55'];
const fire = ['#6b1a12', '#b03318', '#e2601e', '#f79a34', '#fdd06a', '#fff3c2'];
const steel = ['#15171e', '#2a2f38', '#464d58', '#687180', '#939cab', '#c6cdd6'];

const SIZE = [560, 640];
const [MIDDLE, GROUND] = [314, 604];
/** The house with the door, the forge on the left and the stairs on the right, from wall to wall. */
const [WALL_LEFT, WALL_RIGHT, FORGE_LEFT, STAIRS_RIGHT] = [198, 430, 34, 528];
const PITCH = 0.5;
/** Front edges of the roofs. All of them slope away from the ridge of the house. */
const mainEdge = (x) => 332 + PITCH * abs(x + 0.5 - MIDDLE);
const forgeEdge = (x) => 416 + PITCH * (WALL_LEFT - x);
const stairsEdge = (x) => 384 + PITCH * (x - WALL_RIGHT);

/** A roof with its front edge along edge(x) that goes back by deep pixels. light: brighter on the left side of a ridge. */
function roof(sprite, { from, to, edge, deep, light, seed, ridge = MIDDLE }) {
  const cover = tiles(seed, { ramp: crimson, width: 18, row: 23, round: 5 });
  const uneven = noise(seed + 1);
  layer(sprite, (part) => {
    part.rect(from - 4, 0, to - from + 8, GROUND, (x, y) => {
      const depth = edge(x) - y - 0.5;
      // The tiles stick out in rounded ends at the eaves.
      const row = depth / 18;
      const bulge = 4 * (1 - (abs((row % 1) - 0.5) * 2) ** 2);
      const outside = max(from - x, x + 1 - to);
      if (depth < 0 || depth > deep || outside > bulge - 1) return null;
      return cover(depth, abs(x + 0.5 - ridge) * 1.12, light(x, y, depth));
    });
  });
  // The board below the front edge.
  layer(sprite, (part) => {
    part.rect(from, 0, to - from, GROUND, (x, y) => {
      const under = y + 0.5 - edge(x);
      if (under < 0 || under > 10) return null;
      if (under < 1.2) return timber[0];
      return tone(timber, (under < 3 ? 0.86 : 0.58) - (under > 8.6 ? 0.36 : 0) + (uneven(under * 0.8, x / 14) - 0.5) * 0.3 + light(x, y, 0) * 0.08);
    });
  });
}

function chimney(sprite) {
  const stones = masonry(61, { row: 13, width: 22, ramp: rubble });
  layer(sprite, (part) => part.rect(98, 178, 52, 150, (x, y) => (y < forgeEdge(x) - 132 ? stones(x - 98, y - 178, x < 106 ? 0.7 : x > 138 ? -1.1 : 0) : null)));
  layer(sprite, (part) => part.rect(91, 152, 66, 34, (x, y, u, v) => {
    if (v > 0.55) return stones(x + 7, y - 152, u > 0.82 ? -0.8 : 0.9);
    const hole = x > 99 && x < 148 && y > 157 && y < 169;
    return hole ? (y < 161 ? rubble[1] : steel[0]) : tone(rubble, 0.94 - u * 0.24 - ((x - 91) % 22 === 0 ? 0.4 : 0));
  }));
}

/** Coals in a bed of stones, and what a smith needs around it. */
function forge(sprite) {
  const wall = masonry(71, { row: 14, width: 26, ramp: ['#33261f', '#4c3a2e', '#64503f', '#7a6450', '#8f7860', '#a68f74', '#bda78a'] });
  layer(sprite, (part) => part.rect(FORGE_LEFT + 8, 400, WALL_LEFT - FORGE_LEFT - 4, GROUND - 408, (x, y) => {
    const under = y - forgeEdge(x);
    if (under < 0) return null;
    // The coals throw their light on the wall.
    const glow = 1.5 * max(0, 1 - hypot((x - 92) / 78, (y - 540) / 66));
    if (y > 582) return tone(ramps.dirt, 0.26 + (y - 582) / 60 + glow * 0.2);
    return wall(x, y, -1.5 + min(1, under / 90) * 0.5 + glow);
  }));
  const stones = masonry(72, { row: 12, width: 20, ramp: rubble });
  // The bed for the coals, and the hood above it.
  layer(sprite, (part) => part.rect(56, 546, 74, 54, (x, y, u) => stones(x, y - 546, 0.2 - u)));
  layer(sprite, (part) => part.rect(51, 538, 84, 11, (x, y, u, v) => tone(rubble, 0.86 - v * 0.3 - u * 0.2)));
  const next = random(73);
  for (let index = 0; index < 34; index += 1) {
    const [u, v] = [(next() - 0.5) * 2, next()];
    ball(sprite, 93 + u * 32 * (1 - v * 0.4), 538 - v * 9 * (1 - u * u), 4.4, 3.4, next() < 0.4 ? steel : fire, { base: 0.62, shine: false, line: next() < 0.5 ? fire[0] : steel[0] });
  }
  for (const [x, high] of [[74, 14], [86, 25], [98, 20], [110, 13]]) sprite.stroke([[x, 534], [x + 2, 534 - high * 0.6], [x - 1, 534 - high]], (t) => 9 * (1 - t) + 1, (px, py, along, across) => fire[min(5, floor(5.4 - along * 3 - abs(across) * 1.6))]);
  // Tools on the wall: tongs, a hammer and horseshoes.
  board(sprite, 146, 474, 48, 6, { ramp: timber, seed: 74, base: 0.5 });
  layer(sprite, (part) => {
    part.stroke([[156, 482], [155, 500], [158, 520]], 2.6, steel[3]);
    part.stroke([[161, 482], [161, 500], [157, 520]], 2.6, steel[4]);
  });
  layer(sprite, (part) => {
    part.rect(173, 486, 4, 32, (x, y, u) => tone(timber, 0.8 - u * 0.4));
    part.rect(167, 482, 16, 9, (x, y, u, v) => tone(steel, 0.8 - v * 0.4 - u * 0.1));
  });
  layer(sprite, (part) => part.stroke([[186, 497], [184, 486], [190, 481], [196, 486], [194, 497]], 3, (x, y, along) => steel[along < 0.5 ? 4 : 3]));
  // The anvil on its block.
  board(sprite, 150, 574, 30, 26, { ramp: timber, seed: 75, base: 0.48 });
  layer(sprite, (part) => {
    part.polygon([[138, 550], [192, 550], [192, 559], [176, 562], [174, 568], [184, 575], [146, 575], [156, 568], [154, 562], [142, 557]], (x, y, u, v) => tone(steel, v < 0.16 ? 0.96 : 0.6 - v * 0.34 - u * 0.1));
  });
  // The post at the open corner.
  beam(sprite, FORGE_LEFT + 6, 492, 13, GROUND - 490, { seed: 76, ramp: timber, light: 0.4 });
}

/** The wall behind the stairs, and the stairs that go up along it. */
function stairs(sprite) {
  const wood = grain(81, { ramp: timber, vertical: true, light: -1.2 });
  layer(sprite, (part) => part.rect(WALL_RIGHT - 6, 380, STAIRS_RIGHT - WALL_RIGHT - 4, 210, (x, y) => {
    const under = y - stairsEdge(x);
    if (under < 0) return null;
    return (x - WALL_RIGHT) % 17 === 0 ? timber[0] : wood(x, y, 0.5 + (under < 30 ? 0.9 : 0));
  }));
  const [left, right] = [452, 512];
  for (let step = 0; step < 9; step += 1) {
    const y = 470 + step * 14;
    layer(sprite, (part) => part.rect(left, y, right - left, 15, (x, py, u, v) => tone(timber, (v < 0.42 ? 0.84 : 0.36) - u * 0.1 - (8 - step) * 0.022)));
  }
  for (const x of [left - 8, right - 1]) beam(sprite, x, 448, 9, 152, { seed: x, ramp: timber, light: x < 480 ? 0.4 : -0.2 });
  beam(sprite, STAIRS_RIGHT - 14, 432, 11, 166, { seed: 83, ramp: timber });
}

function houseFront(sprite) {
  const stones = masonry(91, { row: 13, width: 24, ramp: rubble });
  layer(sprite, (part) => {
    part.rect(WALL_LEFT, 326, WALL_RIGHT - WALL_LEFT, GROUND - 326, (x, y) => {
      const under = y - mainEdge(x);
      if (under < 0) return null;
      if (y > 568) return stones(x, y - 568, (x > 390 ? -0.7 : 0) - (y > 596 ? 0.7 : 0));
      return plaster(x, y, (under < 22 ? -1.5 : under < 27 ? -0.7 : 0) + (x < MIDDLE ? 0 : -0.4) - (y > 416 && y < 423 ? 0.9 : 0));
    });
    // Timber: posts, two long beams, and braces in the gable.
    for (const [from, to] of [[[MIDDLE - 12, 350], [MIDDLE - 62, 402]], [[MIDDLE + 12, 350], [MIDDLE + 62, 402]]]) slantedBeam(part, from, to, 10, from[0], from[0] < MIDDLE ? 0.2 : -0.3);
    for (const x of [-88, 76]) beam(part, MIDDLE + x, 360, 12, 44, { seed: 90 + x, ramp: timber });
    beam(part, MIDDLE - 8, 336, 16, 68, { seed: 92, ramp: timber, light: 0.3 });
    beam(part, WALL_LEFT, 402, WALL_RIGHT - WALL_LEFT, 15, { seed: 93, ramp: timber });
    beam(part, WALL_LEFT, 486, WALL_RIGHT - WALL_LEFT, 11, { seed: 94, ramp: timber, light: -0.2 });
    beam(part, WALL_LEFT, 560, WALL_RIGHT - WALL_LEFT, 10, { seed: 95, ramp: timber, light: -0.3 });
    for (const x of [WALL_LEFT, WALL_LEFT + 21, WALL_RIGHT - 35, WALL_RIGHT - 15]) beam(part, x, 416, x === WALL_LEFT || x === WALL_RIGHT - 15 ? 15 : 11, 188, { seed: x, ramp: timber, light: x < MIDDLE ? 0.3 : -0.4 });
    part.recolor((color, x, y) => (y < mainEdge(x) ? null : color));
  });
  for (const x of [WALL_LEFT + 7, 254, MIDDLE, 374, WALL_RIGHT - 8]) nail(sprite, x, 410);
  // A horseshoe on the post in the gable: whoever needs a smith is right here.
  layer(sprite, (part) => part.stroke([[MIDDLE - 9, 392], [MIDDLE - 12, 376], [MIDDLE, 366], [MIDDLE + 12, 376], [MIDDLE + 9, 392]], 6, (x, y, along, across) => (floor(along * 12) % 2 && abs(across) < 0.3 ? steel[1] : steel[across < 0 ? 5 : 3])));
}

/** The door below its own little roof. */
function porch(sprite) {
  const [half, sill, top] = [33, GROUND, 482];
  layer(sprite, (part) => part.rect(MIDDLE - half - 8, top - 8, half * 2 + 16, sill - top + 8, (x, y, u) => tone(timber, 0.62 - u * 0.24 + ((x + y) % 7 === 0 ? 0.08 : 0))));
  const wood = grain(101, { ramp: timber, vertical: true, light: -0.4 });
  layer(sprite, (part) => part.rect(MIDDLE - half, top, half * 2, sill - top, (x, y, u) => ((x - MIDDLE + half) % 16 === 0 ? timber[0] : wood(x, y, y < top + 44 ? 1.4 : 0.3 + u * 0.3))));
  for (const y of [top + 36, sill - 26]) layer(sprite, (part) => part.rect(MIDDLE - half + 1, y, 46, 6, (x, py, u, v) => tone(steel, 0.6 - v * 0.4)));
  // Light behind a small window with bars.
  layer(sprite, (part) => part.rect(MIDDLE - 12, top + 48, 24, 18, (x, y, u, v) => (abs(x - MIDDLE) < 1 ? timber[1] : fire[u + v < 0.8 ? 4 : 3])));
  ball(sprite, MIDDLE + 22, sill - 54, 3.6, 3.6, ramps.yellow);
  // The step in front, in the shade.
  layer(sprite, (part) => part.rect(MIDDLE - 56, sill, 112, 12, (x, y, u, v) => tone(rubble, (v < 0.5 ? 0.62 : 0.34) - abs(u - 0.5) * 0.2)));
  for (const x of [MIDDLE - 66, MIDDLE + 53]) beam(sprite, x, 486, 13, 132, { seed: x, ramp: timber, light: x < MIDDLE ? 0.5 : -0.1 });
  const edge = (x) => 456 + PITCH * abs(x + 0.5 - MIDDLE);
  beam(sprite, MIDDLE - 70, 486, 140, 10, { seed: 103, ramp: timber });
  roof(sprite, { from: MIDDLE - 78, to: MIDDLE + 78, edge, deep: 50, seed: 104, light: (x) => (x < MIDDLE ? 0.5 : -0.5) });
  ridge(sprite, 404, 462, 8);
}

/** The beam along the top of a roof. */
function ridge(sprite, top, bottom, wide) {
  const wood = grain(111, { ramp: timber, vertical: true, light: 0.4 });
  layer(sprite, (part) => part.rect(MIDDLE - wide / 2, top, wide, bottom - top, (x, y, u) => (u < 0.2 ? timber[5] : wood(x, y, u))));
}

function smithy() {
  const sprite = new Sprite(...SIZE);
  stairs(sprite);
  roof(sprite, { from: WALL_RIGHT - 10, to: STAIRS_RIGHT, edge: stairsEdge, deep: 158, seed: 121, light: (x) => (x < WALL_RIGHT + 26 ? -1.5 : -0.4) });
  forge(sprite);
  roof(sprite, { from: FORGE_LEFT - 8, to: WALL_LEFT + 6, edge: forgeEdge, deep: 214, seed: 131, light: (x) => (x > WALL_LEFT - 14 ? -0.9 : 0.4) });
  chimney(sprite);
  houseFront(sprite);
  roof(sprite, { from: WALL_LEFT - 14, to: WALL_RIGHT + 14, edge: mainEdge, deep: 296, seed: 141, light: (x) => (x < MIDDLE ? 0.5 : -0.6) });
  ridge(sprite, 26, 346, 13);
  porch(sprite);
  for (const [x, y] of [[FORGE_LEFT + 4, 606], [204, 606], [236, 606], [400, 606], [424, 606], [520, 600]]) tuft(sprite, x, y, { height: 11, spread: 13, seed: x });
  sprite.outline(THING_LINE);
  return sprite;
}

saveGroup('smithy', [
  {
    name: 'smithy', sprite: smithy(), foot: [MIDDLE, GROUND],
    solid: [[FORGE_LEFT - MIDDLE, -150, STAIRS_RIGHT - FORGE_LEFT, 150], [-68, 0, 18, 14], [51, 0, 18, 14]],
    shadow: [[-20, -20, 262, 42], [0, 6, 78, 16]],
    door: [0, 0], chimney: [-190, -436],
  },
]);
