// Draws the side views of the woman's eyes into assets/characters/shared/eyes/. The man's eyes are in generate-male-eyes.mjs.
// Run: node scripts/generate-side-eyes.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { savePng } from './png.mjs';

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'characters', 'shared', 'eyes');

// The files share the anchor of the front eyes in character-assets.json: 131x87 preview pixels,
// starting 65 left of the head's centre line and 32 below the top of the head.
const ANCHOR = { left: 65, top: 32, width: 131, height: 87 };
/** File pixels per preview pixel. */
const SCALE = 4;
/** Preview pixels per character in the maps below. */
const CELL = 2;
/** Preview pixels from the head's centre line to the first column. */
const START = 11;

// Eyes facing the right edge of the screen; the left view is their mirror image.
// top: preview pixels from the top of the head to the first row, matching the front view.
const eyes = {
  calm: {
    top: 61,
    colors: { '#': '#3c1912', '%': '#55251a', b: '#864230', c: '#ba6b4b', s: '#d0a99c', y: '#f9e6dc', W: '#fdf4f0' },
    map: [
      '..........#####....',
      '.......####...###..',
      '.....###........##.',
      '.....#.............',
      '...................',
      '........######.....',
      '..#...##########...',
      '...#############...',
      '....#############..',
      '.######ssss%WW%%##.',
      '...####ssyy%WW%%.#.',
      '...####yyyy%%%%%...',
      '....###yyyy%b%%%...',
      '....###yyyy%bb%%...',
      '.....##yyyy%bbb%...',
      '.....#%yyyy%bcb%...',
      '......%yyyy%ccb%...',
      '.......%yyyy%cc%...',
      '........%%..%%%....',
    ],
  },
  bright: {
    top: 55,
    colors: { '#': '#3c1912', '%': '#502319', b: '#914a37', c: '#9d513d', o: '#f89c75', s: '#cda496', y: '#f9e6dc', W: '#fdf6f3' },
    map: [
      '...........####.....',
      '.........########...',
      '.......####...###...',
      '......##........##..',
      '......##............',
      '....................',
      '.........#####......',
      '.......#########....',
      '.....############...',
      '..##.#############..',
      '..###########%%####.',
      '....####sss%%%%%.##.',
      '.######sss%WW%%%..#.',
      '..#####ssy%WW%%%....',
      '...####yyy%WW%%%....',
      '....###yyy%%%%%%....',
      '.....##yyy%bc%%%....',
      '......#yyy%ccWW%....',
      '......#yyy%ccWW%....',
      '.......%yyy%ooc%....',
      '.......%%yy%ooo%....',
      '.........%%.%%%.....',
    ],
  },
  sparkle: {
    top: 54,
    colors: { '#': '#3c1912', '%': '#522319', b: '#864633', c: '#994e39', o: '#f49973', s: '#cfa799', y: '#fae8dc', W: '#fcf6f3', '*': '#fff0cc' },
    map: [
      '.........#####......',
      '.......##.....##....',
      '.....##........##...',
      '.....##.............',
      '....................',
      '....................',
      '........#####.......',
      '......#########.....',
      '..#..############...',
      '..################..',
      '....####sss%%%%.###.',
      '...#####ss%WW%%%.##.',
      '.######sss%WW%%%..#.',
      '..#####ssy%%%*%%....',
      '...####yyy%%%*%%....',
      '....###yyy%%***%....',
      '.....##yyy%bb*b%....',
      '.....##yyy%cc*c%....',
      '......#yyy%cccW%....',
      '......%yyy%coob%....',
      '.......%yyy%ooo%....',
      '........%%..%%%.....',
    ],
  },
  sleepy: {
    top: 62,
    colors: { '#': '#3b1811', '%': '#4d2118', b: '#914936', c: '#a85843', o: '#df8965', s: '#cea79a', y: '#f9e7dc', W: '#fdf7f4' },
    map: [
      '.........######....',
      '.....#####....##...',
      '.....##............',
      '...................',
      '...................',
      '...................',
      '...................',
      '...................',
      '..##...............',
      '...##############..',
      '....##############.',
      '.#################.',
      '...####sss%%####...',
      '....##yyyy%WW%%....',
      '.....#yyyy%cb%%....',
      '......%yyy%coc%....',
      '.......%yy%ooo%....',
      '.........%.%%%.....',
    ],
  },
};

function draw({ top, colors, map }, mirrored) {
  const image = { width: ANCHOR.width * SCALE, height: ANCHOR.height * SCALE };
  image.data = Buffer.alloc(image.width * image.height * 4);
  map.forEach((row, rowIndex) => [...row].forEach((symbol, column) => {
    if (symbol === '.') return;
    const color = parseInt(colors[symbol].slice(1), 16);
    const offset = START + column * CELL;
    // The scene places this odd-width image on a half pixel, so shift by half a preview pixel to sample cell centres.
    const left = ((mirrored ? -offset - CELL - 1 : offset) + ANCHOR.left + 0.5) * SCALE;
    const y = (top - ANCHOR.top + rowIndex * CELL) * SCALE;
    for (let j = 0; j < CELL * SCALE; j += 1) {
      for (let i = 0; i < CELL * SCALE; i += 1) {
        image.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], ((y + j) * image.width + left + i) * 4);
      }
    }
  }));
  return image;
}

for (const [id, eye] of Object.entries(eyes)) {
  savePng(path.join(outDir, `${id}-right.png`), draw(eye, false));
  savePng(path.join(outDir, `${id}-left.png`), draw(eye, true));
}
