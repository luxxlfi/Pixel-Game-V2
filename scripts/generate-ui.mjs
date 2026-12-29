// Draws the frames, ribbons, and buttons of the panels in the world into assets/ui/panels/.
// One pixel here is shown as two on the page. Everything but the coin, the bag, and the badge of the level is stretched by border-image in src/styles.css:
// the corners stay as they are, and the edges and the middle grow.
// Run: node scripts/generate-ui.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { savePng } from './png.mjs';

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'ui', 'panels');
const LINE = '#2a140b';
const GOLD = ['#6d3f12', '#a86c1f', '#d49a35', '#f3c95f', '#fdeaa6'];

function createImage(width, height) {
  const data = Buffer.alloc(width * height * 4);
  const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;
  const has = (x, y) => inside(x, y) && data[(y * width + x) * 4 + 3] > 0;
  const set = (x, y, hex) => {
    if (!inside(x, y) || !hex) return;
    const value = parseInt(hex.slice(1), 16);
    data.set([value >> 16, (value >> 8) & 255, value & 255, 255], (y * width + x) * 4);
  };
  return { width, height, data, has, set };
}
const save = (name, { width, height, data }) => savePng(path.join(outDir, `${name}.png`), { width, height, data }, { small: true });

/**
 * A box of rings, from the outside in: each is a colour, or [upper and left side, lower and right side]. cut: how many pixels the
 * corners lose. paint(x, y) colours the middle.
 */
function drawBox(image, [left, top, width, height], rings, cut, paint) {
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [sideX, sideY] = [Math.min(x, width - 1 - x), Math.min(y, height - 1 - y)];
      // Slanted corners: the ring that a pixel belongs to also counts the way from the slant.
      const ring = Math.min(sideX, sideY, sideX + sideY - cut);
      if (ring < 0) continue;
      const color = rings[ring] ?? paint(x, y);
      const lower = height - 1 - y === sideY && sideY < sideX ? true : width - 1 - x === sideX && sideX <= sideY;
      image.set(left + x, top + y, Array.isArray(color) ? color[lower ? 1 : 0] : color);
    }
  }
}

function box(name, size, rings, cut, paint) {
  const image = createImage(size, size);
  drawBox(image, [0, 0, size, size], rings, cut, typeof paint === 'function' ? paint : () => paint);
  save(name, image);
}

/** The big sheet of parchment: a wooden edge, and gold in the corners that sticks out a little. */
function drawPanel() {
  const size = 48;
  const image = createImage(size, size);
  drawBox(image, [3, 3, size - 6, size - 6], [LINE, ['#b9793a', '#8a5326'], ['#8a5326', '#6b3c1b'], '#4a2614', '#d9b27c', '#ead0a0'], 2, () => '#f3ddb4');
  const discs = [[10.5, 4.5, 4], [4.5, 10.5, 4], [6.5, 6.5, 3.6]];
  const covers = (x, y) => discs.some(([cx, cy, r]) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r);
  const beside = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => covers(x + dx, y + dy));
  const knobs = [[10, 4], [4, 10]];
  for (let y = 0; y < 17; y += 1) {
    for (let x = 0; x < 17; x += 1) {
      let color = null;
      if (covers(x, y)) {
        const [away, near] = knobs.map(([kx, ky]) => Math.hypot(x - kx, y - ky)).sort((a, b) => b - a);
        color = away < 0 || near < 0.5 ? GOLD[4] : near < 1.5 ? GOLD[3] : near < 2.4 ? GOLD[0] : x + y < 13 ? GOLD[2] : GOLD[1];
      } else if (beside(x, y)) color = LINE;
      if (!color) continue;
      for (const [px, py] of [[x, y], [size - 1 - x, y], [x, size - 1 - y], [size - 1 - x, size - 1 - y]]) image.set(px, py, color);
    }
  }
  save('panel', image);
}

/** The ring around the small map, as wide as size, with nothing in the middle. Each ring is a colour, or [upper left, lower right]. */
function drawRing(name, size, rings) {
  const image = createImage(size, size);
  const middle = (size - 1) / 2;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const ring = Math.floor(size / 2 - Math.hypot(x - middle, y - middle));
      const color = ring < 0 ? null : rings[ring];
      image.set(x, y, Array.isArray(color) ? color[x + y < size ? 0 : 1] : color);
    }
  }
  save(name, image);
}

