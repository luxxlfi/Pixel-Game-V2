/** The people of the world, who are cut out of the owner's asset pictures. Run: node scripts/world/people.mjs */
import { piece } from './art.mjs';
import { saveGroup } from './atlas.mjs';
import { Sprite } from './kit.mjs';

const LINE = '#2b1a1f';
/**
 * eyes: boxes in the painted picture. hips: everything above this row moves with the breath. middle: between the feet. solid, shadow: at the feet.
 * glasses: whoever wears them does not blink. Now and then the light runs over them.
 */
const PEOPLE = {
  seller: {
    eyes: { front: [[18, 35, 27, 42], [37, 35, 46, 42]], right: [[44, 35, 51, 41]], left: [[13, 35, 20, 41]], back: [] },
    middle: { front: 32, right: 32, left: 32, back: 32 },
    hips: 88, solid: [[-20, -12, 40, 14]], shadow: [[4, -2, 24, 8]],
  },
  smith: {
    eyes: { front: [[21, 23, 27, 26], [37, 23, 43, 26]], right: [[37, 22, 43, 26]], left: [[8, 22, 14, 26]], back: [] },
    middle: { front: 32, right: 31, left: 21, back: 42 },
    hips: 76, solid: [[-24, -12, 48, 14]], shadow: [[4, -2, 30, 9]],
  },
  // Blue comes and goes, so he takes up no ground, and the game gives him his shadow.
  blue: {
    from: 'blue', glasses: true,
    eyes: { front: [[15, 38, 27, 46], [35, 38, 48, 46]], right: [[25, 40, 35, 48]], left: [[6, 40, 16, 48]], back: [], wave: [[17, 45, 32, 54], [38, 45, 54, 54]] },
    middle: { front: 32, right: 24, left: 24, back: 24, wave: 41 },
    hips: 88, solid: [], shadow: [],
  },
};

const GLINT = ['#8fa3e8', '#dfe8ff'];
/** Light on dark glasses, from the lower left to the upper right. */
function glint(sprite, [left, top, right, bottom]) {
  const dark = (x, y) => sprite.has(x, y) && parseInt(sprite.get(x, y).slice(1, 3), 16) < 48 && parseInt(sprite.get(x, y).slice(5), 16) < 60;
  for (let y = top; y <= bottom; y += 1) {
    const x = Math.round(left + (right - left) * 0.62 - (y - top) * 0.8);
    [x - 1, x, x + 3].forEach((at, index) => { if (dark(at, y)) sprite.set(at, y, GLINT[index === 1 ? 1 : 0]); });
  }
}

function person(name, view) {
  const { eyes, middle, hips, solid, shadow, from, glasses } = PEOPLE[name];
  const [open, closed] = [0, 1].map(() => piece(`${name}-${view}`, 1, from));
  for (const [left, top, right, bottom] of eyes[view]) {
    if (glasses) {
      glint(closed, [left, top, right, bottom]);
      continue;
    }
    // Closed eyes: the skin over them, and the line of the lashes.
    const skin = open.get(Math.round((left + right) / 2), bottom + 2);
    closed.rect(left, top, right - left + 1, bottom - top + 1, (x, y) => (closed.has(x, y) ? skin : null));
    for (let x = left + 1; x < right; x += 1) closed.set(x, bottom - 2 - (x === left + 1 || x === right - 1 ? 1 : 0), LINE);
  }
  // Breathing out: everything above the hips sinks by one pixel.
  const low = new Sprite(open.width, open.height);
  for (let y = 0; y < open.height; y += 1) for (let x = 0; x < open.width; x += 1) low.set(x, y, open.get(x, y > hips ? y : y - 1));
  return { name: `${name}-${view}`, frames: [open, low, closed], foot: [middle[view], open.height - 3], ...(view === 'front' && { solid, shadow }) };
}

/** Steps in one walk, which is one step with each leg. */
const STEPS = 8;
/** Pixels that are added on both sides, for feet that go ahead and behind. */
const ROOM = 11;
/** Rows of Blue's pictures: from the shoulder to the end of the hands his arms swing, below the thigh his legs part, and below the ankle are his shoes. middle: the column between the legs. */
const JOINTS = {
  front: { shoulder: 64, hand: 95, thigh: 90, ankle: 111, middle: 33 }, back: { shoulder: 64, hand: 94, thigh: 90, ankle: 113, middle: 26 },
  right: { shoulder: 66, hand: 95, thigh: 97, ankle: 113 }, left: { shoulder: 66, hand: 95, thigh: 97, ankle: 113 },
};
/** Seen from the side: the columns of the arm, and the column where his back is behind it. */
const ARM = { right: [11, 25, 16], left: [21, 39, 35] };
const [SHORTS, EDGE] = ['#1b1622', '#04030a'];

