// The player's plot with the stone house. It is the plot of plot.mjs with more land: that house is larger, so there are new strips
// of ground to the left and the right of it. Everything else keeps its place, and only moves along.
import * as first from './plot.mjs';
import * as shed from './shed-home.mjs';
import * as home from './stone-home.mjs';

export const { CELL } = first;
export const [COLUMNS, ROWS] = [76, 50];

/** Where a spot of the first plot lies now. The new strips begin left of the house, and right of the road. */
const [LEFT_STRIP, RIGHT_STRIP] = [3, 5];
/** What stands at the right edge of the road moves with the road. */
const ROAD_ENDS = 43;
const moveX = (x) => x + (x > ROAD_ENDS ? LEFT_STRIP + RIGHT_STRIP : x > 34.3 ? LEFT_STRIP : 0);
export const move = ([x, y, ...rest]) => [moveX(x), y, ...rest];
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
const HOUSE = [44, 19];
export const axe = [51.4, 21];
export const meadows = [
  ...first.meadows.map(move),
  [48.6, 30.4, 2.2, 2.6, ['white', 'yellow', 'pink']], [39.4, 29.4, 1.6, 2.6, ['blue', 'white']], [54.4, 22.6, 1.4, 1.2, ['pink', 'white']],
];
/** What belongs to the first house, and the sign that sold this one. The stone house has its own flowers, barrels and firewood. */
const isYard = ([name, x, y]) => name === 'house-sign' || (y < 22 && x > 35 && x < 48);
export const things = [
  ['stone-open', ...HOUSE], ['stone-bench', HOUSE[0] - 8.3, HOUSE[1] - 0.9], ['lantern-post', 47, 22.3], ['mailbox', 42.2, 22.1], ['chopping-block', ...axe],
  ...first.things.filter((thing) => !isYard(thing)).map(moveThing),
  // The new ground between the road and the pond.
  ['umbrella-table', 48.6, 31.6], ['bench', 48.4, 27.4], ['basket-fruit', 50, 32.2],
];

/** The fence at the back ends at both sides of the house. */
const [LEFT, TOP, RIGHT, BOTTOM, GATE] = [7, 11, 69, 36, 44];
export const fences = [
  ...first.fenceRow(LEFT, first.SHED_ENDS[0], TOP), ...first.fenceRow(first.SHED_ENDS[1], first.SHED_ENDS[1] + 1, TOP), ...first.fenceRow(51.3, RIGHT, TOP), ...first.fenceRow(LEFT, GATE - 2, BOTTOM), ...first.fenceRow(GATE + 2, RIGHT, BOTTOM),
  ...first.fenceSides(LEFT, RIGHT, TOP + 1, BOTTOM),
];

export const areas = first.areas.map(({ cover, ...area }) => {
  const right = moveX(area.box[0]) - area.box[0];
  return { ...moveBoxOf(area), cover: cover.map(([name, x, y]) => [name, x + right, y]) };
});
export const gardens = first.gardens.map(move);
/** The ducks stay near the pond. */
export const animals = first.animals.map((animal) => (animal[0] === 'duck' ? ['duck', 50.8, 27.2, 2, 2.6] : moveThing(animal)));
export const butterflies = [...first.butterflies.map(moveThing), ['pink', 48.6, 30]];

export const start = { x: HOUSE[0], y: 20.6 };
export const arrivals = Object.fromEntries(Object.entries(first.arrivals).map(([from, spot]) => [from, move(spot)]));
export const exits = first.exits.map(moveBoxOf);
export const notices = first.notices.map(moveBoxOf);
export const walls = first.walls.map(move);

/** The forest of the first plot, and what grows on the new strips. */
export const grown = { from: first, move };
export const woods = [[34.3, 1.8, 19, 5, 2.4], [34.8, 46.4, 7, 5, 2.4], [47, 46.9, 6.4, 5, 2.4]];
export const fresh = [[34, 2, 20, 5.4], [34.6, 11, 2.6, 39], [38, 26, 4, 24], [46, 24.4, 6.2, 25.6]];
export const treeless = [[34.8, 5.6, 20.4, 13], [21.4, 4.2, 14, 9]];
export const [scatter, glints] = [260, first.glints];

export const houses = [home, shed];
export const actions = [...first.axeActions(axe), ...first.landActions.map(moveBoxOf)];
export const [laterThings, removed] = [[], []];
export const formerSprites = {};