/** A ribbon for the title. colors: edge, dark, main, light. */
function drawRibbon(name, [edge, dark, main, light]) {
  const image = createImage(44, 26);
  const mirror = (x, y, hex) => {
    image.set(x, y, hex);
    image.set(43 - x, y, hex);
  };
  // The ends hang behind the band and have a notch.
  for (let y = 5; y < 26; y += 1) {
    const notch = Math.max(0, 6 - Math.abs(y - 15) * 0.75);
    for (let x = 0; x < 16; x += 1) {
      if (x < Math.floor(notch)) continue;
      const rim = y === 5 || y === 25 || x < Math.floor(notch) + 1;
      mirror(x, y, rim ? LINE : y === 6 ? main : x > 9 ? edge : dark);
    }
  }
  for (let y = 0; y < 22; y += 1) {
    for (let x = 10; x < 22; x += 1) {
      const rim = y === 0 || y === 21 || x === 10;
      mirror(x, y, rim ? LINE : y === 1 || x === 11 ? light : y === 20 ? edge : y >= 18 ? dark : main);
    }
  }
  save(`ribbon-${name}`, image);
}

/** A frame around an item, made of four bars and four corner pieces. shades: line, dark, main, light. */
function drawFrame(name, [line, dark, main, light], [fillDark, fill], grain) {
  const size = 34;
  const image = createImage(size, size);
  const cut = 4;
  drawBox(image, [0, 0, size, size], [line, [light, main], [main, dark], [dark, dark], line, fillDark], cut, () => fill);
  // Corner pieces lie on top of the bars.
  const corner = 9;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const [sideX, sideY] = [Math.min(x, size - 1 - x), Math.min(y, size - 1 - y)];
      const ring = Math.min(sideX, sideY, sideX + sideY - cut);
      if (ring < 1 || ring > 3) continue;
      const along = Math.max(sideX, sideY);
      if (along === corner) image.set(x, y, line);
      else if (along < corner && ring === 1) image.set(x, y, light);
      else if (along < corner) image.set(x, y, ring === 2 ? main : dark);
      else if (grain && (along * 7 + ring * 3 + (sideX < sideY ? x : y)) % 11 === 0) image.set(x, y, dark);
    }
  }
  save(name, image);
}

/** Small pictures as rows of letters. */
function drawRows(name, rows, colors) {
  const image = createImage(rows[0].length, rows.length);
  rows.forEach((row, y) => {
    if (row.length !== image.width) throw new Error(`${name}: row ${y} has ${row.length} letters instead of ${image.width}.`);
    [...row].forEach((letter, x) => image.set(x, y, colors[letter]));
  });
  save(name, image);
}