const rise = (value, from, to) => Math.max(0, Math.min(1, (value - from) / (to - from)));
/** Three quarters of the brightness, for the leg on the far side. */
const dim = (color) => `#${[1, 3, 5].map((at) => Math.round(parseInt(color.slice(at, at + 2), 16) * 0.72).toString(16).padStart(2, '0')).join('')}`;

/** Blue on his way. His standing picture is bent like the player in src/game/walkFrames.ts. */
function walk(view) {
  const still = piece(`blue-${view}`, 1, 'blue');
  const { shoulder, hand, thigh, ankle, middle } = JOINTS[view];
  const feet = still.height - 1;
  const sideways = view === 'right' || view === 'left';
  const ahead = view === 'right' ? 1 : -1;
  const center = PEOPLE.blue.middle[view];

  const frames = Array.from({ length: STEPS }, (_, step) => {
    const turn = (step / STEPS) * Math.PI * 2;
    const bob = Math.round(2 * Math.abs(Math.sin(turn)));
    const swing = Math.cos(turn);
    const sprite = new Sprite(still.width + ROOM * 2, still.height + 4);
    const put = (x, y, fromX, fromY, change = (color) => color) => {
      const color = still.get(Math.round(fromX), Math.round(fromY));
      if (color) sprite.set(x + ROOM, y + 2, change(color));
    };
    /** The row of the standing leg to show in row y. The shoe keeps its shape, the leg above it gets shorter. */
    const legRow = (y, lift) => (y >= ankle - lift ? y + lift : thigh + ((y - thigh + bob) / (ankle - lift - thigh + bob)) * (ankle - thigh));
    const leg = (angle) => {
      const lifted = Math.max(0, -Math.sin(angle));
      return sideways ? { lift: 6 * lifted + 1.5 * Math.max(0, -Math.cos(angle)), ahead: 10 * Math.cos(angle), knee: 3.5 * lifted } : { lift: 6 * lifted - (view === 'front' ? 1.5 : -1.5) * Math.cos(angle) };
    };
    const legs = [leg(turn), leg(turn + Math.PI)];

    for (let y = -2; y < still.height + 2; y += 1) {
      const row = y + bob;
      if (sideways && row >= thigh) {
        for (const far of [true, false]) {
          const { lift, ahead: stride, knee } = legs[far ? 1 : 0];
          const own = legRow(y, lift);
          const down = rise(own, thigh - 4, feet);
          const shift = Math.round(ahead * (stride * down + knee * Math.sin(Math.PI * down)));
          for (let x = -ROOM; x < still.width + ROOM; x += 1) put(x, y, x - shift, own, far ? dim : undefined);
        }
      } else {
        for (let x = 0; x < still.width; x += 1) {
          if (sideways) {
            // Behind the lower arm is his back, and behind the hand are the shorts. The sleeve leaves the pattern of the shirt.
            const [from, to, edge] = ARM[view];
            const isArm = row > shoulder + 11 && x >= from && x <= to;
            const inside = (x - edge) * ahead;
            if (isArm && inside < 0) continue;
            put(x, y, x, row, isArm && inside === 0 ? () => EDGE : isArm && row > hand - 9 ? () => SHORTS : undefined);
          } else {
            const side = x < middle ? -1 : 1;
            const isArm = Math.abs(x + 0.5 - center) > (view === 'front' ? 14.5 : 13.5) && row > shoulder && row < 101;
            if (isArm) put(x, y, x, row - 2 * swing * side * (view === 'front' ? 1 : -1) * rise(row, shoulder, hand));
            else put(x, y, x, row < thigh ? row : legRow(y, legs[side < 0 ? 0 : 1].lift));
          }
        }
      }
    }
    if (sideways) {
      const [from, to] = ARM[view];
      for (let row = shoulder; row <= hand + 1; row += 1) {
        const shift = Math.round(-ahead * 6 * swing * rise(row, shoulder, hand));
        for (let x = from; x <= to; x += 1) put(x + shift, row - bob, x, row);
      }
    }
    return sprite;
  });
  return { name: `blue-walk-${view}`, frames, foot: [center + ROOM, still.height - 1] };
}

/** Blue from close up, with his mouth closed and open. */
function portrait() {
  const [closed, open] = [0, 1].map(() => piece('blue-portrait', 1, 'blue'));
  const skin = closed.get(38, 63);
  open.rect(40, 60, 7, 8, (x, y) => (open.has(x, y) ? skin : null));
  open.rect(40, 62, 6, 4, (x, y) => (y === 62 ? '#e8ecff' : '#0b0b52'));
  return { name: 'blue-portrait', frames: [closed, open], foot: [0, 0] };
}

saveGroup('people', [...Object.entries(PEOPLE).flatMap(([name, { eyes }]) => Object.keys(eyes).map((view) => person(name, view))), ...Object.keys(JOINTS).map(walk), portrait()]);
