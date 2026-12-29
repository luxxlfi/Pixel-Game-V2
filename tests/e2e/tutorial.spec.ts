import { expect, test, type Page } from '@playwright/test';
import { button } from './characters';
import { CELL, enterWith, hold, saved, slot, worldReady } from './walking';

/** How many things Blue shows. */
const LESSONS = 8;
const one = (id: string) => ({ id, count: 1 });
/** A player who has done this many lessons. */
const learner = (tutorial: number, more: object) => ({ schemaVersion: 10, tutorial, coins: 0, xp: 0, level: 1, house: 1, farm: {}, water: 10, bag: [], bar: [one('rod-wood')], chest: [], chest2: [], shed: [one('hoe'), one('watering-can')], rack: [], hand: 0, ...more });

const talk = (page: Page) => page.getByRole('dialog', { name: 'Blue ngomong' });
const goal = (page: Page) => page.locator('.goal-note');
const bubble = (page: Page) => page.locator('.speech');

/** Lets Blue say everything. The first press for a line shows all of it, and the next one goes on. */
async function hearOut(page: Page) {
  while (await talk(page).isVisible()) await page.keyboard.press('KeyE');
}

/** Whether the whole bubble can be read. */
async function isReadable(page: Page) {
  const { x, y, width, height } = (await page.locator('.speech-box').boundingBox())!;
  const { width: wide, height: high } = page.viewportSize()!;
  return x >= 0 && y >= 0 && x + width <= wide && y + height <= high;
}

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('Blue comes to a new player, shows the first things, and leaves whoever wants to go on alone', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Mulai Game').click();
  await button(page, 'Simpan dan lanjut').click();
  await button(page, 'Mulai Game').click();
  await worldReady(page);
  await expect(talk(page)).toContainText('Eh, kamu juga orang luar yang masuk dunia ini, ya?');
  // The player listens and does not walk away.
  const before = await page.locator('.world-host').getAttribute('data-y');
  await page.keyboard.press('ArrowDown', { delay: 200 });
  expect(await page.locator('.world-host').getAttribute('data-y')).toBe(before);
  await hearOut(page);
  await expect(goal(page)).toContainText('Tutorial 1/8');
  await expect(goal(page)).toContainText('Ambil Pancing Kayu');

  await page.getByRole('button', { name: 'Buka pintu' }).click();
  await hold(page, 'ArrowUp', ({ y }) => y < 13 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 42.5 * CELL);
  await page.keyboard.press('KeyE');
  await slot(page, 'rack', 0).click();
  await button(page, 'Ambil').click();
  await page.keyboard.press('Escape');
  await expect(talk(page)).toContainText('Nah, itu dia pancingnya!');
  await hearOut(page);
  await expect(slot(page, 'bar', 0)).toHaveClass(/hint/);
  await page.keyboard.press('Digit1');
  await expect(talk(page)).toContainText('arahkan pancingmu ke air');
  await hearOut(page);
  await expect(goal(page)).toContainText('Tangkap 1 ikan');
  await expect(slot(page, 'bar', 0)).not.toHaveClass(/hint/);

  await goal(page).click();
  await expect(talk(page)).toContainText('arahkan pancingmu ke air');
  await button(page, 'Lewati tutorial').click();
  await button(page, 'Yakin lewati?').click();
  await expect(talk(page)).toContainText('jelajahi sendiri');
  await hearOut(page);
  await expect(goal(page)).toBeHidden();
  expect((await saved(page)).tutorial).toBe(LESSONS);
});

test('Blue walks ahead, comes back for a player who goes the wrong way, and stays at the goal', async ({ page }) => {
  await enterWith(page, learner(2, {}));
  await expect(bubble(page)).toContainText('Sini, ikutin aku!');
  // The pond is on the right.
  await hold(page, 'ArrowDown', ({ y }) => y > 24.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 22 * CELL);
  await expect(bubble(page)).toContainText('Sini, ikutin aku!');
  await hold(page, 'ArrowRight', ({ x }) => x > 46 * CELL);
  await expect(bubble(page)).toContainText('Arahkan pancingmu ke air, terus lempar!');
});

