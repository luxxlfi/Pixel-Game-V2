import { expect, test, type Page } from '@playwright/test';
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import villageData from '../../assets/world/village.json' with { type: 'json' };
import { CROPS, deedFor, getCrop, grown, isRipe, newFarm, normalizeFarm, workOn, type CropId, type Farm } from '../../src/data/farm';
import type { WorldMap } from '../../src/data/world';
import { closedAreas, isInside } from '../../src/game/ground';
import { button, reopenGame } from './characters';
import { belongings, CELL, enterWith, enterWorld, hold, player, reach, saved } from './walking';

const [plot, village] = [plotData, villageData] as unknown as WorldMap[];
const seeds = (id: CropId, count: number) => ({ id: `seed-${id}`, count });
const owner = (more: object) => ({ schemaVersion: 5, coins: 0, level: 2, farm: {}, bag: [], bar: [], chest: [], rack: [], hand: null, ...more });

/** From the door to the sign at the closed land. */
async function walkToTheSign(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 19.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 17.6 * CELL);
}

/** From the sign to the cell 6,4 in the garden, looking at it from the right. */
async function walkToTheEarth(page: Page) {
  await hold(page, 'ArrowUp', ({ y }) => y < 13.6 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 16.6 * CELL);
}

/** The big button for what can be done here. On a computer its name starts with the key. */
const work = (page: Page, name: string) => page.getByRole('button', { name });
const cell = async (page: Page, key: string) => (await saved(page)).farm[key];

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('every plant grows from its seed to a harvest, only with water, and gives more than it costs', () => {
  for (const { id, seconds, seedPrice, price, back, steps } of CROPS) {
    const held = `seed-${id}` as const;
    let now = 1_000_000;
    let farm: Farm = workOn({}, '4,4', 'till', null, now);
    expect(deedFor(farm, '4,4', null, () => true, now)).toBe('no-seed');
    farm = workOn(farm, '4,4', 'plant', held, now);
    for (let step = 1; step < steps.length; step += 1) {
      expect(grown(farm['4,4'], now + 1e9), `${id} without more water`).toEqual(grown(farm['4,4'], now));
      expect(deedFor(farm, '4,4', held, () => true, now)).toBe('water');
      farm = workOn(farm, '4,4', 'water', held, now);
      now += seconds * 1000 - 1;
      expect(deedFor(farm, '4,4', held, () => true, now)).toBe('growing');
      now += 1;
      expect(grown(farm['4,4'], now).step, id).toBe(step);
    }
    expect(isRipe(grown(farm['4,4'], now))).toBe(true);
    expect(deedFor(farm, '4,4', null, () => false, now)).toBe('full');
    farm = workOn(farm, '4,4', 'harvest', null, now);
    expect(farm['4,4']).toEqual(back === null ? { crop: null, step: 0, wet: null } : { crop: id, step: back, wet: null });
    expect(back === null ? price : price * 10, id).toBeGreaterThan(seedPrice);
  }
});

test('trees keep their distance, and what makes no sense in a save is left out', () => {
  const farm: Farm = { ...newFarm(), '3,2': { crop: 'banana', step: 0, wet: null } };
  expect(deedFor(farm, '5,4', 'seed-coconut', () => true, 0)).toBe('crowded');
  expect(deedFor(farm, '6,4', 'seed-coconut', () => true, 0)).toBe('plant');
  expect(deedFor(farm, '4,2', 'seed-corn', () => true, 0)).toBe('plant');
  expect(normalizeFarm({ '1,1': { crop: 'corn', step: 99, wet: 'x' }, '2,1': { crop: 'gold', step: 1, wet: 5 }, '99,1': { crop: 'corn' }, '3,1': null, x: {} })).toEqual({
    '1,1': { crop: 'corn', step: 2, wet: null }, '2,1': { crop: null, step: 0, wet: null },
  });
  expect(normalizeFarm('nothing')).toEqual({});
});

test('the sign, all of the garden, and the shop can be reached on foot', () => {
  const near = (map: WorldMap, kind: string, seen: ReturnType<typeof reach>) => {
    const [left, top, width, height] = map.actions.find((action) => action.kind === kind)!.box;
    for (let x = left + 6; x < left + width; x += 6) for (let y = top + 6; y < top + height; y += 6) if (seen(x / CELL, y / CELL)) return true;
    return false;
  };
  const closedAt = (level: number) => (x: number, y: number) => closedAreas(plot, level).some(({ box }) => isInside(box, x, y));
  expect(near(plot, 'land', reach(plot, closedAt(1)))).toBe(true);
  const [seen, [left, top]] = [reach(plot, closedAt(2)), plot.field!];
  for (let column = 0; column < 10; column += 1) for (let row = 0; row < 8; row += 1) expect(seen(left / CELL + column + 0.5, top / CELL + row + 0.5), `cell ${column},${row}`).toBe(true);
  expect(near(village, 'shop', reach(village, undefined, plot.exits[0].arrive))).toBe(true);
});

