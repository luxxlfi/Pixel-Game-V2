// Draws the man's eyes into assets/characters/shared/eyes/: the front and both side views, without curled lashes.
// The woman's eyes are the files without "male-" in their name and are not touched.
// Run: node scripts/generate-male-eyes.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { savePng } from './png.mjs';

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'characters', 'shared', 'eyes');

// All eyes share one anchor in character-assets.json: 131x87 preview pixels,
// starting 65 left of the head's centre line and 32 below the top of the head.
const ANCHOR = { left: 65, top: 32, width: 131, height: 87 };
/** File pixels per preview pixel. */
const SCALE = 4;
/** Preview pixels per character in the maps below. */
const CELL = 2;
/** Preview pixels from the head's centre line to the first column of a map. */
const FRONT_START = -50;
const SIDE_START = 13;
/** First and last column of the iris in the front maps. */
const IRIS = [8, 16];

const shared = { '#': '#3c1912', s: '#d0a99c', y: '#f9e6dc', W: '#fdf6f3' };

// top: preview pixels from the top of the head to the first row.
// front: the eye on the left of the screen; the other eye is its mirror image.
// shine: drawn over the iris from the given row on. Light comes from one side, so it is the same in both eyes.
// side: facing the right edge of the screen; the left view is its mirror image.
const eyes = {
  calm: {
    top: 58,
    colors: { ...shared, '%': '#55251a', b: '#864230', c: '#ba6b4b' },
    front: [
      '..........########...',
      '.....#############...',
      '....#####......###...',
      '.....................',
      '.....................',
      '.....................',
      '......############...',
      '.....#############...',
      '.....#ss%%%%%%%%%##..',
      '.....#yy%%%%%%%%%y#..',
      '......yy%%%%%%%%%y...',
      '......yy%b%%%%%b%y...',
      '......yy%bb%%%bb%y...',
      '......yy%bcccccb%y...',
      '.......y%%ccccc%%....',
      '..........%%%%%......',
    ],
    shine: {
      row: 9,
      map: [
        '.WW......',
        '.WW......',
      ],
    },
    side: [
      '......########..',
      '...###########..',
      '..####..........',
      '................',
      '................',
      '................',
      '....##########..',
      '...############.',
      '...##ss%%%%%%##.',
      '....#yy%WW%%%#..',
      '....#yy%WW%%%...',
      '.....yy%%%%b%...',
      '.....yy%b%bb%...',
      '.....yy%bccb%...',
      '......y%%cc%....',
      '........%%%.....',
    ],
  },
  bright: {
    top: 55,
    colors: { ...shared, '%': '#502319', b: '#914a37', c: '#9d513d', o: '#f89c75' },
    front: [
      '.........#######.....',
      '.....#############...',
      '....#####......###...',
      '.....................',
      '.....................',
      '.....................',
      '........########.....',
      '......############...',
      '.....###s%%%%%####...',
      '.....##y%%%%%%%%%##..',
      '.....#yy%%%%%%%%%y#..',
      '......yy%%%%%%%%%y...',
      '......yy%%%%%%%%%y...',
      '......yy%b%%%%%b%y...',
      '......yy%bb%%%bb%y...',
      '......yy%bcccccb%y...',
      '.......y%booooob%....',
      '........%%ooooo%%....',
      '..........%%%%%......',
    ],
    shine: {
      row: 10,
      map: [
        '.WWW.....',
        '.WW......',
        '.WW......',
        '.........',
        '.....WW..',
        '.....WW..',
      ],
    },
    side: [
      '.....#######....',
      '...##########...',
      '..####....###...',
      '................',
      '................',
      '................',
      '.....#######....',
      '....#########...',
      '...###s%%%####..',
      '...##y%%%%%%##..',
      '....#yy%WW%%%#..',
      '.....yy%WW%%%...',
      '.....yy%WW%%%...',
      '.....yy%%%%b%...',
      '.....yy%b%Wb%...',
      '.....yy%bcWb%...',
      '......y%booc%...',
      '.......%%oo%....',
      '........%%%.....',
    ],
  },
  sparkle: {
    top: 55,
    colors: { ...shared, '%': '#522319', b: '#864633', c: '#994e39', o: '#f49973', '*': '#fff0cc', m: '#b98a68' },
    front: [
      '..........#######....',
      '......############...',
      '....######.....###...',
      '.....................',
      '.....................',
      '.....................',
      '........########.....',
      '......############...',
      '.....###s%%%%%####...',
      '.....##y%%%%%%%%%##..',
      '.....#yy%%%%%%%%%y#..',
      '......yy%%%%%%%%%y...',
      '......yy%%%%%%%%%y...',
      '......yy%b%%%%%b%y...',
      '......yy%bb%%%bb%y...',
      '......yy%bcccccb%y...',
      '.......y%booooob%....',
      '........%%ooooo%%....',
      '..........%%%%%......',
    ],
    shine: {
      row: 10,
      map: [
        '.WW..*...',
        '.W..m*m..',
        '...*****.',
        '....m*m..',
        '.....*...',
        '..W......',
      ],
    },
    side: [
      '......#######...',
      '....##########..',
      '..#####.....##..',
      '................',
      '................',
      '................',
      '.....#######....',
      '....#########...',
      '...###s%%%####..',
      '...##y%%%%%%##..',
      '....#yy%WW%%%#..',
      '.....yy%WW%%%...',
      '.....yy%%%*%%...',
      '.....yy%%%*%%...',
      '.....yy%b***%...',
      '.....yy%bc*b%...',
      '......y%Wo*c%...',
      '.......%%oo%....',
      '........%%%.....',
    ],
  },
  sleepy: {
    top: 64,
    colors: { ...shared, '#': '#3b1811', '%': '#4d2118', b: '#914936', c: '#a85843', o: '#df8965' },
    front: [
      '......############...',
      '....##############...',
      '.....................',
      '.....................',
      '.....................',
      '.....................',
      '.....................',
      '....###############..',
      '....###############..',
      '.....#ss%%%%%%%%%#...',
      '......yy%%%%%%%%%y...',
      '......yy%b%%%%%b%y...',
      '.......y%bcccccb%....',
      '........%%ooooo%%....',
      '..........%%%%%......',
    ],
    shine: {
      row: 10,
      map: [
        '.WWW.....',
      ],
    },
    side: [
      '....#########...',
      '..###########...',
      '................',
      '................',
      '................',
      '................',
      '................',
      '...############.',
      '...############.',
      '....#ss%%%%%%#..',
      '.....yy%WW%%%...',
      '.....yy%b%bb%...',
      '......y%bccb%...',
      '.......%%oo%....',
      '........%%%.....',
    ],
  },
};

