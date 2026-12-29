// The trees of the world, from the owner's picture (scripts/world/art/trees.png): twelve kinds and a sapling. Run: node scripts/world/trees.mjs
import { piece } from './art.mjs';
import { saveGroup } from './atlas.mjs';
import { Sprite } from './kit.mjs';

// The trunk stands in the middle of a patch of grass, which reaches this far down below it.
const PATCH = 38;

/** foot: the middle of the trunk, counted from the left. reach: how wide the shadow is. flip: the tree of that name, mirrored from left to right. */
function tree(name, foot, { reach = 84, flip = null } = {}) {
  const drawn = piece(flip ?? name, 1, 'trees');
  const sprite = new Sprite(drawn.width, drawn.height);
  sprite.draw(drawn, 0, 0, { flip: flip !== null });
  return {
    name,
    sprite,
    foot: [flip ? drawn.width - 1 - foot : foot, drawn.height - PATCH],
    solid: [[-24, -16, 48, 18]],
    shadow: [[reach * 0.5, -10, reach, reach * 0.38], [0, -2, 44, 14]],
  };
}

const sapling = piece('sapling', 1, 'trees');

saveGroup('trees', [
  tree('oak', 111),
  tree('elm', 106),
  tree('oak-2', 111, { flip: 'oak' }),
  tree('elm-2', 106, { flip: 'elm' }),
  tree('maple', 113),
  tree('blossom', 114),
  tree('blue', 103),
  tree('apple', 110),
  tree('magnolia', 110),
  tree('twisted', 107),
  tree('old', 117),
  tree('fir', 96, { reach: 66 }),
  tree('fir-2', 96, { reach: 66, flip: 'fir' }),
  tree('willow', 107, { reach: 92 }),
  tree('palm', 111),
  { name: 'sapling', sprite: sapling, foot: [42, sapling.height - 14], solid: [[-9, -8, 18, 10]], shadow: [[14, -4, 30, 11]] },
]);
