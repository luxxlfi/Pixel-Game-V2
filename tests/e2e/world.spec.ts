import { expect, test, type Page } from '@playwright/test';
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import villageData from '../../assets/world/village.json' with { type: 'json' };
import type { WorldMap } from '../../src/data/world';
import { closedAreas, isInside, isSolid, PLAYER_FOOT } from '../../src/game/ground';
import { button, openCatalogue } from './characters';

const [plot, village] = [plotData, villageData] as unknown as WorldMap[];
const CELL = 48;
/** Drawing the village takes longer on a busy computer. */
const LOADING = { timeout: 45_000 };
/** The player walks on between two looks, so they have to be close together. */
const OFTEN = { intervals: [40] };

async function enterWorld(page: Page) {
  await button(page, 'Masuk dunia').click();
  await expect(page.locator('.world-host')).toHaveAttribute('data-ready', 'true', LOADING);
}

/** Where the player is, which way it looks, and whether it walks. */
const player = (page: Page) => page.locator('.world-host').evaluate((host) => {
  const { x, y, facing, walking } = (host as HTMLElement).dataset;
  return { map: (host as HTMLElement).dataset.map, x: Number(x), y: Number(y), facing, walking: walking === 'true' };
});

/** Holds a key until the player has walked this far, and lets go. Returns where the player stands then. */
async function walk(page: Page, key: string, distance: number) {
  const from = await player(page);
  await page.keyboard.down(key);
  await expect.poll(async () => { const { x, y } = await player(page); return Math.hypot(x - from.x, y - from.y); }, OFTEN).toBeGreaterThan(distance);
  await page.keyboard.up(key);
  await expect.poll(async () => (await player(page)).walking).toBe(false);
  return player(page);
}

/** Pixels in the middle of the screen, where the player is, that look like this colour. */
const pixelsLike = (page: Page, color: [number, number, number]) => page.locator('.world-host canvas').evaluate((element, [red, green, blue]) => {
  const canvas = element as HTMLCanvasElement;
  const [width, height] = [60, 116];
  const { data } = canvas.getContext('2d')!.getImageData(canvas.width / 2 - width / 2, canvas.height / 2 + 50 - height, width, height);
  let count = 0;
  for (let index = 0; index < data.length; index += 4) if (Math.abs(data[index] - red) + Math.abs(data[index + 1] - green) + Math.abs(data[index + 2] - blue) < 30) count += 1;
  return count;
}, color);

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => { throw error; });
  await page.goto('/');
});

/** Which places, in cells, the player can reach on foot from where it enters the map. */
function reach(map: WorldMap, closed: (x: number, y: number) => boolean = () => false, start = map.start) {
  const step = 4;
  const [columns, rows] = [map.width / step, map.height / step];
  const seen = new Uint8Array(columns * rows);
  const next = [[Math.round(start[0] / step), Math.round(start[1] / step)]];
  while (next.length) {
    const [column, row] = next.pop()!;
    if (column < 0 || row < 0 || column >= columns || row >= rows || seen[row * columns + column]) continue;
    const [x, y] = [column * step, row * step];
    if (isSolid(map, x, y, PLAYER_FOOT) || closed(x, y)) continue;
    seen[row * columns + column] = 1;
    next.push([column + 1, row], [column - 1, row], [column, row + 1], [column, row - 1]);
  }
  return (x: number, y: number) => [-2, -1, 0, 1, 2].some((down) => [-2, -1, 0, 1, 2].some((right) => seen[(Math.round((y * CELL) / step) + down) * columns + Math.round((x * CELL) / step) + right] === 1));
}

test('every place of the village can be reached on foot from the road, and the other bank only over the bridge', () => {
  const places: Record<string, [number, number]> = {
    cabin: [24.3, 15.2], cottage: [42, 15.4], well: [37.5, 26.2], barn: [54, 32], windmill: [57.4, 14.6], field: [24.5, 38], pen: [54.5, 37], orchard: [36.8, 40], 'other bank': [4, 29.6],
  };
  const [{ arrive }] = plot.exits;
  const everywhere = reach(village, undefined, arrive);
  expect(isSolid(village, ...arrive, PLAYER_FOOT)).toBe(false);
  expect(village.exits.some(({ box }) => isInside(box, ...arrive)), 'arrives beside the exit').toBe(false);
  for (const [name, [x, y]] of Object.entries(places)) expect(everywhere(x, y), name).toBe(true);
  expect(everywhere(8.8, 22), 'in the river').toBe(false);
  const bridge = village.bridge!;
  const withoutBridge = reach(village, (x, y) => Math.abs(x - bridge.x) < 4 && y > bridge.top && y < bridge.top + bridge.depth);
  expect(withoutBridge(4, 29.6), 'the other bank without the bridge').toBe(false);
  expect(withoutBridge(37.5, 26.2), 'the square without the bridge').toBe(true);
});

test('on the plot the house, the pond and the gate are open, and the rest waits for a higher level', () => {
  const closedAt = (level: number) => (x: number, y: number) => closedAreas(plot, level).some(({ box }) => isInside(box, x, y));
  const [first, second] = [reach(plot, closedAt(1)), reach(plot, closedAt(2))];
  const places: Record<string, [number, number]> = { door: [27, 14.4], jetty: [36, 23.6], pond: [30.4, 24], gate: [27, 33], village: [27, 44.4], 'road to the city': [43.6, 35] };
  for (const [name, [x, y]] of Object.entries(places)) expect(first(x, y), name).toBe(true);
  expect(first(38.6, 27), 'in the pond').toBe(false);
  expect(first(50, 35), 'behind the barrier').toBe(false);
  expect(first(14, 13), 'the field at level 1').toBe(false);
  expect(second(14, 13), 'the field at level 2').toBe(true);
  expect(second(40, 13), 'the other land at level 2').toBe(false);
  const [{ arrive }] = village.exits;
  expect(isSolid(plot, ...arrive, PLAYER_FOOT) || plot.exits.some(({ box }) => isInside(box, ...arrive))).toBe(false);
});

