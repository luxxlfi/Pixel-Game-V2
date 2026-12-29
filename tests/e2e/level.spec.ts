import { expect, test, type Page } from '@playwright/test';
import { coinText } from '../../src/data/coins';
import { bonusBetween, levelOf, standing, startOf, TOP_LEVEL } from '../../src/data/level';
import { button, reopenGame } from './characters';
import { CELL, enterWith, enterWorld, hold, PHONE, saved } from './walking';

const owner = (more: object) => ({ schemaVersion: 9, coins: 10, xp: 0, level: 2, house: 1, farm: {}, water: 10, bag: [], bar: [], chest: [], chest2: [], shed: [], rack: [], hand: null, ...more });
/** The first garden, full of ripe radishes. */
const ripe = Object.fromEntries(Array.from({ length: 80 }, (_, index) => [`1:${index % 10},${Math.floor(index / 10)}`, { crop: 'radish', step: 2, wet: null }]));

/** From the door into the first garden, from below. */
async function walkIntoTheGarden(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 24.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 30 * CELL);
  await hold(page, 'ArrowUp', ({ y }) => y < 21.5 * CELL);
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('every level needs more than the one before, up to the top', () => {
  expect([0, 49, 50, 149, 150].map(levelOf)).toEqual([1, 1, 2, 2, 3]);
  const steps = Array.from({ length: TOP_LEVEL - 1 }, (_, index) => startOf(index + 2) - startOf(index + 1));
  expect(steps.every((step, index) => index === 0 || step > steps[index - 1])).toBe(true);
  expect(standing(startOf(4) + 7)).toEqual({ level: 4, done: 7, size: startOf(5) - startOf(4) });
  expect(standing(startOf(TOP_LEVEL) + 1000)).toMatchObject({ level: TOP_LEVEL, size: null });
  expect([2, 3, 4, 5, 6].map((level) => bonusBetween(level - 1, level))).toEqual([1000, 2000, 5000, 10_000, 300]);
  expect(bonusBetween(1, 3), 'two levels at once').toBe(1000 + 2000);
});

test('coins from a thousand on are written short', () => {
  expect([0, 999, 1000, 1050, 1500, 1999, 12_340, 999_999, 1_500_000].map((coins) => coinText(coins))).toEqual(['0', '999', '1k', '1k', '1,5k', '1,9k', '12,3k', '999,9k', '1,5jt']);
  expect([60, 1000, 1001].map((coins) => coinText(coins, true)), 'missing coins').toEqual(['60', '1k', '1,1k']);
});

test('a harvest brings the player to the next level, with coins and something new to buy', async ({ page }) => {
  await enterWith(page, owner({ xp: 47, farm: ripe }));
  await expect(button(page, 'Level 1, 47 dari 50 EXP')).toBeVisible();
  await walkIntoTheGarden(page);
  await page.keyboard.press('KeyE');
  await expect(page.getByRole('heading', { name: 'Naik ke Level 2!' })).toBeVisible();
  await expect(page.getByText('Sekarang bisa beli Kebun Tier 1 dan Pancing Bambu.')).toBeVisible();
  expect(await saved(page)).toMatchObject({ xp: 51, coins: 10 + 1000 });
  await expect(page.locator('.level-up')).toContainText('Bonus 1k');
  await expect(page.locator('.world-coins')).toHaveText('1k');

  await button(page, 'Level 2, 1 dari 100 EXP').click();
  const panel = page.getByRole('dialog', { name: 'Level Kamu' });
  await expect(panel).toContainText('99 EXP lagi ke Level 3');
  await expect(panel.getByRole('listitem').filter({ hasText: 'Pancing Bambu' })).toContainText('Kebuka');
  await expect(panel.getByRole('listitem').filter({ hasText: 'Kebun Tier 2' })).toContainText('Level 5');
  await expect(page.getByRole('heading', { name: 'Naik ke Level 2!' }), 'the news does not cover the panel').toBeHidden();

  await reopenGame(page);
  await enterWorld(page);
  await expect(button(page, 'Level 2, 1 dari 100 EXP')).toBeVisible();
  await expect(page.getByRole('heading', { name: /^Naik ke Level/ })).toBeHidden();
});

test('whoever played before there were levels starts at the level of what it owns', async ({ page }) => {
  const levels: [object, number][] = [[{ level: 1 }, 1], [{ level: 3 }, 5], [{ level: 2, house: 2 }, 8], [{ level: 1, chest: [{ id: 'rod-steel', count: 1 }] }, 4]];
  for (const [things, level] of levels) {
    await enterWith(page, { ...owner(things), schemaVersion: 8, xp: undefined });
    expect((await saved(page)).xp, JSON.stringify(things)).toBe(startOf(level));
  }
});

test.describe('on a phone', () => {
  test.use(PHONE);

  test('the level stands free beside the menu button, and can be tapped', async ({ page }) => {
    await enterWith(page, owner({ xp: 60 }));
    const plate = button(page, 'Level 2, 10 dari 100 EXP');
    const boxes = await Promise.all([plate, button(page, 'Menu'), page.locator('.world-coins')].map(async (part) => (await part.boundingBox())!));
    expect(boxes[0].x).toBeGreaterThanOrEqual(boxes[1].x + boxes[1].width);
    expect(boxes[0].x + boxes[0].width).toBeLessThan(boxes[2].x);
    await plate.tap();
    await expect(page.getByRole('dialog', { name: 'Level Kamu' })).toBeVisible();
  });
});
