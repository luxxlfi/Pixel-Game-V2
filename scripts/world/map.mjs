// Builds the maps: the ground as pictures, and a list of everything that stands on it. Run it after the scripts that draw
// the sprites: node scripts/world/map.mjs, or with the name of one map: node scripts/world/map.mjs plot-2
import fs from 'node:fs';
import { savePng } from '../png.mjs';
import { saveGroup } from './atlas.mjs';
import { paintGround } from './ground.mjs';
import { random, smooth } from './kit.mjs';
import * as plot from './plot.mjs';
import * as widePlot from './plot-2.mjs';
import * as village from './village.mjs';
import { drawWaves } from './waves.mjs';

const FOLDER = 'assets/world';
/** Size of the squares in which the map remembers where nobody can walk. */
const STEP = 8;
const sprites = Object.assign({}, ...['trees', 'plants', 'cabin', 'cottage', 'farm', 'garden', 'river', 'house', 'fishing', 'wolf', 'shop', 'smithy', 'crops', 'chopping', 'people', 'stone', 'shed'].map((group) => JSON.parse(fs.readFileSync(`${FOLDER}/${group}.json`, 'utf8'))));

/** Everything that stands on the map: what the layout names, and the forest and the plants that grow where there is room. wild: what grows. */
function stock(layout, next) {
  const { CELL, COLUMNS, ROWS } = layout;
  const pixels = (values) => values.map((value) => Math.round(value * CELL));

  const within = ([left, top, width, height], x, y) => x > left && x < left + width && y > top && y < top + height;
  let things = [];
  const place = (name, x, y) => {
    const sprite = sprites[name] ?? layout.formerSprites[name];
    if (!sprite) throw new Error(`There is no sprite called ${name}.`);
    things.push({ name, x: Math.round(x * CELL), y: Math.round(y * CELL), ...sprite });
  };
  for (const [name, x, y] of [...layout.things, ...layout.fences, ...layout.crops]) place(name, x, y);

  /** Distance in cells from a spot to the edge of a line, less than 0 inside it. */
  const lines = [...layout.paths, ...layout.water].map((line) => ({ points: smooth(line.points).filter((_, index) => index % 2 === 0), width: line.width, river: layout.water.includes(line) }));
  const beside = (x, y, river) => Math.min(...lines.filter((line) => line.river === river).map(({ points, width }) => Math.min(...points.map(([px, py]) => Math.hypot(px - x, py - y))) - width / 2));
  /** Whether something with this radius (in cells) fits here without standing on a path, in the water, in a field or against something else. */
  function free(x, y, radius) {
    if (beside(x, y, false) < radius || beside(x, y, true) < radius) return false;
    if (layout.fields.some(([left, top, width, height]) => x > left - radius && x < left + width + radius && y > top - radius && y < top + height + radius)) return false;
    return things.every((thing) => {
      const [dx, dy] = [x * CELL - thing.x, y * CELL - thing.y];
      if (!thing.solid.length) return Math.hypot(dx, dy * 1.4) > (radius + 0.35) * CELL;
      return thing.solid.every(([left, top, width, height]) => dx < left - radius * CELL || dx > left + width + radius * CELL || dy < top - radius * CELL || dy > top + height + radius * CELL);
    });
  }

  const planted = things.length;
  // On a plot that got larger, the forest is still the same.
  if (layout.grown) {
    const { from, move } = layout.grown;
    for (const { name, x, y } of stock(from, random(2024)).wild) {
      const spot = move([x / CELL, y / CELL]);
      if (!layout.treeless.some((box) => within(box, ...spot)) && free(...spot, 0.3)) place(name, ...spot);
    }
  }

  const kinds = ['oak', 'oak', 'oak-2', 'oak-2', 'elm', 'elm', 'elm-2', 'fir', 'fir', 'fir-2', 'maple', 'blue', 'old', 'blossom'];
  let last = '';
  for (const [left, top, width, height, distance] of layout.woods) {
    for (let y = top; y < top + height; y += distance * 0.72) {
      for (let x = left; x < left + width; x += distance) {
        const spot = [x + (next() - 0.5) * distance * 0.7, y + (next() - 0.5) * distance * 0.5];
        if (!free(...spot, 0.95) || layout.treeless.some((box) => within(box, ...spot))) continue;
        const choice = kinds.filter((kind) => kind !== last);
        last = choice[Math.floor(next() * choice.length)];
        place(last, ...spot);
      }
    }
  }

  // Plants below the trees and in the open.
  const shade = ['fern-1', 'fern-2', 'fern-3', 'leafy-1', 'leafy-2', 'leafy-3', 'mushrooms-brown', 'mushrooms-red-small', 'sprout-2', 'twigs', 'bush-1', 'bush-2'];
  const open = ['grass-tall', 'grass-blue', 'grass-buds', 'leafy-1', 'leafy-3', 'sprout-1', 'sprout-2', 'sprout-3', 'flowers-pink', 'flowers-blue', 'flowers-yellow', 'flowers-white', 'flowers-purple', 'flowers-red', 'lavender', 'pebbles-1', 'pebbles-2', 'bush-5', 'bush-6'];
  const trees = things.filter((thing) => thing.frames[0][3] > 230 && thing.frames[0][2] < 260);
  for (let attempt = 0; attempt < layout.scatter; attempt += 1) {
    const [x, y] = [0.6 + next() * (COLUMNS - 1.2), 2 + next() * (ROWS - 2.4)];
    const wooded = trees.some((tree) => Math.hypot(tree.x / CELL - x, tree.y / CELL - y) < 2.2);
    if (layout.fresh && !layout.fresh.some((box) => within(box, x, y))) continue;
    if (attempt % 3 && !wooded) continue;
    // Not where a building hides it, and not in the way of the animals.
    if (things.some((thing) => thing.frames[0][2] > 240 && y < thing.y / CELL && y > (thing.y - thing.frames[0][3]) / CELL && Math.abs(x - thing.x / CELL) < thing.frames[0][2] / CELL / 2)) continue;
    if (layout.areas.some(({ box }) => within(box, x, y))) continue;
    if (layout.animals.some(([kind, left, top, width, height]) => !['rabbit', 'dog', 'duck'].includes(kind) && x > left - 1 && x < left + width + 1 && y > top - 1 && y < top + height + 1)) continue;
    if (Math.hypot(x - layout.start.x, y - layout.start.y) < 1.6 || !free(x, y, 0.62)) continue;
    const choice = wooded ? shade : open;
    place(choice[Math.floor(next() * choice.length)], x, y);
  }
  const wild = things.slice(planted);

  // Roads that were added later: what stands in their way is taken away, and everything else stays where it was.
  const later = layout.laterPaths.map(({ points, width }) => ({ points: smooth(points).filter((_, index) => index % 2 === 0), width }));
  things = things.filter((thing) => {
    const wide = thing.solid.length ? Math.max(...thing.solid.map(([, , width]) => width)) / CELL / 2 : 0.2;
    return later.every(({ points, width }) => Math.min(...points.map(([px, py]) => Math.hypot(px - thing.x / CELL, py - thing.y / CELL))) > width / 2 + wide + 0.25);
  });

  things = things.filter(({ name, x, y }) => !layout.removed.some(([gone, ...spot]) => gone === name && pixels(spot).join() === [x, y].join()));
  // Nothing grows through what is placed last.
  const added = layout.laterThings.map(([name, x, y]) => ({ x: x * CELL, y: y * CELL, solid: sprites[name].solid }));
  things = things.filter((thing) => thing.solid.length || !added.some(({ x, y, solid }) => solid.some(([left, top, width, height]) => within([x + left - 14, y + top, width + 28, height + 18], thing.x, thing.y))));
  for (const [name, x, y] of layout.laterThings) place(name, x, y);
  return { things, wild };
}

