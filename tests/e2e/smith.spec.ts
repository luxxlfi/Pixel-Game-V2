import { expect, test, type Page } from '@playwright/test';
import villageData from '../../assets/world/village.json' with { type: 'json' };
import type { WorldMap } from '../../src/data/world';
import { button } from './characters';
import { belongings, CELL, enterWith, hold, reach, saved } from './walking';

const village = villageData as unknown as WorldMap;
const wood = (count: number) => ({ id: 'wood', count });
const owner = (more: object) => ({ schemaVersion: 6, coins: 0, level: 4, farm: {}, bag: [], bar: [], chest: [], rack: [], hand: null, ...more });

/** From the plot to the smith in the village, and talks to him. */
async function visitSmith(page: Page) {
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowDown', ({ y }) => y > 17.9 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 21.6 * CELL);
  await page.getByRole('button', { name: 'Temui pandai besi' }).click();
  return page.getByRole('dialog', { name: 'Pandai Besi' });
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('the smith can be reached on foot', () => {
  const [left, top, width, height] = village.actions.find(({ kind }) => kind === 'smith')!.box;
  const seen = reach(village, undefined, village.arrivals.plot);
  let near = false;
  for (let x = left + 6; x < left + width; x += 6) for (let y = top + 6; y < top + height; y += 6) near ||= seen(x / CELL, y / CELL);
  expect(near).toBe(true);
});

test('the smith buys wood, and nothing else', async ({ page }) => {
  await enterWith(page, owner({ bag: [wood(20), { id: 'melon', count: 2 }, wood(3)] }));
  const smith = await visitSmith(page);
  await expect(smith.getByText('Kayu ×23')).toBeVisible();
  await expect(smith.getByText(/Melon/)).toHaveCount(0);
  await button(page, 'Jual 1 Kayu').click();
  await expect(smith.getByText('Kayu ×22')).toBeVisible();
  expect((await belongings(page)).coins).toBe(30);
  await page.getByRole('button', { name: /^Jual semua/ }).click();
  await expect(smith.getByRole('status')).toContainText('Belum bawa kayu ya?');
  expect(await belongings(page)).toMatchObject({ coins: 23 * 30, bag: { 1: 'melon 2' } });
});

test('a better axe goes into the hand, and can only be bought once', async ({ page }) => {
  await enterWith(page, owner({ coins: 500, bar: [{ id: 'axe-old', count: 1 }], hand: 0 }));
  await visitSmith(page);
  await button(page, 'Beli kapak').click();
  await expect(button(page, 'Kapak Baja butuh Level 13')).toBeDisabled();
  await button(page, 'Beli Kapak Besi').click();
  await expect(button(page, 'Kapak Besi sudah punya')).toBeDisabled();
  expect(await belongings(page)).toMatchObject({ coins: 100, bar: { 0: 'axe-old 1', 1: 'axe-iron 1' }, hand: 1 });
});

test('the best axe fells a tree with two blows and gives more wood', async ({ page }) => {
  await enterWith(page, owner({ farm: { '3:5,1': { crop: 'coconut', step: 4, wet: null } }, bar: [{ id: 'axe-steel', count: 1 }], hand: 0 }));
  await hold(page, 'ArrowDown', ({ y }) => y > 27.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 34 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 34.3 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 33 * CELL);
  await page.keyboard.press('KeyQ');
  await page.waitForTimeout(700);
  expect((await saved(page)).farm['3:5,1']).toMatchObject({ crop: 'coconut' });
  await page.keyboard.press('KeyQ');
  await expect(page.getByText('Pohonnya tumbang! Dapat 6 Kayu.')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bag: { 0: 'wood 6' } });
  expect((await saved(page)).farm['3:5,1']).toEqual({ crop: null, step: 0, wet: null });
});
