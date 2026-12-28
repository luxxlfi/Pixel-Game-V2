// Draws the bridge, and the small things that move above water and flowers. Run: node scripts/world/river.mjs
import { saveGroup } from './atlas.mjs';
import { NATURE_LINE, Sprite, THING_LINE, noise, ramps, random, tone } from './kit.mjs';

const [LENGTH, DEPTH, RISE, RAIL] = [336, 88, 26, 46];
const [WIDTH, TOP] = [LENGTH + 24, 94];
const wood = ['#33201a', '#54342a', '#774c36', '#976545', '#b48056', '#cd9f6e', '#e2bd8b'];

/** How much higher the bridge is than its ends, at a column of the sprite. */
const arch = (x) => RISE * (1 - Math.min(1, Math.abs((x - WIDTH / 2) / (LENGTH / 2))) ** 2);

function post(sprite, x, bottom, height, seed) {
  const grain = noise(seed);
  sprite.rect(x - 7, bottom - height, 14, height, (px, py, u) => (u < 0.08 || u > 0.93 ? wood[0] : tone(wood, 0.86 - u * 0.62 + (grain(px / 2, py / 12) - 0.5) * 0.4)));
  sprite.ellipse(x, bottom - height, 7, 4.4, wood[0]);
  sprite.ellipse(x, bottom - height - 0.5, 5.8, 3.4, (px, py, u, v) => wood[u * u + v * v < 0.3 ? 4 : 5]);
}

/** A beam that follows the arch. base: its upper edge at the ends of the bridge. */
function beam(sprite, base, thick, seed, from = 12, to = WIDTH - 12) {
  const grain = noise(seed);
  for (let x = from; x < to; x += 1) {
    const top = Math.round(base - arch(x));
    sprite.rect(x, top, 1, thick, (px, py, u, v) => {
      if (v < 0.5 / thick || v > 1 - 1 / thick) return wood[0];
      return tone(wood, 0.84 - v * 0.5 + (grain(px / 17, v * 5) - 0.5) * 0.42);
    });
  }
}

const postPlaces = [18, 74, 128, 180, 232, 286, 342];

function bridgeDeck() {
  const sprite = new Sprite(WIDTH, TOP + DEPTH + 16);
  const next = random(5);
  const grain = noise(6);
  // Planks across the bridge, each with its own colour and a small gap to the next one.
  for (let left = 12; left < WIDTH - 12; ) {
    const wide = Math.min(11 + Math.floor(next() * 5), WIDTH - 12 - left);
    const own = 0.52 + (next() - 0.5) * 0.2;
    for (let x = left; x < left + wide; x += 1) {
      const top = Math.round(TOP - arch(x));
      const side = (x - left) / wide;
      sprite.rect(x, top, 1, DEPTH, (px, py, u, v) => {
        if (x === left) return wood[1];
        const light = own + (side < 0.2 ? 0.14 : side > 0.82 ? -0.12 : 0) + (grain(px / 2.2, py / 19) - 0.5) * 0.3 - (v < 0.14 ? 0.24 : 0);
        return tone(wood, light);
      });
    }
    for (const v of [0.16, 0.86]) sprite.rect(left + Math.floor(wide / 2), Math.round(TOP - arch(left + wide / 2) + DEPTH * v), 2, 2, wood[0]);
    left += wide;
  }
  beam(sprite, TOP - 8, 10, 7);
  beam(sprite, TOP - RAIL + 14, 9, 8);
  beam(sprite, TOP - RAIL - 6, 9, 9);
  postPlaces.forEach((x, index) => post(sprite, x, Math.round(TOP + 3 - arch(x)), 58, 20 + index));
  sprite.outline(THING_LINE);
  return sprite;
}

function bridgeFront() {
  const sprite = new Sprite(WIDTH, RAIL + RISE + 96);
  const base = RAIL + RISE + 20;
  // Piles that stand in the water, darker towards the bottom where they are wet.
  for (const x of [98, 180, 262]) {
    const grain = noise(x);
    const top = Math.round(base + 6 - arch(x));
    sprite.rect(x - 9, top, 18, base + 44 - top, (px, py, u, v) => (u < 0.07 || u > 0.94 ? wood[0] : tone(wood, 0.62 - u * 0.4 - v * 0.24 + (grain(px / 3, py / 9) - 0.5) * 0.3)));
    sprite.ellipse(x, base + 45, 15, 4, (px, py, u, v) => (u * u + v * v > 0.5 ? '#94cfd6' : '#22668a'));
    sprite.rect(x - 8, base + 38, 16, 7, wood[1]);
  }
  beam(sprite, base, 17, 11);
  beam(sprite, base - RAIL + 18, 9, 12);
  beam(sprite, base - RAIL - 2, 9, 13);
  postPlaces.forEach((x, index) => {
    post(sprite, x, Math.round(base + 13 - arch(x)), 66, 40 + index);
    sprite.rect(x - 1, Math.round(base + 5 - arch(x)), 3, 3, wood[0]);
  });
  sprite.outline(THING_LINE);
  return sprite;
}

