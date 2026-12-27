// Draws the mouths into assets/characters/shared/mouth/: the front of the three line mouths and the side views of all four.
// open.png, the front of the open mouth, is separate artwork and is not touched.
// Run: node scripts/generate-mouths.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { savePng } from './png.mjs';

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'characters', 'shared', 'mouth');

/** File pixels per character in the maps below; the game shows each character as 2x2 preview pixels. */
const CELL = 8;

// The outline, inside and tongue colours of open.png.
const colors = { '#': '#301613', r: '#c36160', t: '#fb9d97' };

// Each map fills the mouth's rectangle in character-assets.json: "anchor" for the front, "directionalAnchors" for the sides.
// side: facing the right edge of the screen; the left view is its mirror image.
const mouths = {
  smile: {
    front: [
      '#..........#',
      '.##......##.',
      '...######...',
    ],
    side: [
      '........',
      '........',
      '........',
      '.#......',
      '..##....',
      '....###.',
      '........',
    ],
  },
  neutral: {
    front: [
      '............',
      '..########..',
      '............',
    ],
    side: [
      '........',
      '........',
      '........',
      '........',
      '..#####.',
      '........',
      '........',
    ],
  },
  open: {
    side: [
      '.#######',
      '##rrrrr#',
      '.#rrrrr#',
      '.#rrttt#',
      '..#tttt#',
      '..##tt#.',
      '...###..',
    ],
  },
  frown: {
    front: [
      '...######...',
      '..#......#..',
      '.#........#.',
    ],
    side: [
      '........',
      '........',
      '........',
      '....###.',
      '...#....',
      '..#.....',
      '........',
    ],
  },
};

function draw(map, mirrored = false) {
  const image = { width: map[0].length * CELL, height: map.length * CELL };
  image.data = Buffer.alloc(image.width * image.height * 4);
  map.forEach((row, rowIndex) => [...row].forEach((symbol, column) => {
    if (symbol === '.') return;
    const color = parseInt(colors[symbol].slice(1), 16);
    const left = (mirrored ? row.length - 1 - column : column) * CELL;
    for (let y = rowIndex * CELL; y < (rowIndex + 1) * CELL; y += 1) {
      for (let x = left; x < left + CELL; x += 1) {
        image.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], (y * image.width + x) * 4);
      }
    }
  }));
  return image;
}

for (const [id, { front, side }] of Object.entries(mouths)) {
  if (front) savePng(path.join(outDir, `${id}.png`), draw(front));
  savePng(path.join(outDir, `${id}-right.png`), draw(side));
  savePng(path.join(outDir, `${id}-left.png`), draw(side, true));
}