test('the wolf asks for food above its head, and Blue goes on once it has eaten', async ({ page }) => {
  await enterWith(page, learner(3, { bar: [one('rod-wood'), one('mujair')] }));
  await expect(goal(page)).toContainText('Serigala Putih');
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowDown', ({ y }) => y > 20.8 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 39.6 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 26.2 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 43 * CELL);
  // A busy computer lets the player walk too far down.
  await hold(page, 'ArrowUp', ({ y }) => y < 26.8 * CELL);
  await expect(bubble(page)).toContainText('Serigala Putih');
  await expect(bubble(page)).toContainText('Kamu bawa makanan apa hari ini?');
  expect(await isReadable(page)).toBe(true);
  await page.getByRole('button', { name: 'Kasih makan serigala' }).click();
  await expect(bubble(page), 'nothing stands above the panel').toBeHidden();
  await button(page, 'Kasih 1 Mujair').click();
  await page.keyboard.press('Escape');
  await expect(talk(page)).toContainText('nanti aku kasih hadiah');
  await hearOut(page);
  await expect(goal(page)).toContainText('Pancing beberapa ikan lagi');
  expect((await saved(page)).tutorial).toBe(4);
});

test('after the last lesson, Blue says goodbye and is to be found in the village', async ({ page }) => {
  const farm = Object.fromEntries(Array.from({ length: 80 }, (_, index) => [`1:${index % 10},${Math.floor(index / 10)}`, { crop: 'radish', step: 0, wet: null }]));
  await enterWith(page, learner(7, { xp: 60, level: 2, bar: [one('rod-wood'), one('hoe'), one('watering-can')], shed: [], hand: 2, farm }));
  await expect(goal(page)).toContainText('Tutorial 8/8');
  await hold(page, 'ArrowDown', ({ y }) => y > 24.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 30 * CELL);
  await hold(page, 'ArrowUp', ({ y }) => y < 21.5 * CELL);
  await page.keyboard.press('KeyE');
  await expect(talk(page)).toContainText('Keren!');
  await hearOut(page);
  await expect(goal(page)).toBeHidden();
  expect((await saved(page)).tutorial).toBe(LESSONS);

  await hold(page, 'ArrowDown', ({ y }) => y > 24.4 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 40.8 * CELL);
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowDown', ({ y }) => y > 20.8 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 39.6 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 26.2 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 36 * CELL);
  // He has something else to say each time.
  await expect(bubble(page)).toContainText(/Eh, ketemu lagi!|Santai aja|Lagi nyari apa/);
  await page.getByRole('button', { name: 'Ngobrol sama Blue' }).click();
  await expect(talk(page)).toContainText('Makin bagus pancingnya');
  await expect(button(page, 'Lewati tutorial')).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(talk(page)).toBeHidden();
});

test('the seller and the smith greet the player too', async ({ page }) => {
  await enterWith(page, learner(LESSONS, {}));
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await expect(bubble(page)).toBeHidden();
  await hold(page, 'ArrowDown', ({ y }) => y > 17.4 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 40.4 * CELL);
  await expect(bubble(page)).toContainText('Mau nanam apa hari ini?');
  await hold(page, 'ArrowLeft', ({ x }) => x < 21.6 * CELL);
  await expect(bubble(page)).toContainText('Pandai Besi');
  await expect(bubble(page)).toContainText('Bawa kayu, nggak?');
});

test('whoever has played before there was a tutorial does not get one', async ({ page }) => {
  await enterWith(page, { ...learner(0, { coins: 40 }), schemaVersion: 9, tutorial: undefined });
  expect((await saved(page)).tutorial).toBe(LESSONS);
  await expect(goal(page)).toBeHidden();
  await page.evaluate((save) => localStorage.setItem('pixel-world:progress', save), JSON.stringify({ ...learner(0, { bar: [], rack: [one('rod-wood')], hand: null }), schemaVersion: 9, tutorial: undefined }));
  await page.reload();
  await button(page, 'Mulai Game').click();
  await expect(talk(page), 'an old save of somebody who has done nothing yet').toContainText('Eh, kamu juga orang luar');
});