test('the road leads to the village and back, and the land that is still closed says so', async ({ page }) => {
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  expect((await player(page)).map).toBe('plot');
  const hold = async (key: string, done: (place: Awaited<ReturnType<typeof player>>) => boolean) => {
    await page.keyboard.down(key);
    await expect.poll(async () => done(await player(page)), { ...OFTEN, timeout: 40_000 }).toBe(true);
    await page.keyboard.up(key);
  };
  await hold('ArrowDown', ({ y }) => y > 19.6 * CELL);
  await hold('ArrowLeft', ({ x }) => x < 18 * CELL);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByText('Lahan ini masih penuh semak. Terbuka di level 2.')).toBeVisible();
  await expect.poll(async () => (await player(page)).walking).toBe(false);
  expect((await player(page)).y).toBeGreaterThan(18 * CELL);
  await page.keyboard.up('ArrowUp');
  await hold('ArrowDown', ({ y }) => y > 19.6 * CELL);
  await expect(page.getByText('Lahan ini masih penuh semak.')).toBeHidden();
  await hold('ArrowRight', ({ x }) => x > 26.7 * CELL);
  await hold('ArrowDown', ({ map }) => map === 'village');
  await hold('ArrowUp', ({ map }) => map === 'plot');
  expect((await player(page)).y).toBeGreaterThan(40 * CELL);
});

test('the player walks in every direction with the arrows and with WASD, and stops when the key is let go', async ({ page }) => {
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  await expect(page.getByText('Jalan pakai tombol panah atau WASD.')).toBeVisible();
  // Away from the lantern next to the door, where there is room on all sides.
  await walk(page, 'ArrowDown', 125);
  for (const [down, right, up, left] of [['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'], ['KeyS', 'KeyD', 'KeyW', 'KeyA']]) {
    for (const [key, facing, x, y] of [[down, 'front', 0, 1], [right, 'right', 1, 0], [up, 'back', 0, -1], [left, 'left', -1, 0]] as const) {
      const before = await player(page);
      const after = await walk(page, key, 40);
      expect(after.facing, key).toBe(facing);
      expect(Math.sign(Math.round((after.x - before.x) / 20)), `${key} sideways`).toBe(x);
      expect(Math.sign(Math.round((after.y - before.y) / 20)), `${key} up and down`).toBe(y);
    }
  }
  await expect(page.getByText('Jalan pakai tombol panah atau WASD.')).toBeHidden();
});

test('the cabin stops the player, who keeps standing in front of the door', async ({ page }) => {
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  const [, , wall] = plot.things.find(([name]) => name === 'cabin')!;
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => { const { facing, walking } = await player(page); return `${facing} ${walking}`; }).toBe('back false');
  const stopped = await player(page);
  expect(stopped.y).toBeGreaterThan(wall);
  expect(stopped.y).toBeLessThan(wall + CELL / 2);
  await page.waitForTimeout(400);
  expect(await player(page)).toEqual(stopped);
  await page.keyboard.up('ArrowUp');
});

test('the player comes back to the place where it left the village', async ({ page }) => {
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  await walk(page, 'ArrowDown', 90);
  const left = await walk(page, 'ArrowRight', 30);
  await button(page, 'Kembali').click();
  await expect(page.getByRole('navigation', { name: 'Kategori' })).toBeVisible();
  await enterWorld(page);
  expect(await player(page)).toEqual(left);
});

test('the player wears what was chosen in the catalogue, and the choice is saved', async ({ page }) => {
  const sweater: [number, number, number] = [65, 96, 158];
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  expect(await pixelsLike(page, sweater)).toBeLessThan(10);
  await button(page, 'Kembali').click();
  await openCatalogue(page, 'Baju');
  await page.getByRole('button', { name: 'Sweater 97' }).click();
  await enterWorld(page);
  await expect.poll(() => pixelsLike(page, sweater)).toBeGreaterThan(150);
  await page.reload();
  await openCatalogue(page, 'Baju');
  await expect(page.getByRole('button', { name: 'Sweater 97' })).toHaveAttribute('aria-pressed', 'true');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the round arrows move the player, also when the finger slides to another arrow', async ({ page }) => {
    await openCatalogue(page, 'Baju');
    await enterWorld(page);
    await expect(page.getByText('Tahan tombol panah buat jalan.')).toBeVisible();
    const pad = (await page.getByRole('group', { name: 'Tombol jalan' }).boundingBox())!;
    const [x, y] = [pad.x + pad.width / 2, pad.y + pad.height / 2];
    const start = await player(page);
    await page.mouse.move(x, y + 54);
    await page.mouse.down();
    await expect.poll(async () => (await player(page)).y - start.y, OFTEN).toBeGreaterThan(60);
    await page.mouse.move(x + 54, y);
    await expect.poll(async () => (await player(page)).x - start.x, OFTEN).toBeGreaterThan(30);
    expect((await player(page)).facing).toBe('right');
    await page.mouse.up();
    await expect.poll(async () => (await player(page)).walking).toBe(false);
  });
});

test('there is no touch pad on a computer', async ({ page }) => {
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  await expect(page.getByRole('group', { name: 'Tombol jalan' })).toBeHidden();
});
