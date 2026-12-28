import { expect, test, type Page } from '@playwright/test';
import { button } from './characters';
import { belongings, enterWith, hold, player, slot } from './walking';
import { axe, goIn, house, LEFT, TOP } from './wardrobe';

/** Pixels of the rug in the room, which the roof covers while the player is outside. */
const rug = (page: Page) => page.locator('.world-host canvas').evaluate((element) => {
  const canvas = element as HTMLCanvasElement;
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  let count = 0;
  for (let index = 0; index < data.length; index += 4) if (data[index] === 0x9b && data[index + 1] === 0x3e && data[index + 2] === 0x31) count += 1;
  return count;
});

/** Pixels of grass in the open doorway of the cabin, above the green mat behind the door. A new player stands in front of it. */
const grassInDoor = (page: Page) => page.locator('.world-host canvas').evaluate((element) => {
  const canvas = element as HTMLCanvasElement;
  const { data } = canvas.getContext('2d')!.getImageData(canvas.width / 2 - 36, canvas.height / 2 - 140, 72, 44);
  let count = 0;
  for (let index = 0; index < data.length; index += 4) if (data[index + 1] > data[index] + 30 && data[index + 1] > data[index + 2] + 30) count += 1;
  return count;
});

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('the closed door stops the player, and the roof opens up while the player is inside', async ({ page }) => {
  await enterWith(page, {});
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => { const { facing, walking } = await player(page); return `${facing} ${walking}`; }).toBe('back false');
  await page.keyboard.up('ArrowUp');
  expect((await player(page)).y).toBeGreaterThan(house!.y);
  expect(await rug(page)).toBe(0);
  await goIn(page);
  await expect.poll(() => rug(page)).toBeGreaterThan(3000);
  await expect(page.getByRole('button', { name: 'Buka pintu' })).toBeHidden();
  await hold(page, 'ArrowDown', ({ y }) => y > house!.y + 130);
  await expect.poll(() => rug(page)).toBe(0);
  await hold(page, 'ArrowUp', ({ y }) => y < house!.y + 60);
  await expect(page.getByRole('button', { name: 'Buka pintu' }), 'the door has closed again').toBeVisible();
});

test('the room shows through the open door', async ({ page }) => {
  await enterWith(page, {});
  await page.getByRole('button', { name: 'Buka pintu' }).click();
  await expect(page.getByRole('button', { name: 'Buka pintu' })).toBeHidden();
  // Until the door has turned.
  await page.waitForTimeout(900);
  expect(await grassInDoor(page)).toBe(0);
});

/** From the front of the house to the rack, and opens it. */
async function openRack(page: Page) {
  await goIn(page);
  await hold(page, 'ArrowUp', ({ y }) => y < TOP + 300);
  await hold(page, 'ArrowRight', ({ x }) => x > LEFT + 340);
  await page.keyboard.press('KeyE');
  await expect(page.locator('.slot-grid.rack .slot-box')).toHaveCount(3);
}

test('a new player takes the rod from the rack, holds it, and puts it back in another place', async ({ page }) => {
  await enterWith(page, {});
  await openRack(page);
  await slot(page, 'rack', 0).click();
  await button(page, 'Ambil').click();
  expect(await belongings(page)).toMatchObject({ bar: { 0: 'rod-wood 1' }, rack: {}, hand: null });
  await page.keyboard.press('Escape');

  await button(page, 'Pegang Pancing Kayu').click();
  await button(page, 'Lepas Pancing Kayu').click();
  await expect(button(page, 'Pegang Pancing Kayu')).toBeVisible();
  await page.keyboard.press('Digit1');
  await expect(button(page, 'Lepas Pancing Kayu')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ hand: 0 });

  await page.getByRole('button', { name: 'Rak pancing' }).click();
  await slot(page, 'bar', 0).click();
  await slot(page, 'rack', 2).click();
  await expect(slot(page, 'rack', 2).locator('img')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bar: {}, bag: {}, rack: { 2: 'rod-wood 1' }, hand: null });
});

test('the rack changes rods, and takes nothing else', async ({ page }) => {
  // As the version before the rack had slots saved it.
  await enterWith(page, { schemaVersion: 3, coins: 5, bag: [{ id: 'koi', count: 2 }], bar: [{ id: 'rod-wood', count: 1 }, { id: 'rod-steel', count: 1 }], chest: [], hand: 1, rack: ['rod-bamboo'] });
  await openRack(page);
  expect(await belongings(page)).toMatchObject({ rack: { 1: 'rod-bamboo 1' } });
  await slot(page, 'bar', 1).click();
  await slot(page, 'rack', 1).click();
  expect(await belongings(page)).toMatchObject({ bar: { 0: 'rod-wood 1', 1: 'rod-bamboo 1' }, rack: { 1: 'rod-steel 1' }, hand: null });
  await slot(page, 'bar', 0).dblclick();
  expect(await belongings(page)).toMatchObject({ bar: { 1: 'rod-bamboo 1' }, rack: { 0: 'rod-wood 1', 1: 'rod-steel 1' } });

  // A fish does not go there, neither to a free place nor in exchange for a rod.
  await slot(page, 'bag', 0).click();
  await expect(button(page, 'Khusus pancing')).toBeDisabled();
  await slot(page, 'rack', 2).click();
  await slot(page, 'rack', 0).click();
  await slot(page, 'bag', 0).click();
  await slot(page, 'bag', 0).dblclick();
  expect(await belongings(page)).toEqual({ coins: 5, hand: null, bag: { 0: 'koi 2' }, bar: { 1: 'rod-bamboo 1' }, chest: {}, rack: { 0: 'rod-wood 1', 1: 'rod-steel 1' } });
});

