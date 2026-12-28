import { expect, test, type Page } from '@playwright/test';
import { HAIRSTYLES, openGame, reopenGame } from './characters';
import { openClothes } from './wardrobe';

const canvas = (page: Page) => page.locator('.phaser-host canvas');

/** Picture of the character, plus how many of its pixels have exactly the given colours. */
function readCharacter(page: Page, colors: string[] = []) {
  return canvas(page).evaluate((element, wanted) => {
    const target = element as HTMLCanvasElement;
    const pixels = target.getContext('2d')!.getImageData(0, 0, target.width, target.height).data;
    const counts = Object.fromEntries(wanted.map((color) => [color, 0]));
    let opaque = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      if (pixels[index + 3] < 200) continue;
      opaque += 1;
      const color = `#${[0, 1, 2].map((offset) => pixels[index + offset].toString(16).padStart(2, '0')).join('')}`;
      if (color in counts) counts[color] += 1;
    }
    return { picture: target.toDataURL(), counts, opaque };
  }, colors);
}

async function open(page: Page) {
  await openGame(page);
  await expect.poll(async () => (await readCharacter(page)).opaque).toBeGreaterThan(15_000);
}

test('hair colour repaints the hair in every direction and can be undone', async ({ page }) => {
  await open(page);
  for (const direction of ['depan', 'kanan', 'belakang', 'kiri']) {
    await page.getByRole('button', { name: `Tampak ${direction}` }).click();
    await page.getByRole('button', { name: 'Warna asli' }).click();
    await expect.poll(async () => (await readCharacter(page, ['#5a86cc'])).counts['#5a86cc']).toBe(0);
    const original = await readCharacter(page);
    await page.getByRole('button', { name: 'Biru', exact: true }).click();
    await expect.poll(async () => (await readCharacter(page, ['#5a86cc'])).counts['#5a86cc']).toBeGreaterThan(1_000);
    expect((await readCharacter(page)).opaque).toBe(original.opaque);
    await page.getByRole('button', { name: 'Warna asli' }).click();
    await expect.poll(async () => (await readCharacter(page)).picture).toBe(original.picture);
  }
});

test('hair ties keep their own colour when the hair is recoloured', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Kuncir Dua' }).click();
  await expect.poll(async () => (await readCharacter(page, ['#f18f9b'])).counts['#f18f9b']).toBeGreaterThan(1_000);
  const ties = (await readCharacter(page, ['#cf9bda'])).counts['#cf9bda'];
  expect(ties).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Hijau', exact: true }).click();
  await expect.poll(async () => (await readCharacter(page, ['#6f9150'])).counts['#6f9150']).toBeGreaterThan(1_000);
  const recoloured = await readCharacter(page, ['#cf9bda', '#f18f9b']);
  expect(recoloured.counts).toEqual({ '#cf9bda': ties, '#f18f9b': 0 });
});

test('a custom colour and highlight survive saving and loading', async ({ page }) => {
  await open(page);
  await page.getByLabel('Warna rambut: pilih warna sendiri').fill('#12ab9c');
  await page.getByRole('button', { name: 'Pink muda' }).click();
  await expect.poll(async () => (await readCharacter(page, ['#12ab9c'])).counts['#12ab9c']).toBeGreaterThan(1_000);
  const styled = await readCharacter(page);
  await page.getByRole('button', { name: 'Simpan', exact: true }).click();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByRole('button', { name: 'Warna asli' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await readCharacter(page, ['#12ab9c'])).counts['#12ab9c']).toBe(0);

  await reopenGame(page);
  // The game opens with the character in slot 1, so start over before loading it.
  await page.getByRole('button', { name: 'Reset' }).click();
  await page.getByRole('button', { name: 'Muat' }).click();
  await expect(page.getByRole('button', { name: 'Pink muda' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Warna rambut: pilih warna sendiri')).toHaveValue('#12ab9c');
  await expect.poll(async () => (await readCharacter(page)).picture).toBe(styled.picture);

  // The wardrobe draws its own preview and must show the same hair.
  await openClothes(page, 'Baju');
  await expect.poll(async () => (await readCharacter(page)).picture).toBe(styled.picture);
});

test('an invalid stored colour falls back to the original artwork', async ({ page }) => {
  await open(page);
  await page.evaluate(() => localStorage.setItem('pixel-world:character-slot:1', JSON.stringify({ gender: 'female', hairColor: 'red;}', hairHighlight: 5 })));
  await page.getByRole('button', { name: 'Muat' }).click();
  await expect(page.locator('.status')).toContainText('dimuat');
  await expect(page.getByRole('button', { name: 'Warna asli' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Tanpa kilau warna' })).toHaveAttribute('aria-pressed', 'true');
});

test('every option button shows a picture', async ({ page }) => {
  await open(page);
  for (const [gender, styles] of Object.entries(HAIRSTYLES)) {
    await page.getByRole('button', { name: gender, exact: true }).click();
    // Four eyes and four mouths come after the hairstyles.
    await expect(page.locator('.choice canvas')).toHaveCount(styles.length + 8);
    await expect.poll(() => page.locator('.choice canvas').evaluateAll((elements) => elements.filter((element) => {
      const target = element as HTMLCanvasElement;
      return target.getContext('2d')!.getImageData(0, 0, target.width, target.height).data.some((value) => value > 0);
    }).length)).toBe(styles.length + 8);
  }
});

for (const [width, height] of [[1440, 810], [1280, 720], [820, 1180], [390, 844], [320, 640]]) {
  test(`layout fits a ${width}x${height} screen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const size = await page.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }));
    expect(size.width).toBeLessThanOrEqual(width);
    if (width > 1120) expect(size.height).toBeLessThanOrEqual(height);
  });
}