function buildMap(mapName, layout) {
  const { CELL, COLUMNS, ROWS } = layout;
  const [WIDTH, HEIGHT] = [COLUMNS * CELL, ROWS * CELL];
  const [CHUNK_WIDTH, CHUNK_HEIGHT] = [WIDTH / 3, HEIGHT / 3];
  const next = random(2024);
  const pixels = (values) => values.map((value) => Math.round(value * CELL));
  const { things } = stock(layout, next);
  const place = (name, x, y) => things.push({ name, x: Math.round(x * CELL), y: Math.round(y * CELL), ...sprites[name] });

  // The houses that open up: their pictures are taken apart by the game, and their furniture stands on the floor inside.
  const homes = layout.houses.map((home) => ({ home, stands: things.find(({ name }) => name === home.building) }));
  const buildings = new Set(homes.map(({ stands }) => stands));
  const [indoors, houses, houseWalls, houseActions] = [[], [], [], []];
  for (const { home, stands } of homes) {
    const [toX, toY] = [stands.x - home.FOOT[0], stands.y - home.FOOT[1]];
    const moved = ([left, top, ...size]) => [left + toX, top + toY, ...size];
    const movedThing = ([name, ...spot]) => [name, ...moved(spot)];
    indoors.push(...home.furniture.map(([name, x, y]) => ({ name, x: x + toX, y: y + toY, ...sprites[name] })));
    houses.push({ look: home.look, wideRooms: home.wideRooms, x: stands.x, y: stands.y, inside: home.inside.map(moved), door: moved(home.door), rack: home.rack.map(moved), lids: home.lids.map(movedThing), tools: home.tools.map(movedThing), fading: home.fading.map(movedThing) });
    houseWalls.push(...home.walls.map(moved));
    houseActions.push(...home.actions.map(({ box, ...rest }) => ({ box: moved(box), ...rest })));
  }

  // The bridge: its back edge is where it is sorted, the railing in front has its own place.
  const { length, depth, rise } = sprites.bridge;
  let bridge = null;
  if (layout.bridge) {
    const [x, middle] = pixels([layout.bridge.x, layout.bridge.y]);
    bridge = { x, top: middle - depth / 2, length, depth, rise };
    place('bridge', x / CELL, bridge.top / CELL);
    place('bridge-front', x / CELL, (bridge.top + depth) / CELL);
  }
  const onBridge = (x, y) => bridge !== null && Math.abs(x - bridge.x) <= length / 2 && y > bridge.top + 8 && y < bridge.top + depth - 6;
  // The boards of a jetty can be walked on, up to a little before its edges.
  const jetties = layout.jetties.map(([x, y]) => [Math.round(x * CELL), Math.round(y * CELL)]);
  const [jettyWide, jettyLong] = sprites.jetty.deck;
  const onJetty = (x, y) => jetties.some(([left, top]) => Math.abs(x - left) < jettyWide / 2 && y > top - 20 && y < top + jettyLong - 4);

  const scaled = ({ points, width }) => ({ points: points.map(pixels), width: width * CELL });
  const ground = paintGround(WIDTH, HEIGHT, {
    water: layout.water.map(scaled),
    paths: [...layout.paths, ...layout.laterPaths].map(scaled),
    fields: layout.fields.map(pixels),
    meadows: layout.meadows.map(([x, y, radiusX, radiusY, colors]) => [...pixels([x, y, radiusX, radiusY]), colors]),
    shadows: [...things.flatMap((thing) => thing.shadow.map(([x, y, radiusX, radiusY]) => [thing.x + x, thing.y + y, radiusX, radiusY])), ...(bridge ? [[bridge.x, bridge.top + depth + 34, length * 0.36, 26]] : [])],
  }, 11);
  for (let index = 0; index < 9; index += 1) {
    const [left, top] = [(index % 3) * CHUNK_WIDTH, Math.floor(index / 3) * CHUNK_HEIGHT];
    const data = Buffer.alloc(CHUNK_WIDTH * CHUNK_HEIGHT * 4);
    for (let y = 0; y < CHUNK_HEIGHT; y += 1) {
      for (let x = 0; x < CHUNK_WIDTH; x += 1) {
        const color = parseInt(ground.palette[ground.pixels[(top + y) * WIDTH + left + x]].slice(1), 16);
        data.writeUInt32BE(((color << 8) | 255) >>> 0, (y * CHUNK_WIDTH + x) * 4);
      }
    }
    savePng(`${FOLDER}/${mapName}-ground-${index}.png`, { width: CHUNK_WIDTH, height: CHUNK_HEIGHT, data }, { small: true });
  }

  let waves = null;
  if (layout.waves) {
    const { frames, left, top } = drawWaves(ground);
    saveGroup(`${mapName}-water`, [{ name: layout.waves, frames, foot: [0, 0], rate: 6 }]);
    waves = [layout.waves, left, top];
  }

  // Where nobody can walk: water, the edge of the map, and the foot of everything solid.
  const walls = [
    ...[...things.filter((thing) => !buildings.has(thing)), ...indoors].flatMap((thing) => thing.solid.map(([x, y, width, height]) => [thing.x + x, thing.y + y, width, height])),
    ...houseWalls,
    ...(bridge ? [[bridge.x - length / 2, bridge.top - 4, length, 12], [bridge.x - length / 2, bridge.top + depth - 6, length, 12]] : []),
    ...layout.walls.map(pixels),
  ];
  const [solid, wet] = [[], []];
  const packed = (row) => row.join('').replace(/..../g, (bits) => parseInt(bits, 2).toString(16));
  for (let y = STEP / 2; y < HEIGHT; y += STEP) {
    const [row, wetRow] = [[], []];
    for (let x = STEP / 2; x < WIDTH; x += STEP) {
      const edge = x < 28 || y < 100 || x > WIDTH - 28 || y > HEIGHT - 14;
      const inWater = ground.water[y * WIDTH + x] > 0 && !onBridge(x, y) && !onJetty(x, y);
      // Where a float can lie: open water, not below the boards or close to the shore.
      wetRow.push(ground.water[y * WIDTH + x] > 14 && !onBridge(x, y + 20) && !onJetty(x, y) && !onJetty(x, y - 22) ? 1 : 0);
      row.push(edge || inWater || walls.some(([left, top, width, height]) => x + STEP / 2 > left && x - STEP / 2 < left + width && y + STEP / 2 > top && y - STEP / 2 < top + height) ? 1 : 0);
    }
    solid.push(packed(row));
    wet.push(packed(wetRow));
  }

  const glints = [];
  while (glints.length < layout.glints) {
    const [x, y] = [Math.floor(next() * WIDTH), Math.floor(next() * HEIGHT)];
    if (ground.water[y * WIDTH + x] > 18 && !onBridge(x, y + 20) && !onJetty(x, y) && !onJetty(x, y - 12) && glints.every(([, px, py]) => Math.hypot(px - x, py - y) > 34)) glints.push([glints.length % 3 ? 'ripple' : 'glint', x, y]);
  }

  const lists = {
    things: [...things.filter((thing) => !buildings.has(thing)), ...indoors].sort((a, b) => a.y - b.y).map(({ name, x, y }) => [name, x, y]),
    floating: [...(waves ? [waves] : []), ...layout.lilies.map(([name, x, y]) => [name, ...pixels([x, y])]), ...glints, ...jetties.map((spot) => ['jetty', ...spot])],
    fish: layout.fish.map(pixels),
    animals: layout.animals.map(([kind, ...area]) => [kind, ...pixels(area)]),
    butterflies: layout.butterflies.map(([color, x, y]) => [color, ...pixels([x, y])]),
    solid,
    water: wet.some((row) => /[^0]/.test(row)) ? wet : [],
  };
  const lead = {
    ground: mapName, width: WIDTH, height: HEIGHT, start: pixels([layout.start.x, layout.start.y]), bridge, step: STEP,
    exits: layout.exits.map(({ box, ...rest }) => ({ box: pixels(box), ...rest })),
    arrivals: Object.fromEntries(Object.entries(layout.arrivals).map(([from, spot]) => [from, pixels(spot)])),
    houses, axe: layout.axe && pixels(layout.axe),
    actions: [...layout.actions.map(({ box, ...rest }) => ({ box: pixels(box), ...rest })), ...houseActions],
    notices: layout.notices.map(({ box, text }) => ({ box: pixels(box), text })),
    gardens: layout.gardens.map(pixels),
    areas: layout.areas.map(({ box, level, text, cover }) => ({ box: pixels(box), level, text, cover: cover.map(([name, x, y]) => [name, ...pixels([x, y])]).sort((a, b) => a[2] - b[2]) })),
  };
  fs.writeFileSync(`${FOLDER}/${mapName}.json`, `{\n${[
    ...Object.entries(lead).map(([key, value]) => `  "${key}": ${JSON.stringify(value)}`),
    ...Object.entries(lists).map(([key, list]) => `  "${key}": [\n${list.map((item) => `    ${JSON.stringify(item)}`).join(',\n')}\n  ]`),
  ].join(',\n')}\n}\n`);
}

const layouts = { village, plot, 'plot-2': widePlot };
for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(layouts)) buildMap(name, layouts[name]);