test('the axe waits in the block in front of the house, and there is never a second one', async ({ page }) => {
  // A save that was changed by hand.
  await enterWith(page, { schemaVersion: 6, coins: 0, level: 1, farm: {}, bag: [{ id: 'axe-old', count: 3 }], bar: [], chest: [{ id: 'axe-old', count: 1 }], rack: [], hand: null });
  const all = async () => { const { bag, bar, chest } = await belongings(page); return [bag, bar, chest].flatMap((place) => Object.values(place)); };
  expect(await all()).toEqual(['axe-old 1']);

  await enterWith(page, {});
  await hold(page, 'ArrowRight', ({ x }) => x > axe![0] - 60);
  await page.getByRole('button', { name: 'Ambil kapak' }).click();
  await expect(page.getByText(/^Dapat Kapak Tua!/)).toBeVisible();
  await expect(button(page, 'Lepas Kapak Tua'), 'in the hand right away').toBeVisible();
  expect(await belongings(page)).toMatchObject({ bar: { 0: 'axe-old 1' }, hand: 0 });
  await page.getByRole('button', { name: 'Taruh kapak' }).click();
  await expect(page.getByRole('button', { name: 'Ambil kapak' })).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bar: {}, bag: {}, hand: null });
});

test('things go into the chest and come out again, and none of them gets lost', async ({ page }) => {
  // As the version before the chest saved it.
  await enterWith(page, { schemaVersion: 1, coins: 12, fish: { mujair: 3, koi: 1 }, rods: ['rod-wood'], holding: 'rod-wood' });
  await goIn(page);
  await hold(page, 'ArrowDown', ({ y }) => y > TOP + 518);
  await hold(page, 'ArrowRight', ({ x }) => x > LEFT + 450);
  await page.getByRole('button', { name: 'Buka kotak' }).click();
  expect(await belongings(page)).toEqual({ coins: 12, hand: 0, rack: {}, bag: { 0: 'mujair 3', 1: 'koi 1' }, bar: { 0: 'rod-wood 1' }, chest: {} });
  await expect(page.locator('.slot-grid.chest .slot-box')).toHaveCount(20);
  await expect(page.locator('.slot-grid.bag .slot-box')).toHaveCount(12);

  // To a place of one's own choice, with the button, and by pressing twice.
  await slot(page, 'bag', 0).click();
  await slot(page, 'chest', 7).click();
  await slot(page, 'bar', 0).click();
  await button(page, 'Simpan').click();
  await slot(page, 'bag', 1).dblclick();
  expect(await belongings(page)).toEqual({ coins: 12, hand: null, rack: {}, bag: {}, bar: {}, chest: { 0: 'rod-wood 1', 1: 'koi 1', 7: 'mujair 3' } });
  await slot(page, 'chest', 1).click();
  await button(page, 'Ambil').click();
  expect(await belongings(page)).toMatchObject({ bag: { 0: 'koi 1' }, chest: { 0: 'rod-wood 1', 7: 'mujair 3' } });
  await button(page, 'Simpan semua').click();
  expect(await belongings(page)).toMatchObject({ bag: {}, chest: { 0: 'rod-wood 1', 1: 'koi 1', 7: 'mujair 3' } });
  await button(page, 'Ambil semua').click();
  await page.keyboard.press('Escape');
  expect(await belongings(page)).toEqual({ coins: 12, hand: null, rack: {}, bag: { 0: 'rod-wood 1', 1: 'koi 1', 2: 'mujair 3' }, bar: {}, chest: {} });
});

test('the wardrobe leads to the clothes, and back to the same place in the house', async ({ page }) => {
  await enterWith(page, {});
  await goIn(page);
  await hold(page, 'ArrowUp', ({ y }) => y < TOP + 300);
  await hold(page, 'ArrowLeft', ({ x }) => x < LEFT + 240);
  const before = await player(page);
  await page.getByRole('button', { name: 'Buka lemari' }).click();
  await expect(page.getByRole('heading', { name: 'Lemari' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Kategori' }).getByRole('button', { name: 'Baju', exact: true }).click();
  await page.getByRole('button', { name: 'Sweater 97' }).click();
  await expect(button(page, 'Kembali ke rumah')).toHaveCount(0);
  await button(page, 'Pakai item').click();
  await expect(page.locator('.world-host')).toHaveAttribute('data-ready', 'true', { timeout: 45_000 });
  const { x, y, map } = await player(page);
  expect([x, y, map]).toEqual([before.x, before.y, 'plot']);
  await expect.poll(() => rug(page), 'the roof is still open').toBeGreaterThan(3000);
  await expect(page.getByRole('button', { name: 'Buka lemari' })).toBeVisible();
});