/** Mirrors a cell's distance from the head's centre line, which runs through the middle of a preview pixel. */
const mirror = (offset) => -offset - CELL - 1;

/** Paints maps into one image: [map, distance from the centre line to the first column, first row, mirrored]. */
function draw(top, colors, layers) {
  const image = { width: ANCHOR.width * SCALE, height: ANCHOR.height * SCALE };
  image.data = Buffer.alloc(image.width * image.height * 4);
  for (const [map, start, firstRow, mirrored] of layers) {
    map.forEach((row, rowIndex) => [...row].forEach((symbol, column) => {
      if (symbol === '.') return;
      const color = parseInt(colors[symbol].slice(1), 16);
      const offset = start + column * CELL;
      // The scene places this odd-width image on a half pixel, so shift by half a preview pixel to sample cell centres.
      const left = ((mirrored ? mirror(offset) : offset) + ANCHOR.left + 0.5) * SCALE;
      const y = (top - ANCHOR.top + (firstRow + rowIndex) * CELL) * SCALE;
      for (let j = 0; j < CELL * SCALE; j += 1) {
        for (let i = 0; i < CELL * SCALE; i += 1) {
          image.data.set([color >> 16, (color >> 8) & 255, color & 255, 255], ((y + j) * image.width + left + i) * 4);
        }
      }
    }));
  }
  return image;
}

const leftIris = FRONT_START + IRIS[0] * CELL;
const rightIris = mirror(FRONT_START + IRIS[1] * CELL);
for (const [id, { top, colors, front, shine, side }] of Object.entries(eyes)) {
  savePng(path.join(outDir, `male-${id}.png`), draw(top, colors, [
    [front, FRONT_START, 0, false],
    [front, FRONT_START, 0, true],
    [shine.map, leftIris, shine.row, false],
    [shine.map, rightIris, shine.row, false],
  ]));
  savePng(path.join(outDir, `male-${id}-right.png`), draw(top, colors, [[side, SIDE_START, 0, false]]));
  savePng(path.join(outDir, `male-${id}-left.png`), draw(top, colors, [[side, SIDE_START, 0, true]]));
}
