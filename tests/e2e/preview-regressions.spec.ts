import { expect, test, type Page } from '@playwright/test';

/** Bounds of the opaque pixels in the preview canvas. */
function canvasBounds(page: Page) {
  return page.locator('.phaser-host canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const { width, height } = canvas;
    const pixels = canvas.getContext('2d')!.getImageData(0, 0, width, height).data;
    let left = width, right = -1, top = height, bottom = -1, count = 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (pixels[(y * width + x) * 4 + 3] < 200) continue;
        count += 1;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    return { left, right, top, bottom, count, width, height };
  });
}

for (const gender of ['Cewek', 'Cowok']) {
  test(`${gender}: full body is visible, centred and grounded in every direction and height`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: new RegExp(gender) }).click();
    for (const height of ['Pendek', 'Sedang', 'Tinggi']) {
      await page.locator('.height-options').getByRole('button', { name: height }).click();
      for (const direction of ['depan', 'kanan', 'belakang', 'kiri']) {
        await page.getByRole('button', { name: `Tampak ${direction}` }).click();
        await expect(async () => {
          const bounds = await canvasBounds(page);
          expect(bounds.count).toBeGreaterThan(15_000);
          expect(bounds.top).toBeGreaterThan(0);
          expect(Math.abs(bounds.bottom - 430)).toBeLessThanOrEqual(6);
          // Hair is symmetrical from the front and back, but hangs behind the head from the side.
          const tolerance = direction === 'depan' || direction === 'belakang' ? 6 : 20;
          expect(Math.abs((bounds.left + bounds.right) / 2 - bounds.width / 2)).toBeLessThanOrEqual(tolerance);
        }).toPass({ timeout: 5_000 });
      }
    }
  });
}

/** Pixels of the preview as one string per row, and the first and last row that are not empty. */
async function canvasRows(page: Page) {
  const rows = await page.locator('.phaser-host canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const context = canvas.getContext('2d')!;
    return Array.from({ length: canvas.height }, (_, y) => String.fromCharCode(...context.getImageData(0, y, canvas.width, 1).data));
  });
  const filled = rows.flatMap((row, y) => (/[^\0]/.test(row) ? [y] : []));
  return { rows, top: filled[0], bottom: filled[filled.length - 1] };
}

for (const gender of ['Cewek', 'Cowok']) {
  test(`${gender}: height changes the body and leaves the head alone`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: gender }).click();
    for (const direction of ['depan', 'kanan', 'belakang', 'kiri']) {
      await page.getByRole('button', { name: `Tampak ${direction}` }).click();
      const views: Awaited<ReturnType<typeof canvasRows>>[] = [];
      for (const height of ['Pendek', 'Sedang', 'Tinggi']) {
        await page.locator('.height-options').getByRole('button', { name: height }).click();
        await expect.poll(async () => {
          const { top } = await canvasRows(page);
          return top > 0 && views.every((view) => view.top !== top);
        }).toBe(true);
        views.push(await canvasRows(page));
      }
      const [short, medium, tall] = views;
      expect(short.top - medium.top).toBeGreaterThan(20);
      expect(medium.top - tall.top).toBeGreaterThan(20);
      expect([short.bottom, tall.bottom]).toEqual([medium.bottom, medium.bottom]);
      // From the top of the hair down to the chin.
      const head = ({ rows, top }: typeof medium) => rows.slice(top, top + 138).join('');
      expect(head(short) === head(medium)).toBe(true);
      expect(head(tall) === head(medium)).toBe(true);
    }
  });
}

test('long hair hangs against the back at every height', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tampak kanan' }).click();
  for (const hair of ['Bob Poni', 'Panjang Terurai']) {
    await page.getByRole('button', { name: hair, exact: true }).click();
    for (const gender of ['Cewek', 'Cowok']) {
      await page.getByRole('button', { name: gender }).click();
      // First row below the shoulder line, which moves with the height.
      for (const [height, shoulder] of [['Pendek', 279], ['Sedang', 238], ['Tinggi', 211]] as const) {
        await page.locator('.height-options').getByRole('button', { name: height }).click();
        await expect.poll(async () => {
          const { rows } = await canvasRows(page);
          // Empty pixels between the outer edge of the hair and the chest.
          return rows.slice(shoulder, shoulder + 20).filter((row) => {
            const opaque = Array.from({ length: row.length / 4 }, (_, x) => row.charCodeAt(x * 4 + 3) > 0);
            return opaque.slice(opaque.indexOf(true), opaque.lastIndexOf(true)).includes(false);
          }).length;
        }).toBe(0);
      }
    }
  }
});

test('the tallest character with the highest hairstyle is not cut off', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Cowok/ }).click();
  await page.locator('.height-options').getByRole('button', { name: 'Tinggi' }).click();
  await page.getByRole('button', { name: /Ikal/ }).click();
  await expect.poll(async () => (await canvasBounds(page)).count).toBeGreaterThan(15_000);
  expect((await canvasBounds(page)).top).toBeGreaterThan(0);
});

test('choosing hair with a back variant keeps the character facing back', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Tampak belakang' }).click();
  await page.getByRole('button', { name: 'Bob Poni', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tampak belakang' })).toHaveClass(/active/);
  await expect(page.locator('.status')).toHaveText('Pilihan Bob Poni dipakai.');
});

test('every hairstyle changes the preview in every direction', async ({ page }) => {
  await page.goto('/');
  await expect.poll(async () => (await canvasBounds(page)).count).toBeGreaterThan(15_000);
  const snapshot = () => page.locator('.phaser-host canvas').evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
  for (const direction of ['depan', 'kanan', 'belakang', 'kiri']) {
    await page.getByRole('button', { name: `Tampak ${direction}` }).click();
    const seen = new Set<string>();
    for (let index = 0; index < 9; index += 1) {
      await page.locator('.hair-choices .choice').nth(index).click();
      await expect.poll(async () => seen.has(await snapshot())).toBe(false);
      seen.add(await snapshot());
    }
    await expect(page.getByRole('button', { name: `Tampak ${direction}` })).toHaveClass(/active/);
  }
});

test('a partial save keeps default hair and face', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.setItem('pixel-world:character-slot:1', JSON.stringify({ gender: 'male', selections: { hair: 'TidakAda' } })));
  await page.getByRole('button', { name: 'Muat' }).click();
  await expect(page.getByRole('button', { name: /Cowok/ })).toHaveClass(/active/);
  await expect(page.locator('.hair-choices .choice.active')).toContainText('Belah Tengah');
});

test('blocked storage does not prevent opening the catalog', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('blocked', 'SecurityError'); };
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Lanjut ke katalog/ }).click();
  await expect(page.getByRole('heading', { name: 'Katalog' })).toBeVisible();
  await expect(page.locator('.status')).toContainText('tidak mengizinkan penyimpanan');
});
