import { expect, test, type Page } from '@playwright/test';
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import villageData from '../../assets/world/village.json' with { type: 'json' };
import type { WorldMap } from '../../src/data/world';
import { closedAreas, isInside, isSolid, PLAYER_FOOT } from '../../src/game/ground';
import { button, openGame, reopenGame } from './characters';
import { CELL, enterWorld, hold, OFTEN, player, reach, worldReady, PHONE } from './walking';
import { leaveWardrobe, openClothes, TOP } from './wardrobe';

const [plot, village] = [plotData, villageData] as unknown as WorldMap[];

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
  await openGame(page);
});

test('every place of the village can be reached on foot from the road, and the other bank only over the bridge', () => {
  const places: Record<string, [number, number]> = {
    smithy: [24.3, 15.2], shop: [43.4, 15.4], well: [37.5, 26.2], barn: [54, 32], windmill: [57.4, 14.6], field: [24.5, 38], pen: [54.5, 37], orchard: [36.8, 40], 'other bank': [4, 29.6],
  };
  const arrive = village.arrivals.plot!;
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
  const places: Record<string, [number, number]> = { door: [41, 19.4], jetty: [50, 28.6], pond: [44.4, 29], gate: [41, 38], village: [41, 49.2], 'road to the city': [57.6, 40] };
  for (const [name, [x, y]] of Object.entries(places)) expect(first(x, y), name).toBe(true);
  expect(first(52.6, 32), 'in the pond').toBe(false);
  expect(first(64, 40), 'behind the barrier').toBe(false);
  expect(first(28, 18), 'the field at level 1').toBe(false);
  expect(second(28, 18), 'the field at level 2').toBe(true);
  expect([first(28, 13.4), second(28, 13.4)], 'in front of the shed').toEqual([false, true]);
  for (const [x, y] of [[14, 18], [20, 31], [54, 18]]) expect(second(x, y), `the land at ${x}, ${y} at level 2`).toBe(false);
  const arrive = plot.arrivals.village!;
  expect(isSolid(plot, ...arrive, PLAYER_FOOT) || plot.exits.some(({ box }) => isInside(box, ...arrive))).toBe(false);
});

test('the road leads to the village and back, and the land that is still closed says so', async ({ page }) => {
  await enterWorld(page);
  expect((await player(page)).map).toBe('plot');
  await hold(page, 'ArrowDown', ({ y }) => y > 24.6 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 26 * CELL);
  await page.keyboard.down('ArrowUp');
  await expect(page.getByText('Lahan ini masih penuh semak. Baca papannya buat buka kebun.')).toBeVisible();
  await expect.poll(async () => (await player(page)).walking).toBe(false);
  expect((await player(page)).y).toBeGreaterThan(23 * CELL);
  await page.keyboard.up('ArrowUp');
  await hold(page, 'ArrowDown', ({ y }) => y > 24.6 * CELL);
  await expect(page.getByText('Lahan ini masih penuh semak.')).toBeHidden();
  await hold(page, 'ArrowRight', ({ x }) => x > 40.7 * CELL);
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowUp', ({ map }) => map === 'plot');
  expect((await player(page)).y).toBeGreaterThan(45 * CELL);
});

test('the player walks in every direction with the arrows and with WASD, and stops when the key is let go', async ({ page }) => {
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
  await enterWorld(page);
  const { y: wall } = plot.houses[0];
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
  await enterWorld(page);
  await walk(page, 'ArrowDown', 90);
  const left = await walk(page, 'ArrowRight', 30);
  await button(page, 'Menu').click();
  await button(page, 'Menu awal').click();
  await button(page, 'Mulai Game').click();
  await worldReady(page);
  expect(await player(page)).toEqual(left);
  await button(page, 'Menu').click();
  await button(page, 'Menu awal').click();
  await button(page, 'Kustomisasi Karakter').click();
  await enterWorld(page);
  expect(await player(page)).toEqual(left);
});

test('the player wears what was chosen at the wardrobe, and the choice is saved', async ({ page }) => {
  const sweater: [number, number, number] = [65, 96, 158];
  await enterWorld(page);
  expect(await pixelsLike(page, sweater)).toBeLessThan(10);
  await openClothes(page, 'Baju');
  await page.getByRole('button', { name: 'Sweater 97' }).click();
  await leaveWardrobe(page);
  // Seen from the front, the sweater is larger.
  await hold(page, 'ArrowDown', ({ y }) => y > TOP + 400);
  await expect.poll(() => pixelsLike(page, sweater)).toBeGreaterThan(150);
  await reopenGame(page);
  await openClothes(page, 'Baju');
  await expect(page.getByRole('button', { name: 'Sweater 97' })).toHaveAttribute('aria-pressed', 'true');
});

