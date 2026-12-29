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

/** Blue from close up, with his mouth closed and open. */
function portrait() {
  const [closed, open] = [0, 1].map(() => piece('blue-portrait', 1, 'blue'));
  const skin = closed.get(38, 63);
  open.rect(40, 60, 7, 8, (x, y) => (open.has(x, y) ? skin : null));
  open.rect(40, 62, 6, 4, (x, y) => (y === 62 ? '#e8ecff' : '#0b0b52'));
  return { name: 'blue-portrait', frames: [closed, open], foot: [0, 0] };
}

saveGroup('people', [...Object.entries(PEOPLE).flatMap(([name, { eyes }]) => Object.keys(eyes).map((view) => person(name, view))), portrait()]);
