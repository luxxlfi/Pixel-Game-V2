/** Takes the shed of the farm apart, so that the game can open its door and its roof: node scripts/world/shed.mjs */
import { piece } from './art.mjs';
import { saveGroup } from './atlas.mjs';
import { channels, copy, darkDoorway, shadesOf, tidy, turningDoor } from './doors.mjs';
import { FOOT, FRAME, LEAF, STEPS, YARD } from './shed-home.mjs';
import { Sprite } from './kit.mjs';

const [outside, inside] = ['outside', 'inside'].map((name) => piece(name, 1, 'shed'));
const { width, height } = outside;
const shade = shadesOf(outside, inside);
const whole = () => new Sprite(width, height);

/** The room, seen from above. The steps are outside, and stay as they are in place of the mat. */
function room() {
  const sprite = whole();
  copy(inside, sprite, [0, 0, width, STEPS[1] + 4]);
  copy(inside, sprite, [0, STEPS[1], STEPS[0], height - STEPS[1]]);
  copy(inside, sprite, [STEPS[0] + STEPS[2], STEPS[1], width - STEPS[0] - STEPS[2], height - STEPS[1]]);
  sprite.rect(...STEPS, (x, y) => outside.get(x, y) ?? sprite.get(x, y));
  return sprite;
}

function open(indoors) {
  const sprite = whole();
  copy(outside, sprite, [0, 0, width, height]);
  darkDoorway(sprite, indoors, LEAF, shade);
  return sprite;
}

/** The frame of the door, which is in front of whoever stands behind it. */
function front() {
  const sprite = whole();
  for (const box of [...FRAME.posts, FRAME.lintel]) copy(inside, sprite, box);
  return sprite;
}

/** Something in front of the wall. Within its outline, the stones and the leaves behind it are left out. */
function yard({ outline }) {
  const [shape, sprite] = [whole(), whole()];
  shape.polygon(outline, '#000000');
  const isWall = (color) => {
    const [red, green, blue] = channels(color);
    return green > red + 6 || (Math.max(red, green, blue) - blue < 22 && red > 84);
  };
  // The can has the colour of the stones, so its outline has to do.
  const grey = outline === YARD['shed-can'].outline;
  sprite.rect(0, 0, width, height, (x, y) => {
    const color = shape.get(x, y) && outside.get(x, y);
    return !color || (!grey && y < 496 && isWall(color)) ? null : color;
  });
  return tidy(sprite);
}

const indoors = room();
saveGroup('shed', [
  { name: 'shed-open', sprite: open(indoors), foot: FOOT, solid: [[-261, -470, 523, 470], [-281, -55, 72, 69], [234, -90, 84, 97]], shadow: [[8, -14, 262, 30], [-240, 2, 46, 14], [276, 0, 46, 14]] },
  { name: 'shed-room', sprite: indoors, foot: FOOT },
  { name: 'shed-front', sprite: front(), foot: FOOT },
  { name: 'shed-door', frames: turningDoor(outside, LEAF, shade), foot: [FOOT[0] - LEAF[0], FOOT[1] - LEAF[1]], rate: 14 },
  ...Object.entries(YARD).map(([name, thing]) => ({ name, sprite: yard(thing), foot: thing.foot, shadow: [name === 'shed-can' ? [2, -3, 24, 6] : [4, -8, 50, 12]] })),
]);
