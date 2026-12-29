import { expect, test, type Page } from '@playwright/test';
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import villageData from '../../assets/world/village.json' with { type: 'json' };
import type { WorldMap } from '../../src/data/world';
import { closedAreas, isInside, isWater } from '../../src/game/ground';
import { button, reopenGame } from './characters';
import { belongings, CELL, enterWith, enterWorld, hold, reach, saved, slot, PHONE } from './walking';

const [plot, village] = [plotData, villageData] as unknown as WorldMap[];
const stage = (page: Page) => page.locator('.world-host').getAttribute('data-fishing');

/** From the door of the house to the jetty. */
async function walkToThePond(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 25 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 50 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 28.6 * CELL);
}

/** Throws the line to a spot on the screen, measured from the middle, and waits until a fish has to be landed. */
async function hookFish(page: Page, right: number, down: number) {
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width / 2 + right, height / 2 + down);
  await expect(page.getByRole('dialog', { name: 'Tarik ikannya' })).toBeVisible({ timeout: 20_000 });
}

/** Presses in the green part of the bar, or beside it, until the game is over. */
const playGame = (page: Page, well: boolean) => page.evaluate((inGreen) => new Promise<void>((resolve) => {
  let last = performance.now();
  const look = () => {
    const [zone, mark] = ['.catch-zone', '.catch-mark'].map((name) => document.querySelector(name)?.getBoundingClientRect());
    if (!zone || !mark) return resolve();
    const x = mark.left + mark.width / 2;
    const green = x > zone.left + zone.width * 0.3 && x < zone.right - zone.width * 0.3;
    const red = x < zone.left - 20 || x > zone.right + 20;
    if (performance.now() - last > 350 && (inGreen ? green : red)) {
      last = performance.now();
      document.querySelector('.catch')!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
    }
    requestAnimationFrame(look);
  };
  look();
}), well);

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('everything that the player can use can be reached on foot', () => {
  const near = (map: WorldMap, kind: string, seen: ReturnType<typeof reach>) => {
    const [left, top, width, height] = map.actions.find((action) => action.kind === kind)!.box;
    const inside: boolean[] = [];
    for (let x = left + 6; x < left + width; x += 6) for (let y = top + 6; y < top + height; y += 6) inside.push(seen(x / CELL, y / CELL));
    return inside.some(Boolean);
  };
  const closed = (x: number, y: number) => closedAreas(plot, 1).some(({ box }) => isInside(box, x, y));
  const seen = reach(plot, closed);
  for (const kind of ['door', 'wardrobe', 'rack', 'chest']) expect(near(plot, kind, seen), kind).toBe(true);
  expect(near(village, 'wolf', reach(village, undefined, village.arrivals.plot)), 'the wolf').toBe(true);
  expect(isWater(plot, 52.6 * CELL, 32 * CELL)).toBe(true);
  expect(isWater(plot, 41 * CELL, 25 * CELL), 'the road').toBe(false);
});

test('a fish that is pulled in goes into the bag, and one that gets away does not', async ({ page }) => {
  await enterWith(page, { coins: 0, fish: {}, rods: ['rod-wood'], holding: null });
  await walkToThePond(page);
  await page.mouse.click(640 + 110, 360 + 110);
  await expect(page.getByText('Pegang pancingnya dulu')).toBeVisible();
  expect(await stage(page)).not.toBe('casting');
  await page.keyboard.press('Digit1');

  // Walking pulls the line in.
  await page.mouse.click(640 + 110, 360 + 110);
  await expect.poll(() => stage(page)).toBe('waiting');
  await hold(page, 'ArrowUp', ({ y }) => y < 28.4 * CELL);
  await expect.poll(() => stage(page)).toBe('ready');

  await hookFish(page, 110, 110);
  await playGame(page, false);
  await expect(page.getByText('Yah, ikannya lepas. Coba lagi!')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bag: {}, coins: 0 });
  await expect.poll(() => stage(page)).toBe('ready');

  await hookFish(page, 140, 60);
  await playGame(page, true);
  await expect(page.getByText(/^Dapat /)).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bag: { 0: expect.stringMatching(/ 1$/) }, bar: { 0: 'rod-wood 1' }, hand: 0 });
  expect((await saved(page)).xp, 'every fish gives experience').toBeGreaterThanOrEqual(4);
  await reopenGame(page);
  await enterWorld(page);
  await button(page, 'Tas').click();
  await expect(slot(page, 'bag', 0).locator('img')).toBeVisible();
  await expect(page.getByLabel('Terisi 1 dari 12 kotak')).toBeVisible();
});

test('the wolf gives coins for the fish it eats, and swaps a better rod for them', async ({ page }) => {
  await enterWith(page, { coins: 20, xp: 50, fish: { mujair: 3, gurame: 2, koi: 1 }, rods: ['rod-wood'], holding: 'rod-wood' });
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowDown', ({ y }) => y > 20.8 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 39.6 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 26.2 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 43 * CELL);
  await page.getByRole('button', { name: 'Kasih makan serigala' }).click();
  const wolf = page.getByRole('dialog', { name: 'Serigala Putih' });
  await expect(wolf.getByRole('status')).toContainText('laper');
  await button(page, 'Beli pancing').click();
  await expect(button(page, 'Beli Pancing Bambu')).toBeDisabled();
  await button(page, 'Kasih makan').click();
  await button(page, 'Kasih 1 Mujair').click();
  await expect(wolf.getByText('Mujair ×2')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ coins: 25, bag: { 0: 'mujair 2', 1: 'gurame 2', 2: 'koi 1' } });
  await expect(wolf.getByRole('status')).toContainText('dikasih 5 koin');
  await wolf.getByRole('button', { name: /Kasih semua/ }).click();
  await expect(wolf.getByRole('status')).toContainText('dikasih 240 koin');
  expect(await belongings(page)).toMatchObject({ coins: 265, bag: {} });
  await button(page, 'Beli pancing').click();
  await button(page, 'Beli Pancing Bambu').click();
  await expect(button(page, 'Pancing Bambu sudah punya')).toBeDisabled();
  await expect(button(page, 'Pancing Baja butuh Level 4')).toBeDisabled();
  expect(await belongings(page)).toMatchObject({ coins: 115, bar: { 0: 'rod-wood 1', 1: 'rod-bamboo 1' }, hand: 1 });
});

test.describe('on a phone', () => {
  test.use(PHONE);

  test('a tap on the water throws the line, and the game can be played with taps', async ({ page }) => {
    await enterWith(page, { coins: 0, fish: {}, rods: ['rod-wood'], holding: 'rod-wood' });
    await walkToThePond(page);
    await page.touchscreen.tap(517, 243);
    await expect(page.getByRole('dialog', { name: 'Tarik ikannya' })).toBeVisible({ timeout: 20_000 });
    await playGame(page, true);
    await expect(page.getByText(/^Dapat /)).toBeVisible();
  });
});