drawPanel();
drawRibbon('cream', ['#a87a48', '#cfa269', '#f0d5a4', '#fdf0d0']);
drawRibbon('purple', ['#38195a', '#52287c', '#7440a4', '#a673d2']);
drawRibbon('green', ['#23451a', '#356324', '#4f8a33', '#83ba57']);
drawRibbon('blue', ['#1a3357', '#27497a', '#3a69a4', '#6f9fd4']);
drawFrame('frame-wood', [LINE, '#5b3018', '#8c5229', '#b9793d'], ['#a87c4c', '#cfa775'], true);
drawFrame('frame-gold', ['#4b2408', '#b36a12', '#efa725', '#ffe184'], ['#d3a860', '#f7e2ae'], false);
box('box', 20, [LINE, ['#b9793a', '#8a5326'], '#5b3018', '#e3c18d'], 2, '#f6e4c1');
box('slot', 16, ['#80592f', ['#a9804f', '#dcb985']], 2, '#cba26f');
box('slot-chosen', 16, ['#4b2408', ['#ffe184', '#efa725'], ['#efa725', '#d08a1c']], 2, '#f3dba3');
box('row', 16, ['#c39a63', '#fbefd5'], 2, '#f7e7c8');
box('dark', 20, ['#1d0e07', ['#a86c1f', '#7a4a16'], '#2a1810'], 2, '#3a2417');
const RING = ['#1d0e07', ['#e2b04a', '#a86c1f'], ['#a86c1f', '#7a4a16'], '#5b3018', '#1d0e07'];
drawRing('ring', 88, RING);
drawRing('ring-small', 64, RING);
box('button-green', 20, [LINE, ['#a7d066', '#3c6a1f'], ['#6fa23c', '#46762a']], 2, (x, y) => (y < 9 ? '#619437' : '#548530'));
box('button-wood', 20, [LINE, ['#c58c50', '#5b3018'], ['#94602f', '#6e4220']], 2, (x, y) => (y < 9 ? '#875429' : '#7a4a24'));
// The badge with the level of the player. The number is text on the page.
box('level', 24, [LINE, ['#ffe184', '#b36a12'], ['#efa725', '#a86c1f'], '#1a3357'], 7, (x, y) => (y < 11 ? '#3f76b3' : '#335f97'));
drawRows('coin', [
  '....KKKKKK....', '..KKHHHHLLKK..', '.KHHLLLLLLMMK.', '.KHLLDDDDLLMK.', 'KHLLDLLLLMLLMK', 'KHLDLLHHLLMLMK', 'KHLDLHLLMLMLMK',
  'KHLDLHLLMLMLMK', 'KLLDLLMMLLMLMK', 'KLLLMLLLLMLLMK', '.KLLLMMMMLLMK.', '.KLMLLLLLLMMK.', '..KKMMMMMMKK..', '....KKKKKK....',
], { K: '#4b2408', H: '#fff0b0', L: '#f9ca4b', M: '#d08a1c', D: '#a8640f' });
drawRows('bag', [
  '........KKKKKK........', '.......KLLLLLLK.......', '......KLKKKKKKLK......', '......KMK....KMK......', '....KKKKKKKKKKKKKK....', '...KHHHHLLLLLLLMMMK...',
  '..KHHLLLLLLLLLLLMMMK..', '..KHLLLLLLLLLLLLMMMK..', '..KHLLLLLLLLLLLLMMDK..', '..KLLLLLLLLLLLLMMMDK..', '..KLLLLLLKKKKLLMMMDK..', '..KDMLLLLKGGKLLMMDDK..',
  '..KKDDDDDKYGKDDDDDKK..', '.KMKKKKKKKGGKKKKKKKDK.', 'KLMKHLLLLKKKKLLLMMKMDK', 'KLMKHLLLLLLLLLLMMMKMDK', 'KLMKLKKKKKKKKKKKKMKMDK', 'KLMKLKHLLLLLLLLMKMKMDK',
  'KLMKLKLLLKGGKLMMKMKMDK', 'KLDKLKLLLKYGKMMMKDKMDK', 'KMDKLKLLMMKKMMMDKDKDDK', '.KKKMKMMMMMMMDDDKDKKK.', '...KDKKKKKKKKKKKKDK...', '...KDDDDDDDDDDDDDDK...', '....KKKKKKKKKKKKKK....',
], { K: LINE, H: '#d99a58', L: '#b4713a', M: '#8f5429', D: '#643618', G: '#e2a93b', Y: '#fbe08a' });
// The start menu: its pixels are shown larger, and the corners are cut deeper.
box('button-yellow', 16, ['#2b1247', ['#ffe682', '#b5530f'], ['#ffcf45', '#e27f10']], 3, '#fdb515');
box('button-navy', 16, ['#191946', ['#8b9ace', '#2b3566'], ['#50659a', '#37457a']], 3, '#44588b');
drawRows('rays', [
  '.KK........', 'KWWK.......', 'KWWWK......', '.KWWWK.....', '..KWWK.....', '...KK......', '...........', '.KKKKKKKK..', 'KWWWWWWWWK.', 'KOOOOOOOOK.',
  '.KKKKKKKK..', '...........', '...KK......', '..KWWK.....', '.KWWWK.....', 'KWWWK......', 'KWWK.......', '.KK........',
], { K: '#5a2a12', W: '#fff8ea', O: '#f4a62a' });
