// Turns maps of characters into the pictures of a garment or a hat in assets/catalog/: the front, both sides, the back, and the button picture.
// The maps are in generate-male-clothes.mjs, generate-female-clothes.mjs and generate-hats.mjs.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPng, savePng } from './png.mjs';

const assets = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');

/**
 * What the pictures show, the same in every view. Sizes are in preview pixels. middle is the column of the maps that lies in the
 * middle of the body.
 */
const FRAMES = {
  /** The body from the neck to the feet, so all clothes stretch with it in the same way. In character-assets.json: anchor x -75.5, y 133, 151 x 206. */
  body: { width: 151, height: 206, middle: 37 },
  /** The head with some room around it, for hats. In character-assets.json: anchor x -83.5, y -31, 167 x 124. */
  head: { width: 167, height: 124, middle: 41 },
};
/** Picture pixels per preview pixel, in the clothes and in the body sheets. */
const SCALE = 2;
/** Preview pixels per character in the maps. The middle column is one wider, so that both halves mirror. */
const CELL = 2;
/** Longest side of a button picture. */
const ICON_SIZE = 400;

const OUTLINE = '#1c0c0d';
/** How far the outline reaches into a garment from the background, and from bare skin. */
const OUTER_LINE = 3.05;
const SKIN_LINE = 2;
/** How far beside a garment the body is tidied up. */
const TIDY_REACH = 4.3;

const grid = (width, height, value) => Array.from({ length: height }, (_, y) => Array.from({ length: width }, (__, x) => value(x, y)));

/** What the undressed body shows at a preview pixel of the frame. The side view faces right. */
function readBody(sheetFile) {
  const { width, height, data } = loadPng(path.join(assets, 'characters', 'body-sheets', sheetFile));
  // Top left corner of the frame in each view, in sheet pixels.
  const frames = {
    front: { left: 208, top: 288 },
    back: { left: 208, top: 288 + height / 2 },
    side: { left: 208 + width / 2, top: 288 + height / 2 },
  };
  return (view, x, y) => {
    const { left, top } = frames[view];
    const at = ((top + y * SCALE) * width + left + x * SCALE) * 4;
    const [red, green, blue, alpha] = data.subarray(at, at + 4);
    const light = Math.max(red, green, blue);
    const saturation = (light - Math.min(red, green, blue)) / light;
    if (alpha < 128) return 'nothing';
    if (light < 150) return 'outline';
    return (saturation < 0.17 && light < 236) || (saturation < 0.33 && light < 186) ? 'grey' : 'skin';
  };
}

/** Spreads a map over the preview pixels of a frame. */
function spread({ row, column, map }, { width, height, middle } = FRAMES.body) {
  const symbols = grid(width, height, () => '.');
  map.forEach((line, i) => [...line].forEach((symbol, j) => {
    const left = (column + j) * CELL + (column + j > middle ? 1 : 0);
    const right = left + CELL + (column + j === middle ? 1 : 0);
    for (let y = (row + i) * CELL; y < (row + i + 1) * CELL; y += 1) symbols[y].fill(symbol, left, right);
  }));
  return symbols;
}

/** Colour of every preview pixel of a garment, or null where it is empty. Without a body it is drawn by itself, outlined all around. */
function paint({ colors, crisp = '', overClothes }, symbols, bodyAt = () => 'nothing', hemRow = null) {
  const body = new Map();
  const covered = (x, y) => (symbols[y]?.[x] ?? '.') !== '.';
  /** Whether the body is visible here and shows this. */
  const shows = (x, y, kind) => {
    if (covered(x, y)) return false;
    const key = `${x},${y}`;
    if (!body.has(key)) body.set(key, bodyAt(x, y));
    return body.get(key) === kind;
  };
  const near = (x, y, reach, test) => {
    const steps = Math.floor(reach);
    for (let v = -steps; v <= steps; v += 1) {
      for (let u = -steps; u <= steps; u += 1) if (Math.hypot(u, v) <= reach && test(x + u, y + v)) return true;
    }
    return false;
  };
  const filled = symbols.flatMap((line, y) => (line.some((symbol) => symbol !== '.') ? [y] : []));
  const top = filled[0];
  /** Everything below this belongs to the next garment. */
  const hem = hemRow === null ? filled[filled.length - 1] - CELL + 1 : hemRow * CELL;

  return symbols.map((line, y) => line.map((symbol, x) => {
    if (symbol !== '.') {
      const onEdge = (y >= hem && !covered(x, y + CELL))
        || near(x, y, OUTER_LINE, (u, v) => shows(u, v, 'nothing'))
        || near(x, y, SKIN_LINE, (u, v) => shows(u, v, 'skin'));
      return symbol === '#' || (onEdge && !crisp.includes(symbol)) ? OUTLINE : colors[symbol];
    }
    // Beside the garment, cover the rim of the grey clothes and the uneven outline of the body.
    if (overClothes || y < top || y >= hem || !near(x, y, TIDY_REACH, covered)) return null;
    // Grey next to skin is a shadow on the skin.
    const rim = shows(x, y, 'grey') && !near(x, y, SKIN_LINE, (u, v) => shows(u, v, 'skin'));
    return rim || shows(x, y, 'outline') ? OUTLINE : null;
  }));
}

