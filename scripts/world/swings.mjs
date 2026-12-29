/** What the tools at work have in common: how they are held in every moment, and the trail that they leave in the air. The moments are in src/data/swings.json, where the game finds them as well. */
import swings from '../../src/data/swings.json' with { type: 'json' };
import { Sprite, random } from './kit.mjs';

const { cos, sin, hypot, PI, max, min, floor } = Math;
const SIDES = ['right', 'front', 'back'];

/** [name, moment, side] for every moment of a kind of work. Only the left side is missing: the game turns the right one around. */
export const momentsOf = (kind) => SIDES.flatMap((side) => swings[kind][side].map((moment, index) => [`${side}-${kind}-${index}`, moment, side]));

/** The blade goes ahead of the handle: to the right of it in a side view, and to the left when it comes around the body. */
export const bladeOf = (side) => (side === 'right' ? 1 : -1);

/** The tool between two moments. */
function between(moments, time) {
  const index = min(moments.length - 2, floor(time));
  const [one, other, part] = [moments[index], moments[index + 1], time - index];
  const mix = (a, b) => a + (b - a) * part;
  return { x: mix(one.hand[0], other.hand[0]), y: mix(one.hand[1], other.hand[1]), angle: (mix(one.angle, other.angle) * PI) / 180, length: mix(one.length, other.length) };
}

/**
 * The trail of a tool: a crescent that runs after its end and breaks up, as three pictures with the foot between the feet of the player.
 * from, to: moments. band: how much of the tool leaves a trail. colors: from the inside to the edge.
 */
export function trail(kind, side, { from = 1, to = 4, band = 0.42, colors, past = 3 }) {
  const moments = swings[kind][side];
  const [middle, ground] = [130, 170];
  // While the tool is at the second, the third and the last moment. The end of the crescent is at the tool.
  const windows = [[from, from + 1, 1], [from + 0.45, from + 2, 1], [from + 1.7, to, 0.8]];
  const next = random(7);
  const grain = Array.from({ length: 64 }, () => next());
  const frames = windows.map(([start, end, thick], picture) => {
    const sprite = new Sprite(middle * 2, 220);
    const best = new Map();
    for (let step = 0; step <= 700; step += 1) {
      const along = step / 700;
      const { x, y, angle, length } = between(moments, start + (end - start) * along);
      // Thin at both ends, and thickest near the head of the crescent.
      const wide = (length + past) * band * thick * min(1, (1 - along) * 9 + 0.5) * along ** 0.8;
      for (let deep = 0; deep < wide; deep += 0.5) {
        const reach = length + past - deep;
        const [px, py] = [floor(middle + x + cos(angle) * reach), floor(ground - y - sin(angle) * reach)];
        const key = py * 1000 + px;
        const edge = deep / max(1, wide);
        if (!best.has(key) || best.get(key)[1] > edge) best.set(key, [along, edge, px, py]);
      }
    }
    for (const [along, edge, px, py] of best.values()) {
      // The tail breaks up into pieces.
      const loose = 0.42 + picture * 0.16 - along;
      if (loose > 0 && grain[(floor(px / 3) * 7 + floor(py / 3) * 13) & 63] < loose * 1.9) continue;
      sprite.set(px, py, colors[edge < 0.34 ? 2 : edge < 0.7 ? 1 : 0]);
    }
    return sprite;
  });
  return { name: `trail-${kind}-${side}`, frames, foot: [middle, ground], rate: 22 };
}
export const trails = (kind, looks) => SIDES.map((side) => trail(kind, side, looks));