test.describe('on a phone', () => {
  test.use(PHONE);

  test('the round arrows move the player, also when the finger slides to another arrow', async ({ page }) => {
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

test('the small round map moves with the player, on both maps', async ({ page }) => {
  await enterWorld(page);
  const map = page.locator('.mini-map');
  /** Where the player's mark is on the picture of the map, from 0 to 1, and how far the marks are from the middle of the ring, where 1 is its edge. */
  const read = () => map.evaluate((element) => {
    const [ring, picture] = [element, element.querySelector('img')!].map((part) => part.getBoundingClientRect());
    const middle = (part: Element) => {
      const { left, top, width, height } = part.getBoundingClientRect();
      return { x: left + width / 2, y: top + height / 2 };
    };
    const [center, player] = [element, element.querySelector('.mini-map-player')!].map(middle);
    const far = (point: { x: number; y: number }) => Math.hypot(point.x - center.x, point.y - center.y) / (ring.width / 2);
    return {
      place: [(player.x - picture.left) / picture.width, (player.y - picture.top) / picture.height],
      player: far(player),
      marks: [...element.querySelectorAll('.mini-map-mark')].map((mark) => far(middle(mark))),
      name: element.querySelector('figcaption')!.getBoundingClientRect().top,
      lowest: Math.max(...[...element.querySelectorAll('.mini-map-mark')].map((mark) => mark.getBoundingClientRect().bottom)),
    };
  });
  const agrees = async ({ width, height }: { width: number; height: number }) => {
    const { x, y } = await page.locator('.world-host').evaluate((host) => ({ x: Number(host.dataset.x), y: Number(host.dataset.y) }));
    const { place: [left, top], player, marks, name, lowest } = await read();
    expect(left).toBeCloseTo(x / width, 2);
    expect(top).toBeCloseTo(y / height, 2);
    expect(player).toBeLessThan(0.02);
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) expect(mark).toBeLessThan(0.95);
    expect(lowest).toBeLessThanOrEqual(name + 1);
  };
  await expect(map).toContainText('Rumah kamu');
  await agrees(plot);
  await hold(page, 'ArrowDown', ({ y }) => y > 25 * CELL);
  await agrees(plot);
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await expect(map).toContainText('Kampung');
  await agrees(village);
});

test('there is no touch pad on a computer', async ({ page }) => {
  await enterWorld(page);
  await expect(page.getByRole('group', { name: 'Tombol jalan' })).toBeHidden();
});

test('the player can zoom out twice and zoom in again, and finds the same view later', async ({ page }) => {
  await enterWorld(page);
  const host = page.locator('.world-host');
  const [out, closer] = [button(page, 'Zoom out'), button(page, 'Zoom in')];
  /** How many world pixels fit next to each other on the screen, compared with the usual view. */
  const canvasWidth = () => host.locator('canvas').evaluate((canvas) => (canvas as HTMLCanvasElement).width);
  const usual = await canvasWidth();
  await expect(host).toHaveAttribute('data-zoom', '1');
  await page.keyboard.press('-');
  await expect(host).toHaveAttribute('data-zoom', '0.8');
  expect(await canvasWidth()).toBe(Math.round(usual / 0.8));
  await page.mouse.move(400, 400);
  await page.mouse.wheel(0, 100);
  await expect(host).toHaveAttribute('data-zoom', '0.64');
  expect(await canvasWidth()).toBe(Math.round(usual / 0.64));
  await expect(out).toBeDisabled();
  await reopenGame(page);
  await enterWorld(page);
  await expect(host).toHaveAttribute('data-zoom', '0.64');
  for (const zoom of ['0.8', '1', '1.25', '1.6']) {
    await closer.click();
    await expect(host).toHaveAttribute('data-zoom', zoom);
  }
  await expect(closer).toBeDisabled();
  await page.mouse.move(400, 400);
  await page.mouse.wheel(0, 100);
  await expect(host).toHaveAttribute('data-zoom', '1.25');
});

test('on a very wide screen, zooming out ends where the map fills it', async ({ page }) => {
  await page.setViewportSize({ width: 2700, height: 700 });
  await enterWorld(page);
  const world = page.locator('.world-host');
  await page.keyboard.press('-');
  await expect(world).toHaveAttribute('data-zoom', '0.8');
  await expect(button(page, 'Zoom out')).toBeDisabled();
  await page.keyboard.press('-');
  await expect(world).toHaveAttribute('data-zoom', '0.8');
  await button(page, 'Zoom in').click();
  await expect(world).toHaveAttribute('data-zoom', '1');
});
