import { expect, test, type Page } from '@playwright/test';
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import wideData from '../../assets/world/plot-2.json' with { type: 'json' };
import { startOf } from '../../src/data/level';
import type { WorldMap } from '../../src/data/world';
import { closedAreas, isInside, isSolid, PLAYER_FOOT } from '../../src/game/ground';
import { openGame, reopenGame } from './characters';
import { CELL, enterWith, enterWorld, hold, player, reach, saved, slot } from './walking';

const [plot, wide] = [plotData, wideData] as unknown as WorldMap[];
const owner = (more: object) => ({ schemaVersion: 7, coins: 0, level: 1, house: 1, farm: {}, bag: [], bar: [], chest: [], chest2: [], rack: [], hand: null, ...more });
/** How far the player can be from the door when the button to open it shows. */
const farthest = ({ houses: [house], actions }: WorldMap) => {
  const [left, top, width, height] = actions.find(({ kind }) => kind === 'door')!.box;
  const [x, y] = [house.door[0] + house.door[2] / 2, house.door[1] + house.door[3]];
  return Math.max(...[left, left + width].flatMap((u) => [top, top + height].map((v) => Math.hypot(u - x, v - y))));
};
const near = ([x, y]: [number, number]) => ({ x: expect.closeTo(x, -1), y: expect.closeTo(y, -1) });
/** From the front of the stone house up the stairs, to the chests. */
async function goToChests(page: Page) {
  const { x, y } = wide.houses[0];
  await page.getByRole('button', { name: 'Buka pintu' }).click();
  await hold(page, 'ArrowUp', (place) => place.y < y - 190);
  await hold(page, 'ArrowRight', (place) => place.x > x + 116);
  await hold(page, 'ArrowUp', (place) => place.y < y - 403);
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => { throw error; });
  await openGame(page);
});

test('on the wide plot everything can be reached on foot, the gardens are the same, and the walls of the house are closed', () => {
  const openAt = (level: number) => reach(wide, (x, y) => closedAreas(wide, level).some(({ box }) => isInside(box, x, y)));
  const [open, later] = [openAt(1), openAt(2)];
  // The way to the shed leads through the first garden.
  const inShed = (left: number) => left < wide.houses[0].x - 9 * CELL;
  for (const { kind, tier, box: [left, top, width, height] } of wide.actions) {
    const spots = [0.2, 0.5, 0.8].flatMap((u) => [0.2, 0.5, 0.8].map((v) => (kind === 'shed' || (kind === 'door' && inShed(left)) ? later : open)((left + width * u) / CELL, (top + height * v) / CELL)));
    expect(spots.some(Boolean), `${kind} ${tier ?? ''}`).toBe(true);
  }
  const places: Record<string, [number, number]> = { jetty: [58, 28.6], gate: [44, 38], village: [44, 49.2], 'road to the city': [65.6, 40], kitchen: [41, 13], bedroom: [46, 9.9], 'right of the house': [54, 16], 'left of the house': [34, 16] };
  for (const [name, [x, y]] of Object.entries(places)) expect(open(x, y), name).toBe(true);
  for (const [name, [x, y]] of Object.entries({ pond: [60.6, 32], 'in the wall at the back': [44, 6.5], 'behind the barrier': [72, 40] })) expect(open(x, y), name).toBe(false);
  const arrive = wide.arrivals.village!;
  expect(isSolid(wide, ...arrive, PLAYER_FOOT) || wide.exits.some(({ box }) => isInside(box, ...arrive))).toBe(false);
  expect(wide.actions.some(({ kind }) => kind === 'house'), 'the sign that sells the house').toBe(false);
  // The land of the gardens is as free as on the first plot, and the beds lie on the same spots of it.
  const [before, after] = [reach(plot), reach(wide)];
  plot.areas.forEach(({ box: [left, top, width, height], level }, index) => {
    const [right, down] = [wide.areas[index].box[0] - left, wide.areas[index].box[1] - top];
    expect(wide.areas[index]).toMatchObject({ level, box: [left + right, top + down, width, height] });
    if (plot.gardens[index]) expect(wide.gardens[index]).toEqual([plot.gardens[index][0] + right, plot.gardens[index][1] + down]);
    for (let x = left + 24; x < left + width; x += 24) for (let y = top + 24; y < top + height; y += 24) expect(after((x + right) / CELL, (y + down) / CELL), `${x}, ${y} on land ${index + 1}`).toBe(before(x / CELL, y / CELL));
  });
});

test('the door stays open for whoever opens it, from every spot', () => {
  for (const map of [plot, wide]) expect(farthest(map)).toBeLessThan(110);
});

