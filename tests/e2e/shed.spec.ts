import { expect, test, type Page } from '@playwright/test';
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import wideData from '../../assets/world/plot-2.json' with { type: 'json' };
import { LANDS, bedKey, type Farm } from '../../src/data/farm';
import type { WorldMap } from '../../src/data/world';
import { closedAreas, isInside } from '../../src/game/ground';
import { button } from './characters';
import { belongings, CELL, enterWith, hold, player, reach, saved, slot, PHONE } from './walking';

const [plot, wide] = [plotData, wideData] as unknown as WorldMap[];
const [hoe, can] = [{ id: 'hoe', count: 1 }, { id: 'watering-can', count: 1 }];
const owner = (more: object) => ({ schemaVersion: 8, coins: 0, level: 2, house: 1, farm: {}, water: 10, bag: [], bar: [], chest: [], chest2: [], shed: [hoe, can], rack: [], hand: null, ...more });
const work = (page: Page, name: string) => page.getByRole('button', { name });

/** From the door of the house past the garden to the farm things in the shed. */
async function goToTheShed(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 24.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 32.6 * CELL);
  await hold(page, 'ArrowUp', ({ y }) => y < 14.8 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 28.2 * CELL);
  await hold(page, 'ArrowUp', ({ y }) => y < 13.4 * CELL);
  await work(page, 'Buka pintu').click();
  await hold(page, 'ArrowUp', ({ y }) => y < 9.4 * CELL);
}

/** From the door of the house to the jetty. */
async function walkToThePond(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 25 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 50 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 28.6 * CELL);
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('the shed opens together with the first garden, on both plots', () => {
  for (const map of [plot, wide]) {
    const [left, top, width, height] = map.actions.find(({ kind }) => kind === 'shed')!.box;
    const near = (level: number) => {
      const open = reach(map, (x, y) => closedAreas(map, level).some(({ box }) => isInside(box, x, y)));
      return [0.2, 0.5, 0.8].some((u) => open((left + width * u) / CELL, (top + height * 0.6) / CELL));
    };
    expect(near(2)).toBe(true);
    expect(map.houses.map(({ look }) => look)).toContain('shed');
  }
});

test('the tools are taken from the shed, and only farm things go in', async ({ page }) => {
  await enterWith(page, owner({ bag: [{ id: 'koi', count: 1 }, { id: 'radish', count: 4 }] }));
  await goToTheShed(page);
  await work(page, 'Buka gudang').click();
  await expect(page.getByRole('dialog', { name: 'Gudang pertanian' })).toBeVisible();
  await expect(page.locator('.slot-grid.shed .slot-box')).toHaveCount(20);
  for (const index of [0, 1]) await slot(page, 'shed', index).dblclick();
  expect(await belongings(page)).toMatchObject({ bar: { 0: 'hoe 1', 1: 'watering-can 1' } });
  await slot(page, 'bag', 1).dblclick();
  await slot(page, 'bag', 0).dblclick();
  await slot(page, 'bag', 0).click();
  await slot(page, 'shed', 5).click();
  const { shed } = await saved(page);
  expect(shed.filter(Boolean)).toEqual([{ id: 'radish', count: 4 }]);
  expect(await belongings(page)).toMatchObject({ bag: { 0: 'koi 1' } });
});

test('a new player and an old save have both tools, once', async ({ page }) => {
  const tools = async () => {
    const { bag, bar, chest, chest2, shed } = await saved(page);
    return [bag, bar, chest, chest2, shed].flat().filter((stack: { id: string } | null) => stack && ['hoe', 'watering-can'].includes(stack.id)).map(({ id, count }: { id: string; count: number }) => `${id} ${count}`).sort();
  };
  await enterWith(page, {});
  expect(await tools()).toEqual(['hoe 1', 'watering-can 1']);
  expect((await saved(page)).water).toBe(10);
  await enterWith(page, { schemaVersion: 7, coins: 3, level: 2, house: 1, farm: {}, bag: [], bar: [], chest: [], chest2: [], rack: [], hand: null });
  expect(await tools()).toEqual(['hoe 1', 'watering-can 1']);
  await enterWith(page, owner({ water: 99, bag: [hoe, { ...hoe, count: 4 }], shed: [hoe] }));
  expect(await tools()).toEqual(['hoe 1', 'watering-can 1']);
  expect((await saved(page)).water).toBe(10);
});

test('the can is empty after its last water, and is filled at the pond', async ({ page }) => {
  const [{ columns, rows }] = LANDS;
  const field: Farm = Object.fromEntries(Array.from({ length: columns * rows }, (_, index) => [bedKey(1, index % columns, Math.floor(index / columns)), { crop: 'corn', step: 0, wet: null }]));
  const wet = async () => Object.values((await saved(page)).farm as Farm).filter((patch) => patch.wet !== null).length;
  await enterWith(page, owner({ water: 1, farm: field, bar: [can], shed: [hoe], hand: 0 }));
  await hold(page, 'ArrowDown', ({ y }) => y > 24.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 31.6 * CELL);
  await hold(page, 'ArrowUp', ({ y }) => y < 18.6 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 30.6 * CELL);
  await page.keyboard.press('KeyE');
  await expect(page.getByText(/^Airnya habis!/)).toBeVisible();
  await expect(slot(page, 'bar', 0).locator('.can-water')).toHaveAttribute('data-water', '0');
  expect([(await saved(page)).water, await wet()]).toEqual([0, 1]);
  // The next bed stays dry.
  await hold(page, 'ArrowUp', ({ y }) => y < 17 * CELL);
  await expect(work(page, 'Siram')).toBeVisible();
  await page.keyboard.press('KeyE');
  expect(await wet()).toBe(1);

  await hold(page, 'ArrowRight', ({ x }) => x > 31.6 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 25 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 50 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 28.6 * CELL);
  await page.mouse.click(640 + 110, 360 + 110);
  await expect(page.getByText('Penyiramnya penuh! Cukup buat 10 kali siram.')).toBeVisible();
  await expect(slot(page, 'bar', 0).locator('.can-water')).toHaveAttribute('data-water', '10');
  expect((await saved(page)).water).toBe(10);
  await expect(work(page, 'Isi air')).toBeHidden();
});

test('water that is too far away does not fill the can, and beside it a key is enough', async ({ page }) => {
  await enterWith(page, owner({ water: 3, bar: [can], shed: [hoe], hand: 0 }));
  await hold(page, 'ArrowDown', ({ y }) => y > 25 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 46 * CELL);
  const { x, y } = await player(page);
  await page.mouse.click(640 + 51 * CELL - x, 360 + 50 + 31 * CELL - y);
  await expect.poll(async () => (await saved(page)).water).toBe(3);
  await expect(page.getByText(/kejauhan|jauh/i)).toBeVisible();
  await hold(page, 'ArrowRight', ({ x }) => x > 50 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 28.6 * CELL);
  await expect(work(page, 'Isi air')).toBeVisible();
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await saved(page)).water).toBe(10);
});

test.describe('on a phone', () => {
  test.use(PHONE);

  test('a tap on the water fills the can in the hand', async ({ page }) => {
    await enterWith(page, owner({ water: 0, bar: [can], shed: [hoe], hand: 0 }));
    await walkToThePond(page);
    await page.touchscreen.tap(517, 243);
    await expect(page.getByText(/^Penyiramnya penuh!/)).toBeVisible();
    await expect(button(page, 'Lepas Penyiram')).toBeVisible();
  });
});