test('the sign tells what is missing, and opens the garden for a thousand coins', async ({ page }) => {
  await enterWith(page, { schemaVersion: 4, coins: 940, bag: [], bar: [], chest: [], rack: [], hand: null });
  await walkToTheSign(page);
  await work(page, 'Baca papan').click();
  await expect(page.getByRole('dialog', { name: 'Lahan Kebun' }).getByRole('status')).toContainText('kurang 60 lagi');
  await expect(page.getByRole('button', { name: /^Buka lahan/ })).toBeDisabled();

  await enterWith(page, { schemaVersion: 4, coins: 1100, bag: [], bar: [], chest: [], rack: [], hand: null });
  await walkToTheSign(page);
  await work(page, 'Baca papan').click();
  await page.getByRole('button', { name: /^Buka lahan/ }).click();
  await expect(page.getByText('Kebunnya kebuka! Kamu dapat 5 Bibit Lobak.')).toBeVisible();
  await expect(work(page, 'Baca papan')).toBeHidden();
  expect(await belongings(page)).toMatchObject({ coins: 100, bar: { 0: 'seed-radish 5' } });
  expect(await saved(page)).toMatchObject({ level: 2, farm: newFarm() });

  await walkToTheEarth(page);
  await work(page, 'Tanam bibit').click();
  await expect(page.getByText('Pegang bibitnya dulu: tekan kotak 1 di bawah.')).toBeVisible();
  await page.keyboard.press('Digit1');
  await work(page, 'Tanam Lobak').click();
  await expect(work(page, 'Siram')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bar: { 0: 'seed-radish 4' }, hand: 0 });
  await page.keyboard.press('KeyE');
  await expect(work(page, 'Siram')).toBeHidden();
  expect(await cell(page, '6,4')).toEqual({ crop: 'radish', step: 0, wet: expect.any(Number) });

  // The garden is still there after the game was closed.
  await reopenGame(page);
  await enterWorld(page);
  expect(await cell(page, '6,4')).toMatchObject({ crop: 'radish', step: 0 });
});

test('what has grown while the game was closed can be harvested, and new earth can be tilled', async ({ page }) => {
  const watered = Date.now() - getCrop('melon').seconds * 1000 - 1000;
  await enterWith(page, owner({ farm: { '6,4': { crop: 'melon', step: 2, wet: watered } } }));
  await walkToTheSign(page);
  await walkToTheEarth(page);
  await work(page, 'Panen Melon').click();
  await expect(work(page, 'Siram')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bag: { 0: 'melon 1' } });
  expect(await cell(page, '6,4')).toEqual({ crop: 'melon', step: 2, wet: null });

  await hold(page, 'ArrowDown', ({ y }) => y > 14.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 16.3 * CELL);
  await work(page, 'Cangkul').click();
  await expect(work(page, 'Tanam bibit')).toBeVisible();
  expect(await cell(page, '6,5')).toEqual({ crop: null, step: 0, wet: null });
  await work(page, 'Tanam bibit').click();
  await expect(page.getByText('Kamu belum punya bibit. Beli di Toko Sanverse di kampung.')).toBeVisible();
});

test('the shop buys the harvest and sells seeds, and the fish stay for the wolf', async ({ page }) => {
  await enterWith(page, owner({ coins: 10, bag: [{ id: 'melon', count: 3 }, { id: 'radish', count: 2 }, { id: 'koi', count: 1 }] }));
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowDown', ({ y }) => y > 17.4 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 40.4 * CELL);
  await work(page, 'Belanja di toko').click();
  const shop = page.getByRole('dialog', { name: 'Toko Sanverse' });
  await expect(shop.getByText('Melon ×3')).toBeVisible();
  await expect(shop.getByText(/Koi/)).toHaveCount(0);
  await button(page, 'Jual 1 Melon').click();
  await expect(shop.getByText('Melon ×2')).toBeVisible();
  expect((await belongings(page)).coins).toBe(52);
  await page.getByRole('button', { name: /^Jual semua/ }).click();
  expect(await belongings(page)).toMatchObject({ coins: 52 + 84 + 18, bag: { 2: 'koi 1' } });

  await button(page, 'Beli bibit').click();
  await button(page, 'Beli 5 bibit Jagung').click();
  await expect(shop.getByText('punya 5')).toBeVisible();
  await expect(button(page, 'Beli 5 bibit Jagung')).toBeDisabled();
  await button(page, 'Beli 1 bibit Jagung').click();
  expect(await belongings(page)).toMatchObject({ coins: 4, bar: { 0: 'seed-corn 6' } });
  await expect(button(page, 'Beli 1 bibit Lobak')).toBeDisabled();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a tap on the earth plants and waters, and tells how long it takes', async ({ page }) => {
    await enterWith(page, owner({ farm: newFarm(), bar: [seeds('corn', 3)], hand: 0 }));
    await walkToTheSign(page);
    await walkToTheEarth(page);
    // On this screen a pixel of the world is a pixel of the screen, and 50 pixels above the foot of the player is the middle.
    const { x, y } = await player(page);
    const [left, top] = plot.field!;
    const tap = (column: number, row: number) => page.touchscreen.tap(390 / 2 + left + (column + 0.5) * CELL - x, 844 / 2 + top + (row + 0.5) * CELL - (y - 50));
    await tap(5, 3);
    await expect.poll(async () => (await cell(page, '5,3')).crop).toBe('corn');
    await tap(5, 3);
    await expect.poll(async () => (await cell(page, '5,3')).wet).not.toBeNull();
    await tap(5, 3);
    await expect(page.getByText(/Jagung lagi tumbuh, tunggu 3 menit lagi/)).toBeVisible();
  });
});