/** Boards from the shore into a pond, seen from above. The foot is the middle of its upper edge. */
const [JETTY_WIDE, JETTY_LONG] = [84, 116];
function jetty() {
  const sprite = new Sprite(JETTY_WIDE + 20, JETTY_LONG + 44);
  const [left, top] = [10, 14];
  const next = random(31);
  const grain = noise(32);
  // The piles below the front edge stand in the water.
  for (const x of [left + 9, left + JETTY_WIDE - 9]) {
    sprite.rect(x - 6, top + JETTY_LONG, 12, 20, (px, py, u, v) => tone(wood, 0.5 - u * 0.3 - v * 0.2));
    sprite.ellipse(x, top + JETTY_LONG + 20, 11, 3.4, '#94cfd6');
    sprite.ellipse(x, top + JETTY_LONG + 19, 8, 2.4, '#22668a');
  }
  for (let y = top; y < top + JETTY_LONG; ) {
    const tall = Math.min(12 + Math.floor(next() * 4), top + JETTY_LONG - y);
    const [own, out] = [0.56 + (next() - 0.5) * 0.18, Math.floor(next() * 4)];
    sprite.rect(left + out, y, JETTY_WIDE - out - Math.floor(next() * 4), tall, (px, py, u, v) => {
      if (py === y + tall - 1) return wood[1];
      return tone(wood, own + (py === y ? 0.16 : 0) + (grain(px / 19, py / 2.2) - 0.5) * 0.3);
    });
    for (const x of [left + 10, left + JETTY_WIDE - 12]) sprite.rect(x, y + Math.floor(tall / 2) - 1, 2, 2, wood[0]);
    y += tall;
  }
  sprite.rect(left, top + JETTY_LONG, JETTY_WIDE, 6, (px, py, u, v) => tone(wood, 0.4 - v * 0.2));
  for (const [index, y] of [top + 46, top + JETTY_LONG + 2].entries()) for (const [side, x] of [left + 2, left + JETTY_WIDE - 2].entries()) post(sprite, x, y, 26, 50 + index * 2 + side);
  sprite.outline(THING_LINE);
  return sprite;
}

/** Pictures made of rows of letters, one letter for each colour. */
function drawn(rows, colors) {
  const sprite = new Sprite(rows[0].length + 2, rows.length + 2);
  rows.forEach((row, y) => [...row].forEach((letter, x) => letter !== '.' && sprite.set(x + 1, y + 1, colors[letter])));
  return sprite;
}

const water = { l: '#94cfd6', w: '#e6f6f2' };
const glint = [
  ['.........', '.........', '....l....', '.........', '.........'],
  ['.........', '....l....', '...lwl...', '....l....', '.........'],
  ['....l....', '....w....', '.llwwwll.', '....w....', '....l....'],
  ['.........', '....l....', '...lwl...', '....l....', '.........'],
].map((rows) => drawn(rows, water));
const ripple = [
  ['....llll..........', '..ll....ll........', '..................', '..................'],
  ['.....llllll.......', '..lll......ll.....', '.l...........l....', '..................'],
  ['......llllll......', '...lll......lll...', '..l............l..', '..................'],
  ['.......ll..ll.....', '....ll........ll..', '..................', '..................'],
].map((rows) => drawn(rows, water));

/** Wings open, half closed, closed, half closed. */
const butterfly = (wing, edge) => [
  ['aa......aa', 'abb....bba', 'abbb.dbbba', '.abbbdbba.', '..abbdba..', '.abb.dbba.', '.aa...aa..'],
  ['..........', '.aa....aa.', '.abb..bba.', '..abbdba..', '..abbdba..', '..ab.dba..', '...a...a..'],
  ['..........', '....aa....', '...abb....', '...abbd...', '...abbd...', '....abd...', '.....a....'],
  ['..........', '.aa....aa.', '.abb..bba.', '..abbdba..', '..abbdba..', '..ab.dba..', '...a...a..'],
].map((rows) => drawn(rows, { a: edge, b: wing, d: NATURE_LINE }));

saveGroup('river', [
  // The deck belongs to the ground: it is sorted by its back edge, the railing in front by its front edge.
  { name: 'bridge', sprite: bridgeDeck(), foot: [WIDTH / 2, TOP], length: LENGTH, depth: DEPTH, rise: RISE },
  { name: 'bridge-front', sprite: bridgeFront(), foot: [WIDTH / 2, RAIL + RISE + 20] },
  { name: 'jetty', sprite: jetty(), foot: [JETTY_WIDE / 2 + 10, 14], deck: [JETTY_WIDE, JETTY_LONG] },
  { name: 'glint', frames: glint, foot: [5, 3], rate: 5 },
  { name: 'ripple', frames: ripple, foot: [10, 3], rate: 3 },
  { name: 'butterfly-white', frames: butterfly(ramps.cream[5], ramps.cream[2]), foot: [6, 5], rate: 9 },
  { name: 'butterfly-yellow', frames: butterfly(ramps.yellow[4], ramps.orange[2]), foot: [6, 5], rate: 9 },
  { name: 'butterfly-blue', frames: butterfly(ramps.blue[4], ramps.blue[1]), foot: [6, 5], rate: 9 },
  { name: 'butterfly-pink', frames: butterfly(ramps.leafPink[5], ramps.leafPink[2]), foot: [6, 5], rate: 9 },
]);
