import { expect, test, type Page } from '@playwright/test';
import { button, openCatalogue, openGame } from './characters';
import { enterWorld, hold, player, worldReady } from './walking';

const scenery = (page: Page) => page.locator('.title-scenery canvas');
/** The moving picture behind the menu, as it is at this moment. */
const picture = (page: Page) => scenery(page).evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
const heading = (page: Page) => page.getByRole('heading', { name: 'Buat Karakter' });

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('a new player makes a character first, and later starts right in the world', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Sanverse — Santai Universe');
  await expect(page.getByRole('img', { name: 'Sanverse, Santai Universe' })).toBeVisible();
  await button(page, 'Mulai Game').click();
  await expect(heading(page)).toBeVisible();
  // Going back without having finished the character does not count as having one.
  await button(page, 'Menu').click();
  await button(page, 'Mulai Game').click();
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  await page.reload();
  await button(page, 'Mulai Game').click();
  await worldReady(page);
});

test('new looks from the start menu are kept without passing through the catalogue', async ({ page }) => {
  await openGame(page);
  await openCatalogue(page, 'Baju');
  await page.goto('/');
  await button(page, 'Kustomisasi Karakter').click();
  await button(page, 'Kuncir Dua').click();
  await button(page, 'Menu').click();
  await expect(button(page, 'Mulai Game')).toBeVisible();
  await page.reload();
  await button(page, 'Kustomisasi Karakter').click();
  await expect(button(page, 'Kuncir Dua')).toHaveAttribute('aria-pressed', 'true');
});

test('leaves and birds move behind the menu', async ({ page }) => {
  await page.goto('/');
  await expect(scenery(page)).toHaveAttribute('data-ready', 'true');
  const first = await picture(page);
  await expect.poll(async () => (await picture(page)) !== first).toBe(true);
});

test('the picture stands still for players who do not want movement', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(scenery(page)).toHaveAttribute('data-ready', 'true');
  const first = await picture(page);
  await page.waitForTimeout(700);
  expect(await picture(page)).toBe(first);
});

test('the sound buttons and the settings show the same, and the choice stays', async ({ page }) => {
  await page.goto('/');
  const toggles = page.locator('.title-toggles');
  await toggles.getByRole('button', { name: 'Musik' }).click();
  await expect(toggles.getByRole('button', { name: 'Musik' })).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Pengaturan').click();
  const panel = page.getByRole('dialog', { name: 'Pengaturan' });
  await expect(panel.getByRole('slider', { name: 'Volume musik' })).toHaveValue('0');
  await panel.getByRole('slider', { name: 'Volume efek suara' }).fill('30');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await page.reload();
  await expect(toggles.getByRole('button', { name: 'Musik' })).toHaveAttribute('aria-pressed', 'false');
  await button(page, 'Pengaturan').click();
  await expect(panel.getByRole('slider', { name: 'Volume efek suara' })).toHaveValue('30');
  await panel.getByRole('button', { name: 'Musik' }).click();
  await expect(panel.getByRole('slider', { name: 'Volume musik' })).toHaveValue('50');
});

test('about, and leaving the game', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Tentang Game').click();
  await expect(page.getByRole('dialog', { name: 'Tentang Game' })).toContainText('Pak Jala');
  await button(page, 'Tutup').click();
  await button(page, 'Keluar').click();
  await expect(page.getByText('Sampai jumpa lagi!')).toBeVisible();
  await button(page, 'Balik ke menu').click();
  await expect(button(page, 'Mulai Game')).toBeVisible();
});

test('the menu in the world stops the player and leads on', async ({ page }) => {
  await openGame(page);
  await openCatalogue(page, 'Baju');
  await enterWorld(page);
  const menu = page.getByRole('navigation', { name: 'Menu', exact: true });
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await player(page)).walking).toBe(true);
  await page.keyboard.press('Escape');
  await expect(menu).toBeVisible();
  await expect.poll(async () => (await player(page)).walking).toBe(false);
  await page.keyboard.up('ArrowDown');
  const before = await player(page);
  // The arrows go through the menu now, not through the world.
  await expect(menu.getByRole('button', { name: 'Lanjut main' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('button', { name: 'Ubah karakter' })).toBeFocused();
  expect(await player(page)).toEqual(before);
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await button(page, 'Menu').click();
  await page.mouse.click(900, 500);
  await expect(menu).toBeHidden();
  for (const name of ['Cara main', 'Pengaturan']) {
    await button(page, 'Menu').click();
    await button(page, name).click();
    await expect(page.getByRole('dialog', { name })).toBeVisible();
    await button(page, 'Tutup').click();
    await expect(page.getByRole('dialog')).toBeHidden();
  }
  await button(page, 'Menu').click();
  await button(page, 'Lanjut main').click();
  await hold(page, 'ArrowDown', ({ y }) => y > before.y + 40);
});

for (const [name, viewport] of Object.entries({ 'an upright phone': { width: 360, height: 640 }, 'a phone on its side': { width: 740, height: 360 }, 'a small window': { width: 1024, height: 600 } })) {
  test(`every button of the start menu is in reach on ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const boxes = await page.locator('.title-screen button').evaluateAll((buttons) => buttons.map((element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left, top, right, bottom };
    }));
    expect(boxes).toHaveLength(7);
    for (const [index, box] of boxes.entries()) {
      expect(Math.min(box.left, box.top, viewport.width - box.right, viewport.height - box.bottom)).toBeGreaterThanOrEqual(0);
      expect(box.bottom - box.top).toBeGreaterThanOrEqual(44);
      for (const other of boxes.slice(index + 1)) expect(box.right <= other.left || other.right <= box.left || box.bottom <= other.top || other.bottom <= box.top).toBe(true);
    }
  });
}
