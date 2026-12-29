import { expect, test, type Page } from '@playwright/test';
import { LOADING, OFTEN } from './walking';

/** A small phone held upright, below the bar of its browser. */
const [WIDTH, HEIGHT] = [375, 640];
test.use({ viewport: { width: WIDTH, height: HEIGHT }, hasTouch: true, isMobile: true });

const game = (page: Page) => page.frameLocator('iframe[title="Sanverse"]');

/** The middle of something in the game, in the game's own page. */
const middle = (page: Page, selector: string) => game(page).locator(selector).first().evaluate((element) => {
  const { x, y, width, height } = element.getBoundingClientRect();
  return [x + width / 2, y + height / 2];
});

/** The place on the upright screen where the turned game shows a place of its page. */
const turned = ([x, y]: number[]): [number, number] => [WIDTH - y, x];

const player = (page: Page) => game(page).locator('.world-host').evaluate((host) => {
  const { x, y, facing } = (host as HTMLElement).dataset;
  return { x: Number(x), y: Number(y), facing };
});

/** Presses the button of Blue, who talks to every new player, until he has said everything. */
async function hearOut(page: Page) {
  const next = game(page).locator('.talk .button');
  await expect(next).toBeVisible();
  while (await next.count()) await next.evaluateAll(([button]) => (button as HTMLElement | undefined)?.click());
}

async function enterWorld(page: Page) {
  await page.goto('/');
  const tap = async (selector: string) => {
    await expect(game(page).locator(selector).first()).toBeVisible();
    await page.touchscreen.tap(...turned(await middle(page, selector)));
  };
  await tap('.title-button.main');
  await game(page).getByLabel('Nama Karakter').fill('Budi');
  await tap('.book-footer > .button.green');
  await tap('.title-button.main');
  await expect(game(page).locator('.world-host')).toHaveAttribute('data-ready', 'true', LOADING);
  await hearOut(page);
  return tap;
}

test('a phone held upright shows the game on its side, and a finger presses what it touches', async ({ page }) => {
  const tap = await enterWorld(page);
  expect(await game(page).locator('html').evaluate(() => [window.innerWidth, window.innerHeight])).toEqual([HEIGHT, WIDTH]);
  // The frame fills the screen, and nothing can be scrolled away.
  expect(await page.locator('iframe').boundingBox()).toEqual({ x: 0, y: 0, width: WIDTH, height: HEIGHT });
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([WIDTH, HEIGHT]);
  await tap('.bag-button');
  await expect(game(page).getByRole('dialog', { name: 'Tas' })).toBeVisible();
});

test('the button for the full screen takes the whole page, so that the game stays turned', async ({ page }) => {
  await page.goto('/');
  const button = (name: string) => game(page).getByRole('button', { name, exact: true });
  await expect(button('Pengaturan')).toBeVisible();
  await page.touchscreen.tap(...turned(await middle(page, '.title-button:not(.main)')));
  await expect(button('Nyalakan')).toBeVisible();
  await page.touchscreen.tap(...turned(await middle(page, '.setting-row .button')));
  await expect(button('Matikan')).toBeVisible();
  expect(await page.evaluate(() => document.fullscreenElement?.tagName)).toBe('HTML');
  expect(await game(page).locator('html').evaluate(() => window.innerWidth > window.innerHeight)).toBe(true);
});

test('the arrows move the player the way they point on the turned screen, and the game goes on when the phone is turned', async ({ page }) => {
  await enterWorld(page);
  const [x, y] = await middle(page, '.walk-pad');
  const start = await player(page);
  await page.mouse.move(...turned([x, y + 54]));
  await page.mouse.down();
  await expect.poll(async () => (await player(page)).y - start.y, OFTEN).toBeGreaterThan(60);
  await page.mouse.move(...turned([x + 54, y]));
  await expect.poll(async () => (await player(page)).x - start.x, OFTEN).toBeGreaterThan(30);
  expect((await player(page)).facing).toBe('right');
  await page.mouse.up();
  await expect(game(page).locator('.world-host')).toHaveAttribute('data-walking', 'false');
  const before = await player(page);
  await page.setViewportSize({ width: 740, height: 340 });
  await expect.poll(() => game(page).locator('html').evaluate(() => [window.innerWidth, window.innerHeight])).toEqual([740, 340]);
  expect(await page.locator('iframe').evaluate((frame) => getComputedStyle(frame).transform)).toBe('none');
  expect(await player(page)).toEqual(before);
});

for (const [width, height] of [[553, 375], [664, 390], [785, 412]]) {
  test(`on a phone of ${width} x ${height}, everything has its place and nothing covers something else`, async ({ page }) => {
    // Upright, so the game gets the other way round.
    await page.setViewportSize({ width: height, height: width });
    await page.goto('/');
    /** Things that are not whole on the screen, and pairs that lie on top of each other. */
    const troubles = (selector: string) => game(page).locator(selector).evaluateAll((elements) => {
      const boxes = elements.map((element) => ({ name: element.className || element.textContent!, box: element.getBoundingClientRect() })).filter(({ box }) => box.width > 0);
      const outside = boxes.filter(({ box }) => Math.min(box.left, box.top, window.innerWidth - box.right, window.innerHeight - box.bottom) < 0);
      const pairs = boxes.flatMap((one, index) => boxes.slice(index + 1).filter((other) => one.box.left < other.box.right && other.box.left < one.box.right && one.box.top < other.box.bottom && other.box.top < one.box.bottom).map((other) => `${one.name} on ${other.name}`));
      return [...outside.map(({ name }) => `${name} outside`), ...pairs];
    });
    const button = (name: string) => game(page).getByRole('button', { name, exact: true });
    await expect(button('Mulai Game')).toBeVisible();
    expect(await troubles('.title-button, .title-toggle, .title-logo')).toEqual([]);
    await button('Mulai Game').evaluate((element: HTMLElement) => element.click());
    await expect(button('Simpan dan lanjut')).toBeVisible();
    // The character and the choices at the same time
    expect(await troubles('.sign, .stage, .view-controls, .stage-actions .button, .page, .book-footer .button, .slot')).toEqual([]);
    await game(page).getByLabel('Nama Karakter').fill('Budi');
    await button('Simpan dan lanjut').evaluate((element: HTMLElement) => element.click());
    await expect(game(page).locator('.title-character[data-ready]')).toBeVisible();
    expect(await troubles('.title-button, .title-toggle, .title-logo')).toEqual([]);
    await button('Mulai Game').evaluate((element: HTMLElement) => element.click());
    await expect(game(page).locator('.world-host')).toHaveAttribute('data-ready', 'true', LOADING);
    await expect(game(page).locator('.talk-box')).toBeVisible();
    expect(await troubles('.talk-box, .menu-button, .level-plate, .world-coins, .bag-button, .zoom-button, .mini-map')).toEqual([]);
    await hearOut(page);
    await expect(button('Buka pintu')).toBeVisible();
    expect(await troubles('.menu-button, .level-plate, .goal-note, .world-note, .world-coins, .bag-button, .zoom-button, .mini-map, .walk-pad, .hot-bar, .world-actions .button')).toEqual([]);
  });
}
