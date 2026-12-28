import { expect, test, type Page } from '@playwright/test';
import homeData from '../../assets/world/home.json' with { type: 'json' };
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import villageData from '../../assets/world/village.json' with { type: 'json' };
import type { WorldMap } from '../../src/data/world';
import { closedAreas, isInside, isWater } from '../../src/game/ground';
import { button, openCatalogue } from './characters';
import { CELL, enterWorld, hold, player, reach } from './walking';

const [home, plot, village] = [homeData, plotData, villageData] as unknown as WorldMap[];
const PROGRESS = 'pixel-world:progress';

const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), PROGRESS);
const stage = (page: Page) => page.locator('.world-host').getAttribute('data-fishing');

/** Starts the game with these things in the bag. */
async function enterWith(page: Page, progress: object) {
  await page.goto('/');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [PROGRESS, JSON.stringify(progress)]);
  await page.reload();
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
}

/** From the door of the house to the jetty. */
async function walkToThePond(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 20 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 36 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 23.6 * CELL);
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

test('the door, the rod, the pond and the buyer can all be reached on foot', () => {
  const near = (map: WorldMap, kind: string, seen: ReturnType<typeof reach>) => {
    const [left, top, width, height] = map.actions.find((action) => action.kind === kind)!.box;
    const inside: boolean[] = [];
    for (let x = left + 6; x < left + width; x += 6) for (let y = top + 6; y < top + height; y += 6) inside.push(seen(x / CELL, y / CELL));
    return inside.some(Boolean);
  };
  const closed = (x: number, y: number) => closedAreas(plot, 1).some(({ box }) => isInside(box, x, y));
  const inside = reach(home);
  expect(near(plot, 'door', reach(plot, closed)), 'the door').toBe(true);
  expect(near(home, 'rod', inside), 'the rod').toBe(true);
  const [[left, top, width]] = home.exits.map(({ box }) => box);
  expect(inside((left + width / 2) / CELL, (top + 6) / CELL), 'the way out').toBe(true);
  expect(near(village, 'shop', reach(village, undefined, plot.exits[0].arrive)), 'the buyer').toBe(true);
  expect(isWater(plot, 38.6 * CELL, 27 * CELL)).toBe(true);
  expect(isWater(plot, 27 * CELL, 20 * CELL), 'the road').toBe(false);
});

test('a new player opens the door, takes the rod, holds it and puts it away', async ({ page }) => {
  await enterWith(page, {});
  await expect(page.getByRole('button', { name: /Pancing Kayu/ })).toBeHidden();
  await page.getByRole('button', { name: 'Buka pintu' }).click();
  await expect.poll(async () => (await player(page)).map).toBe('home');
  await hold(page, 'ArrowUp', ({ y }) => y < 5.2 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 9.7 * CELL);
  await page.keyboard.press('KeyE');
  await expect(page.getByText('Pancing Kayu masuk ke tas.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ambil pancing' })).toBeHidden();
  expect(await saved(page)).toMatchObject({ rods: ['rod-wood'], holding: null });

  await button(page, 'Tas').click();
  const bag = page.getByRole('dialog', { name: 'Tas' });
  await bag.getByRole('button', { name: 'Pegang' }).click();
  await expect(bag.getByText('Lagi dipegang')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(bag).toBeHidden();
  await button(page, 'Simpan Pancing Kayu').click();
  await expect(button(page, 'Pegang Pancing Kayu')).toBeVisible();
  expect(await saved(page)).toMatchObject({ rods: ['rod-wood'], holding: null });

  await hold(page, 'ArrowLeft', ({ x }) => x < 7.5 * CELL);
  await hold(page, 'ArrowDown', ({ map }) => map === 'plot');
  expect((await player(page)).facing).toBe('front');
});

test('a fish that is pulled in goes into the bag, and one that gets away does not', async ({ page }) => {
  await enterWith(page, { coins: 0, fish: {}, rods: ['rod-wood'], holding: null });
  await walkToThePond(page);
  await page.mouse.click(640 + 110, 360 + 110);
  await expect(page.getByText('Pegang pancingnya dulu.')).toBeVisible();
  expect(await stage(page)).not.toBe('casting');
  await page.keyboard.press('Digit1');

  // Walking pulls the line in.
  await page.mouse.click(640 + 110, 360 + 110);
  await expect.poll(() => stage(page)).toBe('waiting');
  await hold(page, 'ArrowUp', ({ y }) => y < 23.4 * CELL);
  await expect.poll(() => stage(page)).toBe('ready');

  await hookFish(page, 110, 110);
  await playGame(page, false);
  await expect(page.getByText('Yah, ikannya lepas. Coba lagi!')).toBeVisible();
  expect(await saved(page)).toMatchObject({ fish: {}, coins: 0 });
  await expect.poll(() => stage(page)).toBe('ready');

  await hookFish(page, 140, 60);
  await playGame(page, true);
  await expect(page.getByText(/^Dapat /)).toBeVisible();
  const { fish } = await saved(page);
  expect(Object.values(fish)).toEqual([1]);
  await page.reload();
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  await button(page, 'Tas').click();
  await expect(page.getByRole('dialog', { name: 'Tas' }).locator('.fish-grid li')).toHaveCount(1);
});

test('Pak Jala buys the fish and sells a better rod', async ({ page }) => {
  await enterWith(page, { coins: 20, fish: { mujair: 3, gurame: 2, koi: 1 }, rods: ['rod-wood'], holding: 'rod-wood' });
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowDown', ({ y }) => y > 20.8 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 39.6 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 26.2 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 43 * CELL);
  await page.getByRole('button', { name: 'Ngobrol sama Pak Jala' }).click();
  const shop = page.getByRole('dialog', { name: 'Pak Jala' });
  await button(page, 'Beli pancing').click();
  await expect(button(page, 'Beli Pancing Bambu')).toBeDisabled();
  await button(page, 'Jual ikan').click();
  await button(page, 'Jual 1 Mujair').click();
  await expect(shop.getByText('Mujair ×2')).toBeVisible();
  expect(await saved(page)).toMatchObject({ coins: 25, fish: { mujair: 2, gurame: 2, koi: 1 } });
  await shop.getByRole('button', { name: /Jual semua/ }).click();
  expect(await saved(page)).toMatchObject({ coins: 265, fish: {} });
  await button(page, 'Beli pancing').click();
  await button(page, 'Beli Pancing Bambu').click();
  await expect(button(page, 'Pancing Bambu sudah punya')).toBeDisabled();
  await expect(button(page, 'Beli Pancing Baja')).toBeDisabled();
  expect(await saved(page)).toMatchObject({ coins: 115, rods: ['rod-wood', 'rod-bamboo'], holding: 'rod-bamboo' });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a tap on the water throws the line, and the game can be played with taps', async ({ page }) => {
    await enterWith(page, { coins: 0, fish: {}, rods: ['rod-wood'], holding: 'rod-wood' });
    await walkToThePond(page);
    await page.touchscreen.tap(290, 470);
    await expect(page.getByRole('dialog', { name: 'Tarik ikannya' })).toBeVisible({ timeout: 20_000 });
    await playGame(page, true);
    await expect(page.getByText(/^Dapat /)).toBeVisible();
  });
});
