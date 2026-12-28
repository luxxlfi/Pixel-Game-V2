import { expect, test, type Page } from '@playwright/test';
import { button, openGame, press } from './characters';

/** For each character, a hairstyle that leaves the eyes free from every side. */
const CLEAR_HAIR = { Cewek: 'Kuncir Dua', Cowok: 'Conrow' };
const GENDERS = ['Cewek', 'Cowok'] as const;
/** Every choice, with a colour that nothing else on a green-haired character has. */
const FACE: Record<'eyes' | 'mouth', Record<string, string>> = {
  eyes: { Tenang: '#55251a', Ceria: '#502319', Berkilau: '#522319', Mengantuk: '#4d2118' },
  mouth: { Senyum: '#301613', Netral: '#301613', Terbuka: '#301613', Cemberut: '#301613' },
};

/** Positions, as "x,y", of the pixels in the given colour, or of all clearly green pixels. */
function pixelsOf(page: Page, color: string | 'green') {
  return page.locator('.phaser-host canvas').evaluate((element, wanted) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const value = parseInt(wanted.slice(1), 16);
    const found: string[] = [];
    for (let index = 0; index < data.length; index += 4) {
      const [red, green, blue, alpha] = data.subarray(index, index + 4);
      const matches = wanted === 'green' ? green > Math.max(red, blue) + 30 : (red << 16) + (green << 8) + blue === value;
      if (alpha < 200 || !matches) continue;
      found.push(`${(index / 4) % canvas.width},${Math.floor(index / 4 / canvas.width)}`);
    }
    return found;
  }, color);
}

const picture = (page: Page) => page.locator('.phaser-host canvas').evaluate((element) => (element as HTMLCanvasElement).toDataURL());

/** Green hair, a colour that skin and eyes never have. */
async function open(page: Page, gender: string, hair: string) {
  await openGame(page);
  await page.getByRole('button', { name: gender, exact: true }).click();
  await page.getByRole('button', { name: hair, exact: true }).click();
  await page.getByLabel('Warna rambut: pilih warna sendiri').fill('#00ff00');
  await expect.poll(async () => (await pixelsOf(page, 'green')).length).toBeGreaterThan(2_000);
}

for (const { gender, part, choices } of GENDERS.flatMap((gender) => Object.entries(FACE).map(([part, choices]) => ({ gender, part, choices })))) {
  test(`${gender}: every choice of ${part} has its own view from both sides`, async ({ page }) => {
    await open(page, gender, CLEAR_HAIR[gender]);
    for (const direction of ['kanan', 'kiri']) {
      await page.getByRole('button', { name: `Tampak ${direction}` }).click();
      const seen = new Set<string>();
      for (const choice of Object.keys(choices)) {
        await page.getByRole('button', { name: choice, exact: true }).click();
        await expect.poll(async () => seen.has(await picture(page))).toBe(false);
        seen.add(await picture(page));
      }
      // Choosing a face must not turn the character back to the front.
      await expect(page.getByRole('button', { name: `Tampak ${direction}` })).toHaveClass(/active/);
    }
  });

  test(`${gender}: the left view of the ${part} mirrors the right one, and none shows from behind`, async ({ page }) => {
    await open(page, gender, CLEAR_HAIR[gender]);
    for (const [choice, color] of Object.entries(choices)) {
      await page.getByRole('button', { name: 'Tampak belakang' }).click();
      await expect.poll(async () => (await pixelsOf(page, color)).length).toBe(0);
      await page.getByRole('button', { name: 'Tampak kanan' }).click();
      await page.getByRole('button', { name: choice, exact: true }).click();
      await expect.poll(async () => (await pixelsOf(page, color)).length).toBeGreaterThan(15);
      const right = await pixelsOf(page, color);
      await page.getByRole('button', { name: 'Tampak kiri' }).click();
      const mirrored = right.map((position) => position.split(',').map(Number)).map(([x, y]) => `${374 - x},${y}`).sort();
      await expect.poll(async () => (await pixelsOf(page, color)).sort()).toEqual(mirrored);
    }
  });
}

// Hairstyles with fully opaque artwork whose fringe reaches the eyes.
for (const [gender, hair] of [['Cewek', 'Bob Poni'], ['Cewek', 'Kuncir Dua'], ['Cowok', 'Layer Pendek']]) {
  test(`${gender}: eyes stay below the hair: ${hair}`, async ({ page }) => {
    await open(page, gender, hair);
    for (const direction of ['depan', 'kanan', 'kiri']) {
      await page.getByRole('button', { name: `Tampak ${direction}` }).click();
      const hairPixels: string[][] = [];
      const pictures = new Set<string>();
      for (const eyes of Object.keys(FACE.eyes)) {
        await page.getByRole('button', { name: eyes, exact: true }).click();
        await expect.poll(async () => pictures.has(await picture(page))).toBe(false);
        pictures.add(await picture(page));
        hairPixels.push(await pixelsOf(page, 'green'));
      }
      // Other eyes change the picture but never cover a single hair pixel.
      for (const pixels of hairPixels) expect(pixels).toEqual(hairPixels[0]);
    }
  });
}

test('the man has eyes of his own, and the choice stays when the character is switched', async ({ page }) => {
  await open(page, 'Cowok', CLEAR_HAIR.Cowok);
  await press(page, 'Cewek');
  await press(page, CLEAR_HAIR.Cewek);
  // The hair leaves the eyes free, so only the eyes can make a difference in where a colour is.
  for (const direction of ['depan', 'kanan', 'kiri']) {
    await press(page, `Tampak ${direction}`);
    for (const [eyes, color] of Object.entries(FACE.eyes)) {
      await press(page, 'Cewek');
      await press(page, eyes);
      const hers = await pixelsOf(page, color);
      await press(page, 'Cowok');
      await expect(button(page, eyes)).toHaveAttribute('aria-pressed', 'true');
      const his = await pixelsOf(page, color);
      expect(his.length).toBeGreaterThan(50);
      expect(his).not.toEqual(hers);
    }
  }
  // The buttons show his eyes too.
  await expect.poll(() => page.locator('.eyes-choices canvas').evaluateAll((elements, colors) => elements.map((element, index) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const value = parseInt(colors[index].slice(1), 16);
    let count = 0;
    for (let at = 0; at < data.length; at += 4) if ((data[at] << 16) + (data[at + 1] << 8) + data[at + 2] === value) count += 1;
    return count > 100;
  }), Object.values(FACE.eyes))).toEqual([true, true, true, true]);
});
