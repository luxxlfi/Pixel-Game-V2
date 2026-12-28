// The player's plot with the stone house. It is the plot of plot.mjs with more land: that house is larger, so there are new strips
// of ground to the left and the right of it, and above. Everything else keeps its place, and only moves along.
import * as first from './plot.mjs';
import * as home from './stone-home.mjs';

export const { CELL } = first;
export const [COLUMNS, ROWS] = [76, 48];

/** Where a spot of the first plot lies now. The new strips begin left of the house, right of the road, and at the top. */
const [LEFT_STRIP, RIGHT_STRIP, TOP_STRIP] = [3, 5, 3];
const moveX = (x) => x + (x > 42.2 ? LEFT_STRIP + RIGHT_STRIP : x > 34.3 ? LEFT_STRIP : 0);
const moveY = (y) => y + TOP_STRIP;
export const move = ([x, y, ...rest]) => [moveX(x), moveY(y), ...rest];
const moveThing = ([name, ...spot]) => [name, ...move(spot)];
const moveLine = ({ points, ...rest }) => ({ points: points.map(move), ...rest });
const moveBoxOf = ({ box, ...rest }) => ({ box: move(box), ...rest });

export const water = first.water.map(moveLine);
export const jetties = first.jetties.map(move);
export const waves = 'pond-waves-2';
export const fish = first.fish.map(move);
export const lilies = first.lilies.map(moveThing);
export const bridge = null;
export const paths = first.paths.map(moveLine);
export const [laterPaths, fields, crops] = [[], [], []];

/** In front of the house. */
const HOUSE = [44, 17];
export const axe = [51.4, 19];
export const meadows = [
  ...first.meadows.map(move),
  [48.6, 28.4, 2.2, 2.6, ['white', 'yellow', 'pink']], [39.4, 27.4, 1.6, 2.6, ['blue', 'white']], [54.4, 20.6, 1.4, 1.2, ['pink', 'white']],
];
/** What belongs to the first house, and the sign that sold this one. The stone house has its own flowers, barrels and firewood. */
const isYard = ([name, x, y]) => name === 'house-sign' || (y < 17 && x > 35 && x < 48);
export const things = [
  ['stone-open', ...HOUSE], ['stone-bench', HOUSE[0] - 8.3, HOUSE[1] - 0.9], ['lantern-post', 47, 20.3], ['mailbox', 42.2, 20.1], ['chopping-block', ...axe],
  ...first.things.filter((thing) => !isYard(thing)).map(moveThing),
  // The new ground between the road and the pond.
  ['umbrella-table', 48.6, 29.6], ['bench', 48.4, 25.4], ['basket-fruit', 50, 30.2],
];

/** The fence at the back ends at both sides of the house. */
const [LEFT, TOP, RIGHT, BOTTOM, GATE] = [7, 8.5, 69, 34, 44];
export const fences = [
  ...first.fenceRow(LEFT, 36, TOP), ...first.fenceRow(51.3, RIGHT, TOP), ...first.fenceRow(LEFT, GATE - 2, BOTTOM), ...first.fenceRow(GATE + 2, RIGHT, BOTTOM),
  ...first.fenceSides(LEFT, RIGHT, TOP + 0.5, BOTTOM),
];

export const areas = first.areas.map(({ cover, ...area }) => {
  const [right, down] = [moveX(area.box[0]) - area.box[0], TOP_STRIP];
  return { ...moveBoxOf(area), cover: cover.map(([name, x, y]) => [name, x + right, y + down]) };
});
export const gardens = first.gardens.map(move);
export const animals = first.animals.map(moveThing);
export const butterflies = [...first.butterflies.map(moveThing), ['pink', 48.6, 28]];

export const start = { x: HOUSE[0], y: 18.6 };
export const arrivals = Object.fromEntries(Object.entries(first.arrivals).map(([from, spot]) => [from, move(spot)]));
export const exits = first.exits.map(moveBoxOf);
export const notices = first.notices.map(moveBoxOf);
export const walls = first.walls.map(move);

/** The forest of the first plot, and what grows on the new strips. */
export const grown = { from: first, move };
export const woods = [[-0.4, 1.8, 77, 3, 2.4], [34.8, 44.4, 7, 5, 2.4], [47, 44.9, 6.4, 5, 2.4]];
export const fresh = [[0, 2, 76, 3.4], [34.6, 9, 2.6, 39], [38, 24, 4, 24], [46, 22.4, 6.2, 25.6]];
export const treeless = [[34.8, 3.6, 20.4, 13]];
export const [scatter, glints] = [260, first.glints];

export const house = home;
export const actions = [...first.axeActions(axe), ...first.landActions.map(moveBoxOf)];
export const [laterThings, removed] = [[], []];
export const formerSprites = {};
