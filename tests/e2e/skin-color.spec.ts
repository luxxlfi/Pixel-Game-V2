import { expect, test, type Page } from '@playwright/test';
import { button, openUndressed, press, reopenGame } from './characters';
import { openClothes } from './wardrobe';

const picture = (page: Page) => page.locator('.phaser-host canvas').evaluate((element) => (element as HTMLCanvasElement).toDataURL());

/** Counts the pixels that differ between two pictures of a character with blue hair, and the plain skin that does not. */
function compare(page: Page, before: string, after: string) {
  return page.evaluate(async (urls) => {
    const [old, now] = await Promise.all(urls.map(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    }));
    const result = { skin: 0, others: 0, forgotten: 0 };
    for (let index = 0; index < old.length; index += 4) {
      const [red, green, blue] = old.subarray(index, index + 3);
      const light = Math.max(red, green, blue);
      const saturation = light && (light - Math.min(red, green, blue)) / light;
      const changed = [0, 1, 2, 3].some((offset) => old[index + offset] !== now[index + offset]);
      // The outline, the hair, and the grey clothes, which are in the lower half. The rim of the eyes may change: skin shines through it.
      const isOther = light < 50 || blue > red || (index > old.length / 2 && light < 225 && saturation < 0.13);
      if (changed) result[isOther ? 'others' : 'skin'] += 1;
      else if (Math.abs(red - 252) + Math.abs(green - 215) + Math.abs(blue - 204) < 9 && old[index + 3] > 200) result.forgotten += 1;
    }
    return result;
  }, [before, after]);
}

async function open(page: Page) {
  await openUndressed(page);
  await expect.poll(async () => (await picture(page)).length).toBeGreaterThan(9_000);
}

for (const gender of ['Cewek', 'Cowok']) {
  test(`skin colour repaints only the skin of ${gender}, from every side, and can be undone`, async ({ page }) => {
    await open(page);
    await press(page, gender);
    await press(page, 'Biru');
    for (const height of ['Sedang', 'Tinggi']) {
      await press(page, height);
      for (const direction of ['depan', 'kanan', 'belakang', 'kiri']) {
        await press(page, `Tampak ${direction}`);
        const original = await picture(page);
        await press(page, 'Kulit cokelat');
        const changes = await compare(page, original, await picture(page));
        expect(changes.skin, `${height}, ${direction}`).toBeGreaterThan(5_000);
        expect(changes, `${height}, ${direction}`).toMatchObject({ others: 0, forgotten: 0 });
        await press(page, 'Kulit asli');
        expect(await picture(page) === original, `${height}, ${direction}`).toBe(true);
      }
    }
  });
}

test('the option buttons show the chosen skin colour', async ({ page }) => {
  await open(page);
  /** For every button, how many pixels are close to #a66b45. */
  const brown = () => page.locator('.choice canvas').evaluateAll((elements) => elements.map((element) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return data.filter((value, index) => index % 4 === 0 && Math.abs(value - 166) + Math.abs(data[index + 1] - 107) + Math.abs(data[index + 2] - 69) < 9).length;
  }));
  expect(Math.max(...await brown())).toBeLessThan(100);
  for (const gender of ['Cewek', 'Cowok']) {
    await press(page, gender);
    await press(page, 'Kulit cokelat');
    await expect.poll(async () => Math.min(...await brown()), gender).toBeGreaterThan(1_000);
  }
});

test('the scalp between the braids follows the skin, not the hair', async ({ page }) => {
  await open(page);
  await press(page, 'Cowok');
  await press(page, 'Conrow');
  const count = (color: string) => page.locator('.phaser-host canvas').evaluate((element, wanted) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return data.filter((value, index) => index % 4 === 0 && (value << 16) + (data[index + 1] << 8) + data[index + 2] === wanted).length;
  }, parseInt(color, 16));
  for (const hairColor of ['Warna asli', 'Biru']) {
    await press(page, hairColor);
    for (const direction of ['depan', 'kanan', 'belakang', 'kiri']) {
      await press(page, `Tampak ${direction}`);
      await press(page, 'Kulit asli');
      const scalp = await count('d0987e');
      expect(scalp, `${hairColor}, ${direction}`).toBeGreaterThan(150);
      await press(page, 'Kulit cokelat');
      expect(await count('d0987e'), `${hairColor}, ${direction}`).toBe(0);
      expect(await count('894c2b'), `${hairColor}, ${direction}`).toBeGreaterThanOrEqual(scalp);
    }
  }
});

test('a custom skin colour survives saving and loading, and the wardrobe shows it', async ({ page }) => {
  await open(page);
  const original = await picture(page);
  await page.getByLabel('Warna kulit: pilih warna sendiri').fill('#7ec8a9');
  await expect(page.locator('.status')).toHaveText('Warna kulit diganti.');
  await expect.poll(async () => (await picture(page)) === original).toBe(false);
  const styled = await picture(page);
  await press(page, 'Simpan');
  await press(page, 'Reset');
  await expect(button(page, 'Kulit asli')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await picture(page)) === original).toBe(true);

  await reopenGame(page);
  await expect(page.getByLabel('Warna kulit: pilih warna sendiri')).toHaveValue('#7ec8a9');
  await press(page, 'Reset');
  await press(page, 'Muat');
  await expect.poll(async () => (await picture(page)) === styled).toBe(true);
  await openClothes(page, 'Baju');
  await expect.poll(async () => (await picture(page)) === styled).toBe(true);
});

test('an invalid stored skin colour falls back to the original artwork', async ({ page }) => {
  await open(page);
  await page.evaluate(() => localStorage.setItem('pixel-world:character-slot:1', JSON.stringify({ gender: 'male', skinColor: 'url(x)' })));
  await press(page, 'Muat');
  await expect(page.locator('.status')).toContainText('dimuat');
  await expect(button(page, 'Kulit asli')).toHaveAttribute('aria-pressed', 'true');
});