/** Turns colours into an image. scale: image pixels per colour. */
function toImage(pixels, scale) {
  const image = { width: pixels[0].length * scale, height: pixels.length * scale };
  image.data = Buffer.alloc(image.width * image.height * 4);
  pixels.forEach((line, y) => line.forEach((color, x) => {
    if (!color) return;
    const value = parseInt(color.slice(1), 16);
    for (let v = 0; v < scale; v += 1) {
      for (let u = 0; u < scale; u += 1) {
        image.data.set([value >> 16, (value >> 8) & 255, value & 255, 255], ((y * scale + v) * image.width + x * scale + u) * 4);
      }
    }
  }));
  return image;
}

/** Saves the pictures of one item. pixels has the colours of the front, the side facing right, the back, and the button picture. */
function saveViews(folder, { front, side, back, icon }) {
  const save = (name, image) => savePng(path.join(assets, 'catalog', folder, `${name}.png`), image);
  save('front', toImage(front, SCALE));
  save('back', toImage(back, SCALE));
  save('right', toImage(side, SCALE));
  save('left', toImage(side.map((line) => [...line].reverse()), SCALE));
  const button = toSquare(icon);
  save('icon', toImage(button, Math.floor(ICON_SIZE / button.length)));
}

/** Cuts off the empty rim and centres the rest on a square. */
function toSquare(pixels) {
  const rows = pixels.flatMap((line, y) => (line.some(Boolean) ? [y] : []));
  const columns = pixels[0].flatMap((_, x) => (pixels.some((line) => line[x]) ? [x] : []));
  const width = columns[columns.length - 1] - columns[0] + 1;
  const height = rows[rows.length - 1] - rows[0] + 1;
  const side = Math.max(width, height) + 2;
  const left = columns[0] - Math.floor((side - width) / 2);
  const top = rows[0] - Math.floor((side - height) / 2);
  return grid(side, side, (x, y) => pixels[top + y]?.[left + x] ?? null);
}

/** The front of a garment that nobody wears, for the button picture. */
function takeOff(front, { lining, sleeves }) {
  const symbols = front.map((line) => (lining
    ? [...line.join('').replace(/(?<=[^.])\.+(?=[^.])/g, (gap) => lining.repeat(gap.length))]
    : line));
  if (sleeves === undefined) return symbols;
  // From the hem upwards, make every row as wide as the one below it, in the colour of its own edge.
  for (let y = symbols.length - 2; y >= sleeves * CELL; y -= 1) {
    const line = symbols[y];
    const first = line.findIndex((symbol) => symbol !== '.');
    const last = line.findLastIndex((symbol) => symbol !== '.');
    if (first < 0) continue;
    symbols[y] = line.map((symbol, x) => (symbol === '.' && symbols[y + 1][x] !== '.' ? line[x < first ? first : last] : symbol));
  }
  return symbols;
}

/**
 * Draws the pictures of every garment in the list. sheetFile is the body sheet of the character who wears them: outlines go
 * where a garment meets the background or bare skin there, so draw the clothes again if that sheet changes.
 *
 * A garment has a folder below assets/catalog/, colors, and a map for the front, the side (facing right; the left view is its
 * mirror image) and the back. In a map '.' is empty and '#' is the outline; row and column place it in the frame, counted in
 * characters. hem is the row of the bottom edge, if something hangs over it, such as a tie. A garment can also have:
 * - print: a finer map on the front, one preview pixel per character, placed with x and y
 * - crisp: symbols too thin to lose their rim to the outline
 * - overClothes: worn over other clothes, so everything beside it is left alone
 * - lining: the symbol that fills the opening for the body on the button picture, where nobody wears it
 * - sleeves: the last row of the sleeves. On the button picture the garment falls straight down from there, without arms beside it
 * - icon: a map of its own for the button picture
 */
export function drawClothes(sheetFile, garments) {
  const bodyAt = readBody(sheetFile);
  for (const garment of garments) {
    const on = (view, symbols) => paint(garment, symbols, (x, y) => bodyAt(view, x, y), garment[view].hem);
    const front = spread(garment.front);
    garment.print?.map.forEach((line, y) => [...line].forEach((symbol, x) => {
      if (symbol !== '.') front[garment.print.y + y][garment.print.x + x] = symbol;
    }));
    const { icon } = garment;
    saveViews(garment.folder, {
      front: on('front', front),
      side: on('side', spread(garment.side)),
      back: on('back', spread(garment.back)),
      icon: icon
        ? icon.map((line) => [...line].map((symbol) => (symbol === '#' ? OUTLINE : garment.colors[symbol] ?? null)))
        : paint(garment, takeOff(front, garment)),
    });
  }
}

/** Draws the pictures of every hat in the list. A hat has a folder, colors, and the three maps like a garment. It is outlined all around. */
export function drawHats(hats) {
  for (const hat of hats) {
    const [front, side, back] = [hat.front, hat.side, hat.back].map((view) => paint(hat, spread(view, FRAMES.head)));
    saveViews(hat.folder, { front, side, back, icon: front });
  }
}