test('the sign in front of the house sells the stone house, and the plot gets wider', async ({ page }) => {
  const farm = { '1:0,0': { crop: 'corn', step: 1, wet: null } };
  await enterWith(page, owner({ coins: 10_400, xp: startOf(8), level: 2, farm, bag: [{ id: 'koi', count: 3 }], chest: [{ id: 'nila', count: 2 }] }));
  await hold(page, 'ArrowDown', ({ y }) => y > 24 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 43.6 * CELL);
  await page.getByRole('button', { name: 'Baca papan' }).click();
  const sign = page.getByRole('dialog', { name: 'Rumah Batu' });
  await sign.getByRole('button', { name: 'Upgrade rumah' }).click();
  await expect(sign).toBeHidden();
  await expect(page.getByText('Rumah kamu naik ke level 2!')).toBeVisible();
  await expect.poll(() => player(page)).toMatchObject({ map: 'plot', facing: 'back', ...near(wide.start) });
  expect(await saved(page)).toMatchObject({ coins: 400, house: 2, level: 2, farm });
  await goToChests(page);
  await page.getByRole('button', { name: 'Buka kotak' }).click();
  await expect(slot(page, 'chest', 0)).toHaveAttribute('data-item', 'nila');
  // From the bag into the second chest, and from there straight into the first one.
  await page.getByRole('button', { name: 'Kotak 2 0/20' }).click();
  await slot(page, 'bag', 0).click();
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await expect(slot(page, 'chest2', 0)).toHaveAttribute('data-item', 'koi');
  expect((await saved(page)).chest2[0]).toEqual({ id: 'koi', count: 3 });
  await slot(page, 'chest2', 0).click();
  await page.getByRole('button', { name: 'Kotak 1 1/20' }).click();
  await slot(page, 'chest', 7).click();
  expect(await saved(page)).toMatchObject({ chest2: Array(20).fill(null), bag: Array(12).fill(null) });
  expect((await saved(page)).chest[7]).toEqual({ id: 'koi', count: 3 });
});

test('without the coins the house stays as it is, and there is one chest', async ({ page }) => {
  await enterWith(page, owner({ coins: 9999, xp: startOf(8) }));
  await hold(page, 'ArrowDown', ({ y }) => y > 24 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 43.6 * CELL);
  await page.getByRole('button', { name: 'Baca papan' }).click();
  await expect(page.getByRole('button', { name: 'Upgrade rumah' })).toBeDisabled();
  await expect(page.getByText('kurang 1 lagi.')).toBeVisible();
});

test('with the coins, but below level 8, the house stays as it is', async ({ page }) => {
  await enterWith(page, owner({ coins: 12_000, xp: startOf(8) - 1 }));
  await hold(page, 'ArrowDown', ({ y }) => y > 24 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 43.6 * CELL);
  await page.getByRole('button', { name: 'Baca papan' }).click();
  await expect(page.getByRole('button', { name: 'Upgrade rumah' })).toBeDisabled();
  await expect(page.getByText('Butuh Level 8, kamu masih Level 7. Koin kamu 12.000.')).toBeVisible();
});

test('while the line is out, the key for the sign does nothing', async ({ page }) => {
  await enterWith(page, owner({ coins: 10_400, bar: [{ id: 'rod-steel', count: 1 }], hand: 0 }));
  await hold(page, 'ArrowDown', ({ y }) => y > 24 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 44.6 * CELL);
  await expect(page.getByRole('button', { name: 'Baca papan' })).toBeVisible();
  const world = page.locator('.world-host');
  const { x, y } = await player(page);
  const { width, height } = (await world.boundingBox())!;
  // Into the pond, below on the right.
  await world.click({ position: { x: width / 2 + 48 * CELL - x, y: height / 2 + 50 + 30.4 * CELL - y } });
  await expect(world).toHaveAttribute('data-fishing', /casting|waiting/);
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('dialog', { name: 'Rumah Batu' })).toBeHidden();
});

test('the road leads from the wide plot to the village and back', async ({ page }) => {
  await enterWith(page, owner({ house: 2 }));
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowUp', ({ map }) => map === 'plot');
  await expect.poll(() => player(page)).toMatchObject({ map: 'plot', facing: 'back' });
  const { x, y } = await player(page);
  expect(Math.hypot(x - wide.arrivals.village![0], y - wide.arrivals.village![1])).toBeLessThan(CELL * 1.5);
});

test('a save keeps the house and its second chest, and an older one has the first house', async ({ page }) => {
  await enterWith(page, { schemaVersion: 6, coins: 7, level: 3, farm: {}, bag: [], bar: [], chest: [{ id: 'koi', count: 1 }], rack: [], hand: null });
  expect(await saved(page)).toMatchObject({ house: 1, coins: 7, level: 3, chest2: Array(20).fill(null) });
  expect((await saved(page)).chest[0]).toEqual({ id: 'koi', count: 1 });
  await enterWith(page, owner({ house: 9, chest2: [null, { id: 'axe-steel', count: 1 }, { id: 'koi', count: 500 }] }));
  await expect.poll(() => player(page)).toMatchObject(near(wide.start));
  await reopenGame(page);
  await enterWorld(page);
  const { house, chest2 } = await saved(page);
  expect(house).toBe(2);
  expect(chest2[1]).toEqual({ id: 'axe-steel', count: 1 });
  expect(chest2[2].id).toBe('koi');
});
