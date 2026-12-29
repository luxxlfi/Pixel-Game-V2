import { expect, test, type Page } from '@playwright/test';
import { button } from './characters';
import { LOADING, OFTEN, player } from './walking';

/** A small phone held upright, below the bar of its browser. */
test.use({ viewport: { width: 375, height: 640 }, hasTouch: true, isMobile: true });

const advice = (page: Page) => page.getByText('Paling enak main miring.');

/** Presses the button of Blue, who talks to every new player, until he has said everything. */
async function hearOut(page: Page) {
  const next = page.locator('.talk .button');
  await expect(next).toBeVisible();
  while (await next.count()) await next.evaluateAll(([one]) => (one as HTMLElement | undefined)?.click());
}

async function makeCharacter(page: Page) {
  await button(page, 'Mulai Game').tap();
  await page.getByLabel('Nama Karakter').fill('Budi');
  await button(page, 'Simpan dan lanjut').tap();
  await expect(page.locator('.title-character[data-ready]')).toBeVisible();
}

test('a phone may be held upright, is advised to be turned, and the game goes on when it is', async ({ page }) => {
  await page.goto('/');
  await expect(advice(page)).toBeVisible();
  await makeCharacter(page);
  await expect(advice(page)).toBeVisible();
  await button(page, 'Mulai Game').tap();
  await expect(page.locator('.world-host')).toHaveAttribute('data-ready', 'true', LOADING);
  await hearOut(page);

  const start = await player(page);
  const pad = (await page.locator('.walk-pad').boundingBox())!;
  const [x, y] = [pad.x + pad.width / 2, pad.y + pad.height / 2];
  await page.mouse.move(x, y + 54);
  await page.mouse.down();
  await expect.poll(async () => (await player(page)).y - start.y, OFTEN).toBeGreaterThan(60);
  await page.mouse.up();
  await expect(page.locator('.world-host')).toHaveAttribute('data-walking', 'false');
  // Nothing can be scrolled away.
  expect(await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])).toEqual([375, 640]);

  const before = await player(page);
  await page.setViewportSize({ width: 740, height: 340 });
  await expect.poll(() => page.locator('.world-host canvas').evaluate((canvas) => canvas.getBoundingClientRect().width)).toBe(740);
  expect(await player(page)).toEqual(before);
  await button(page, 'Tas').tap();
  await expect(page.getByRole('dialog', { name: 'Tas' })).toBeVisible();
});

test('the advice is only for phones that are held upright', async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 340 });
  await page.goto('/');
  await expect(button(page, 'Mulai Game')).toBeVisible();
  await expect(advice(page)).toBeHidden();
  await page.setViewportSize({ width: 375, height: 640 });
  await expect(advice(page)).toBeVisible();
});

for (const [width, height] of [[320, 568], [360, 600], [390, 664], [412, 785], [553, 375], [664, 390], [785, 412]]) {
  test(`on a phone of ${width} x ${height}, everything has its place and nothing covers something else`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    /** Things that are not whole on the screen, and pairs that lie on top of each other. */
    const troubles = (selector: string) => page.locator(selector).evaluateAll((elements) => {
      const boxes = elements.map((element) => ({ name: element.className || element.textContent!, box: element.getBoundingClientRect() })).filter(({ box }) => box.width > 0);
      const outside = boxes.filter(({ box }) => Math.min(box.left, box.top, window.innerWidth - box.right, window.innerHeight - box.bottom) < 0);
      const pairs = boxes.flatMap((one, index) => boxes.slice(index + 1).filter((other) => one.box.left < other.box.right && other.box.left < one.box.right && one.box.top < other.box.bottom && other.box.top < one.box.bottom).map((other) => `${one.name} on ${other.name}`));
      return [...outside.map(({ name }) => `${name} outside`), ...pairs];
    });
    const title = '.title-button, .title-toggle, .title-logo, .account-plate, .title-version, .turn-tip';
    await expect(button(page, 'Mulai Game')).toBeVisible();
    expect(await troubles(title)).toEqual([]);
    await button(page, 'Mulai Game').tap();
    await expect(button(page, 'Simpan dan lanjut')).toBeVisible();
    // On its side, the character and the choices are there at the same time. Upright, the choices are below.
    const choices = width > height ? ', .page, .book-footer .button, .slot' : '';
    expect(await troubles(`.sign, .stage, .view-controls, .stage-actions .button${choices}`)).toEqual([]);
    await page.getByLabel('Nama Karakter').fill('Budi');
    await button(page, 'Simpan dan lanjut').tap();
    await expect(page.locator('.title-character[data-ready]')).toBeVisible();
    expect(await troubles(title)).toEqual([]);
    await button(page, 'Mulai Game').tap();
    await expect(page.locator('.world-host')).toHaveAttribute('data-ready', 'true', LOADING);
    await expect(page.locator('.talk-box')).toBeVisible();
    // It comes in from below.
    await expect.poll(() => troubles('.talk-box, .menu-button, .level-plate, .world-coins, .zoom-button, .mini-map')).toEqual([]);
    await hearOut(page);
    await expect(button(page, 'Buka pintu')).toBeVisible();
    expect(await troubles('.menu-button, .level-plate, .goal-note, .world-note, .world-coins, .bag-button, .zoom-button, .mini-map, .walk-pad, .hot-bar, .world-actions .button')).toEqual([]);
  });
}
