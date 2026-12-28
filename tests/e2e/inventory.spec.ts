import { expect, test } from '@playwright/test';
import { button } from './characters';
import { belongings, CELL, enterWith, hold, slot } from './walking';

const fish = (id: string, count: number) => ({ id, count });
const rod = { id: 'rod-wood', count: 1 };

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('an old save gets its slots, ten fish in each, and what does not fit is paid out', async ({ page }) => {
  // The rod leaves 36 slots. The mujair fill 3 of them and the lele 33, a stack that is not full counts as well, and the nila are left over.
  await enterWith(page, { schemaVersion: 2, coins: 10, fish: { mujair: 25, lele: 325, nila: 7 }, rods: ['rod-wood'], holding: 'rod-wood', rack: ['rod-steel'], chest: { fish: {}, rods: [] } });
  const { coins, hand, rack, bag, bar, chest } = await belongings(page);
  expect({ coins, hand, rack }).toEqual({ coins: 10 + 7 * 15, hand: 0, rack: { 2: 'rod-steel 1' } });
  expect(bar[0]).toBe('rod-wood 1');
  expect([bag[0], bag[1], bag[2], bag[3]]).toEqual(['mujair 10', 'mujair 10', 'mujair 5', 'lele 10']);
  const lele = [bag, bar, chest].flatMap((slots) => Object.values(slots) as string[]).filter((text) => text.startsWith('lele')).reduce((sum, text) => sum + Number(text.split(' ')[1]), 0);
  expect(lele).toBe(325);
});

test('things move by pressing, with the number keys, and by dragging, and the hand keeps what it holds', async ({ page }) => {
  await enterWith(page, { schemaVersion: 3, coins: 0, bag: [fish('mujair', 7), fish('mujair', 6), fish('koi', 1)], bar: [rod], chest: [], hand: 0, rack: [] });
  await expect(page.locator('.hot-bar .slot-box')).toHaveCount(5);
  await page.keyboard.press('KeyI');
  await expect(page.locator('.slot-grid.bag .slot-box')).toHaveCount(12);

  // On top of the same fish, up to ten.
  await slot(page, 'bag', 1).click();
  await slot(page, 'bag', 0).click();
  expect((await belongings(page)).bag).toEqual({ 0: 'mujair 10', 1: 'mujair 3', 2: 'koi 1' });
  // In exchange for the rod, which leaves the hand.
  await slot(page, 'bar', 0).click();
  await expect(button(page, 'Lepas')).toBeVisible();
  await slot(page, 'bar', 3).click();
  expect(await belongings(page)).toMatchObject({ bar: { 3: 'rod-wood 1' }, hand: 3 });
  await slot(page, 'bag', 2).click();
  await page.keyboard.press('Digit4');
  expect(await belongings(page)).toMatchObject({ bag: { 2: 'rod-wood 1' }, bar: { 3: 'koi 1' }, hand: null });
  await slot(page, 'bag', 2).dblclick();
  expect(await belongings(page)).toMatchObject({ bar: { 0: 'rod-wood 1', 3: 'koi 1' }, hand: null });

  const [from, to] = [await slot(page, 'bag', 1).boundingBox(), await slot(page, 'bar', 4).boundingBox()];
  await page.mouse.move(from!.x + 20, from!.y + 20);
  await page.mouse.down();
  await page.mouse.move(to!.x + 20, to!.y + 20, { steps: 6 });
  await expect(page.locator('.slot-ghost')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('.slot-ghost')).toBeHidden();
  await expect(page.locator('.slot-box.chosen')).toHaveCount(0);
  expect(await belongings(page)).toMatchObject({ bag: { 0: 'mujair 10' }, bar: { 0: 'rod-wood 1', 3: 'koi 1', 4: 'mujair 3' } });

  await slot(page, 'bar', 3).press('Enter');
  await expect(slot(page, 'bar', 3), 'the first key after a drag counts').toHaveAttribute('aria-pressed', 'true');
  await slot(page, 'bag', 1).press('Enter');
  expect(await belongings(page)).toMatchObject({ bag: { 0: 'mujair 10', 1: 'koi 1' }, bar: { 0: 'rod-wood 1', 4: 'mujair 3' } });

  // Dropped beside the slots, it stays where it was.
  await slot(page, 'bag', 0).hover();
  await page.mouse.down();
  await page.mouse.move(30, 400, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByRole('dialog', { name: 'Tas' })).toBeVisible();
  expect((await belongings(page)).bag).toEqual({ 0: 'mujair 10', 1: 'koi 1' });
});

test('the number keys take things from the bar in the hand and let them go', async ({ page }) => {
  await enterWith(page, { schemaVersion: 3, coins: 0, bag: [], bar: [rod, null, fish('koi', 2)], chest: [], hand: null, rack: [] });
  for (const [key, hand] of [['Digit1', 0], ['Digit3', 2], ['Digit3', null], ['Digit3', 2], ['Digit2', null]] as const) {
    await page.keyboard.press(key);
    await expect(page.locator('.hot-bar [aria-pressed="true"]')).toHaveCount(hand === null ? 0 : 1);
    expect((await belongings(page)).hand).toBe(hand);
  }
});

test('without a free slot the line stays out of the water, so that no fish gets lost', async ({ page }) => {
  const full = Array.from({ length: 12 }, () => fish('mujair', 10));
  await enterWith(page, { schemaVersion: 3, coins: 0, bag: full, bar: [rod, ...full.slice(0, 4)], chest: [], hand: 0, rack: [] });
  await hold(page, 'ArrowDown', ({ y }) => y > 20 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 36 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 23.6 * CELL);
  await page.mouse.click(640 + 110, 360 + 110);
  await expect(page.getByText('Tas sama bar kamu penuh.')).toBeVisible();
  await expect(page.locator('.world-host')).not.toHaveAttribute('data-fishing', /casting|waiting/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a finger drags things from the bag to the bar', async ({ page }) => {
    await enterWith(page, { schemaVersion: 3, coins: 0, bag: [fish('nila', 4)], bar: [rod], chest: [], hand: 0, rack: [] });
    await button(page, 'Tas').tap();
    const [from, to] = [await slot(page, 'bag', 0).boundingBox(), await slot(page, 'bar', 2).boundingBox()];
    const client = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => client.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const [x, y] = [from!.x + 20, from!.y + 20];
    await touch('touchStart', x, y);
    for (let step = 1; step <= 6; step += 1) await touch('touchMove', x + ((to!.x + 20 - x) * step) / 6, y + ((to!.y + 20 - y) * step) / 6);
    // The finger rests before it lets go. After a fling, the browser takes the next tap for the one that stops it.
    await page.waitForTimeout(200);
    await touch('touchMove', to!.x + 20, to!.y + 20);
    await touch('touchEnd');
    expect(await belongings(page)).toMatchObject({ bag: {}, bar: { 0: 'rod-wood 1', 2: 'nila 4' }, hand: 0 });
    await slot(page, 'bar', 2).tap();
    await button(page, 'Masukin tas').tap();
    expect(await belongings(page)).toMatchObject({ bag: { 0: 'nila 4' }, bar: { 0: 'rod-wood 1' } });
  });
});
