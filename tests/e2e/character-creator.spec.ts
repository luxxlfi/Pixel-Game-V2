import { expect, test } from '@playwright/test';
import { button, openGame, press, reopenGame } from './characters';
import { enterWorld } from './walking';
import { leaveWardrobe, openClothes, openCreator, openWardrobe } from './wardrobe';

test('creator renders the original UI and Phaser previews the existing PNG assets', async ({ page }) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const failedPngResponses: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('response', (response) => {
    if (response.url().includes('.png') && !response.ok()) failedPngResponses.push(`${response.status()} ${response.url()}`);
  });

  await openGame(page);
  await expect(page.getByRole('heading', { name: 'Buat Karakter' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Cewek/ })).toBeVisible();
  await expect(page.locator('.phaser-host canvas')).toHaveCount(1);
  await expect.poll(() => page.locator('.phaser-host canvas').evaluate((canvas) => {
    const context = (canvas as HTMLCanvasElement).getContext('2d');
    if (!context) return 0;
    const pixels = context.getImageData(0, 0, (canvas as HTMLCanvasElement).width, (canvas as HTMLCanvasElement).height).data;
    let count = 0;
    for (let index = 3; index < pixels.length; index += 4) if (pixels[index] > 0) count += 1;
    return count;
  })).toBeGreaterThan(100);
  await expect(page.locator('.hair-choices .choice')).toHaveCount(4);
  await expect.poll(() => failedPngResponses).toEqual([]);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('the creator only has hair, skin colour, eyes and mouth; clothes, hats and accessories are in the wardrobe of the house', async ({ page }) => {
  await openGame(page);
  await expect(page.getByRole('region', { name: 'Pilihan tampilan' }).getByRole('heading')).toHaveText(['Gaya Rambut', 'Warna Rambut', 'Kilau Rambut', 'Warna Kulit', 'Mata', 'Mulut']);
  await expect(page.getByRole('navigation')).toHaveCount(0);

  await openWardrobe(page);
  const tabs = page.getByRole('navigation', { name: 'Kategori' }).getByRole('button');
  await expect(tabs).toHaveText(['Topi', 'Baju', 'Celana', 'Sepatu', 'Aksesori']);
  await expect(page.locator('.book-footer').getByRole('button')).toHaveText(['Reset', 'Pakai item']);
  await tabs.filter({ hasText: 'Aksesori' }).click();
  await expect(page.getByRole('region', { name: 'Katalog item' }).getByRole('heading')).toHaveText(['Kacamata', 'Aksesori']);

  await tabs.filter({ hasText: 'Topi' }).click();
  await page.getByRole('button', { name: 'Kupluk Inggris', exact: true }).click();
  await expect(page.locator('.status')).toContainText('Klik lagi untuk melepas.');
  // In the creator there is nothing to click for that.
  await openCreator(page);
  await expect(page.locator('.status')).toHaveText('Pilih opsi untuk menyusun karaktermu.');
});

test('new characters start in a T-shirt, shorts and flip-flops, and what is taken off stays off', async ({ page }) => {
  const starters = { Baju: 'Kaos Hitam', Celana: 'Celana Hitam', Sepatu: 'Sandal Jepit' };
  const expectWorn = async (worn: string[]) => {
    for (const [tab, name] of Object.entries(starters)) {
      await openClothes(page, tab);
      await expect(button(page, name)).toHaveAttribute('aria-pressed', String(worn.includes(name)));
    }
  };
  await openGame(page);
  await expectWorn(Object.values(starters));
  await openCreator(page);
  await press(page, 'Cowok');
  await expectWorn(Object.values(starters));

  await press(page, 'Sandal Jepit');
  await leaveWardrobe(page);
  await reopenGame(page);
  await expectWorn(['Kaos Hitam', 'Celana Hitam']);
  // She did not take hers off.
  await openCreator(page);
  await press(page, 'Cewek');
  await expectWorn(Object.values(starters));
});

test('gender, direction, height, and cosmetic choices update the active UI state', async ({ page }) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  await openGame(page);

  await page.getByRole('button', { name: /Cowok/ }).click();
  await expect(page.getByRole('button', { name: /Cowok/ })).toHaveClass(/active/);
  await page.getByRole('button', { name: 'Tampak kanan' }).click();
  await expect(page.getByRole('button', { name: 'Tampak kanan' })).toHaveClass(/active/);
  await page.getByRole('button', { name: 'Tinggi', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tinggi', exact: true })).toHaveClass(/active/);

  await page.getByRole('button', { name: /Berkilau/ }).click();
  await expect(page.getByRole('button', { name: /Berkilau/ })).toHaveClass(/active/);
  await page.getByRole('button', { name: /Terbuka/ }).click();
  await expect(page.getByRole('button', { name: /Terbuka/ })).toHaveClass(/active/);
  await page.getByRole('button', { name: 'Ikal', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Ikal', exact: true })).toHaveClass(/active/);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});

test('three slots save and reload independently and legacy slot data remains readable', async ({ page }) => {
  await openGame(page);

  await page.getByRole('button', { name: /Cewek/ }).click();
  await page.getByRole('button', { name: 'Pendek', exact: true }).click();
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();

  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByRole('button', { name: /Cowok/ }).click();
  await page.getByRole('button', { name: 'Tinggi', exact: true }).click();
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();

  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.getByRole('button', { name: 'Sedang', exact: true }).click();
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();

  const savedSlots = await page.evaluate(() => [1, 2, 3].map((slot) => localStorage.getItem(`pixel-world:character-slot:${slot}`)));
  expect(savedSlots.every(Boolean)).toBe(true);

  await page.getByRole('button', { name: '1', exact: true }).click();
  await page.getByRole('button', { name: 'Muat' }).click();
  await expect(page.getByRole('button', { name: /Cewek/ })).toHaveClass(/active/);
  await expect(page.getByRole('button', { name: 'Pendek', exact: true })).toHaveClass(/active/);

  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByRole('button', { name: 'Muat' }).click();
  await expect(page.getByRole('button', { name: /Cowok/ })).toHaveClass(/active/);
  await expect(page.getByRole('button', { name: 'Tinggi', exact: true })).toHaveClass(/active/);

  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.getByRole('button', { name: 'Muat' }).click();
  await expect(page.getByRole('button', { name: /Cowok/ })).toHaveClass(/active/);
  await expect(page.getByRole('button', { name: 'Sedang', exact: true })).toHaveClass(/active/);

  await page.getByRole('button', { name: '2', exact: true }).click();

  await page.evaluate(() => {
    localStorage.setItem('pixel-world:character-slot:2', JSON.stringify({
      gender: 'female', height: 'short', selections: { hair: 'Bob', eyes: 'Berkilau', mouth: 'Cemberut' }, equipped: { keepThis: 'legacy-value' },
    }));
  });
  await page.getByRole('button', { name: 'Muat' }).click();
  await expect(page.getByRole('button', { name: /Cewek/ })).toHaveClass(/active/);
  await expect(page.getByRole('button', { name: 'Pendek', exact: true })).toHaveClass(/active/);
  await expect(page.getByRole('button', { name: /Berkilau/ })).toHaveClass(/active/);
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem('pixel-world:character-slot:2') ?? 'null'));
  expect(migrated.schemaVersion).toBe(2);
  expect(migrated.equipped.keepThis).toBe('legacy-value');
});

test('randomize, reset, and confirm lead to the start menu without inventing clothes', async ({ page }) => {
  await openGame(page);
  await page.getByRole('button', { name: 'Acak' }).click();
  await expect(page.locator('.status')).toContainText('diacak');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByRole('button', { name: /Cewek/ })).toHaveClass(/active/);
  await expect(page.getByRole('button', { name: 'Sedang', exact: true })).toHaveClass(/active/);

  await page.getByRole('button', { name: 'Simpan dan lanjut' }).click();
  await expect(page.getByRole('img', { name: 'Karakter kamu' })).toBeVisible();
  await enterWorld(page);
  await openClothes(page, 'Topi');
  await expect(page.getByRole('region', { name: 'Topi' }).getByRole('button')).toHaveAttribute('aria-pressed', 'false');
});
