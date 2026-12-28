import { expect, test, type Page } from '@playwright/test';
import { button, HAIRSTYLES, openGame, openUndressed, press, reopenGame } from './characters';
import { leaveWardrobe, openClothes, openCreator } from './wardrobe';

/**
 * The clothes: who wears them, their tab in the wardrobe, a colour that nothing else on the character has, and the middle of
 * that colour in each direction at medium height. ownLeft: the left view is not the mirrored right one, a 97 stays readable.
 */
const CLOTHES = [
  { gender: 'Cowok', name: 'Hoodie Hitam', tab: 'Baju', color: '#312f36', middles: [[189, 261], [191, 255], [187, 263], [183, 255]] },
  { gender: 'Cowok', name: 'Kemeja Dasi', tab: 'Baju', color: '#fbf8f8', middles: [[187, 253], [191, 255], [187, 255], [183, 255]] },
  { gender: 'Cowok', name: 'Kaos Hitam', tab: 'Baju', color: '#322f34', middles: [[187, 264], [201, 259], [187, 262], [173, 259]] },
  { gender: 'Cowok', name: 'Sweater 97', tab: 'Baju', color: '#405f9c', middles: [[189, 268], [198, 271], [187, 267], [176, 271]], ownLeft: true },
  { gender: 'Cowok', name: 'Celana Pendek', tab: 'Celana', color: '#524a4d', middles: [[187, 313], [197, 318], [187, 313], [177, 318]] },
  { gender: 'Cowok', name: 'Jeans Panjang', tab: 'Celana', color: '#677284', middles: [[188, 356], [194, 361], [187, 362], [180, 361]] },
  { gender: 'Cowok', name: 'Jeans Rantai', tab: 'Celana', color: '#3f5c82', middles: [[189, 357], [189, 363], [184, 366], [186, 365]], ownLeft: true },
  { gender: 'Cowok', name: 'Celana Hitam', tab: 'Celana', color: '#3a383e', middles: [[188, 319], [200, 323], [188, 317], [174, 323]] },
  { gender: 'Cowok', name: 'Sneakers Merah', tab: 'Sepatu', color: '#a8231f', middles: [[187, 411], [194, 413], [187, 410], [180, 413]] },
  { gender: 'Cowok', name: 'Sneakers Biru', tab: 'Sepatu', color: '#4263a8', middles: [[187, 408], [194, 409], [187, 409], [180, 409]] },
  { gender: 'Cowok', name: 'Sandal Jepit', tab: 'Sepatu', color: '#48588a', middles: [[188, 421], [207, 424], [188, 427], [167, 424]] },
  { gender: 'Cowok', name: 'Gelang Hitam', tab: 'Aksesori', color: '#2b282e', middles: [[190, 298], [194, 298], [185, 298], [180, 298]] },
  { gender: 'Cewek', name: 'Kemeja Dasi', tab: 'Baju', color: '#fbf8f8', middles: [[187, 253], [201, 257], [187, 255], [173, 257]] },
  { gender: 'Cewek', name: 'Kaos Hitam', tab: 'Baju', color: '#322f34', middles: [[188, 268], [206, 262], [188, 265], [168, 262]] },
  { gender: 'Cewek', name: 'Sweater 97', tab: 'Baju', color: '#405f9c', middles: [[187, 268], [202, 270], [187, 267], [171, 270]], ownLeft: true },
  { gender: 'Cewek', name: 'Jeans Pendek', tab: 'Celana', color: '#b7c4d2', middles: [[187, 315], [197, 316], [187, 314], [177, 316]] },
  { gender: 'Cewek', name: 'Jeans Panjang', tab: 'Celana', color: '#677284', middles: [[187, 355], [197, 358], [187, 362], [177, 358]] },
  { gender: 'Cewek', name: 'Jeans Rantai', tab: 'Celana', color: '#48698d', middles: [[186, 359], [199, 362], [189, 356], [175, 360]], ownLeft: true },
  { gender: 'Cewek', name: 'Celana Hitam', tab: 'Celana', color: '#3a383e', middles: [[188, 319], [202, 321], [188, 317], [172, 321]] },
  { gender: 'Cewek', name: 'Sneakers Putih', tab: 'Sepatu', color: '#f7f2f3', middles: [[187, 397], [201, 399], [187, 397], [173, 399]] },
  { gender: 'Cewek', name: 'Sneakers Biru', tab: 'Sepatu', color: '#4263a8', middles: [[187, 409], [196, 409], [187, 409], [178, 409]] },
  { gender: 'Cewek', name: 'Sandal Jepit', tab: 'Sepatu', color: '#48588a', middles: [[188, 421], [211, 424], [188, 427], [163, 424]] },
];
/** Whole outfits. Every shirt, all pants and all shoes are part of one. */
const OUTFITS = [
  { gender: 'Cowok', names: ['Hoodie Hitam', 'Celana Pendek', 'Sneakers Merah'] },
  { gender: 'Cowok', names: ['Kemeja Dasi', 'Jeans Panjang', 'Sneakers Merah'] },
  { gender: 'Cowok', names: ['Kaos Hitam', 'Celana Pendek', 'Sneakers Merah'] },
  { gender: 'Cowok', names: ['Sweater 97', 'Jeans Rantai', 'Sneakers Biru'] },
  { gender: 'Cowok', names: ['Kaos Hitam', 'Celana Hitam', 'Sandal Jepit'] },
  { gender: 'Cowok', names: ['Kemeja Dasi', 'Celana Hitam', 'Sandal Jepit'] },
  { gender: 'Cewek', names: ['Kemeja Dasi', 'Jeans Pendek', 'Sneakers Putih'] },
  { gender: 'Cewek', names: ['Kaos Hitam', 'Celana Hitam', 'Sandal Jepit'] },
  { gender: 'Cewek', names: ['Kemeja Dasi', 'Celana Hitam', 'Sandal Jepit'] },
  { gender: 'Cewek', names: ['Kaos Hitam', 'Jeans Panjang', 'Sneakers Putih'] },
  { gender: 'Cewek', names: ['Sweater 97', 'Jeans Rantai', 'Sneakers Biru'] },
];
const DIRECTIONS = ['depan', 'kanan', 'belakang', 'kiri'];
/** How much each height stretches the body below the neck. The feet stay at y = 430. */
const HEIGHTS = { Pendek: 165 / 206, Sedang: 1, Tinggi: 233 / 206 };

const picture = (page: Page) => page.locator('.phaser-host canvas').evaluate((element) => (element as HTMLCanvasElement).toDataURL());

/** Positions, as "x,y", of the pixels in the given colour, or of the grey clothes that are part of the body. */
function pixelsOf(page: Page, color: string | 'base clothes') {
  return page.locator('.phaser-host canvas').evaluate((element, wanted) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const value = parseInt(wanted.slice(1), 16);
    const found: string[] = [];
    for (let index = 0; index < data.length; index += 4) {
      const [red, green, blue, alpha] = data.subarray(index, index + 4);
      // A warm grey: skin is more colourful, and the greys of the clothes are cooler or darker.
      const grey = red > 150 && red < 236 && red > green && green > blue && red - blue < red * 0.17;
      if (alpha < 200 || !(wanted === 'base clothes' ? grey : (red << 16) + (green << 8) + blue === value)) continue;
      found.push(`${(index / 4) % canvas.width},${Math.floor(index / 4 / canvas.width)}`);
    }
    return found;
  }, color);
}

/** Opens the creator with an undressed character, in hair that does not hang over the clothes. */
async function open(page: Page, gender: string) {
  await openUndressed(page);
  await press(page, gender);
  await press(page, gender === 'Cewek' ? 'Kuncir Dua' : 'Belah Tengah');
  await expect.poll(async () => (await pixelsOf(page, 'base clothes')).length).toBeGreaterThan(3_000);
}

/** Opens the tab of an item in the wardrobe. */
const find = (page: Page, name: string) => openClothes(page, CLOTHES.find((item) => item.name === name)!.tab);

/** Puts clothes on, unless they are on already, and stays at the wardrobe. */
async function wear(page: Page, names: string[]) {
  for (const name of names) {
    await find(page, name);
    if (await button(page, name).getAttribute('aria-pressed') !== 'true') await press(page, name);
  }
}

for (const { gender, name, tab, color, middles } of CLOTHES) {
  test(`${name} fits ${gender} in every direction and height, and comes off again`, async ({ page }) => {
    await open(page, gender);
    for (const [height, stretch] of Object.entries(HEIGHTS)) {
      await press(page, height);
      await openClothes(page, tab);
      for (const [index, direction] of DIRECTIONS.entries()) {
        await press(page, `Tampak ${direction}`);
        expect(await pixelsOf(page, color)).toEqual([]);
        const without = await picture(page);
        await press(page, name);
        await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
        const worn = await pixelsOf(page, color);
        expect(worn.length).toBeGreaterThan(20);
        const [x, y] = [0, 1].map((axis) => worn.reduce((sum, position) => sum + Number(position.split(',')[axis]), 0) / worn.length);
        expect(Math.abs(x - middles[index][0])).toBeLessThan(2);
        expect(Math.abs(430 - y - (430 - middles[index][1]) * stretch)).toBeLessThan(2);
        // Dressing must not turn the character around.
        await expect(button(page, `Tampak ${direction}`)).toHaveClass(/active/);
        await press(page, name);
        await expect(button(page, name)).toHaveAttribute('aria-pressed', 'false');
        expect(await picture(page) === without).toBe(true);
      }
      await openCreator(page);
    }
  });
}

for (const { gender, names } of OUTFITS) {
  test(`${names.join(', ')}: ${gender} shows no grey clothes of the body, and every side has its own view`, async ({ page }) => {
    await open(page, gender);
    const outfit = CLOTHES.filter((item) => item.gender === gender && names.includes(item.name));
    await wear(page, names);
    await openCreator(page);
    for (const height of Object.keys(HEIGHTS)) {
      await press(page, height);
      const views: Record<string, string[][]> = {};
      for (const direction of DIRECTIONS) {
        await press(page, `Tampak ${direction}`);
        // A few shadows on the skin have the same colour.
        expect((await pixelsOf(page, 'base clothes')).length).toBeLessThan(60);
        views[direction] = [];
        for (const { color } of outfit) views[direction].push(await pixelsOf(page, color));
      }
      for (const [index, left] of views.kiri.entries()) {
        if (outfit[index].ownLeft) {
          expect(left).not.toEqual(views.depan[index]);
          continue;
        }
        const mirrored = new Set(views.kanan[index].map((position) => {
          const [x, y] = position.split(',').map(Number);
          return `${374 - x},${y}`;
        }));
        const shared = left.filter((position) => mirrored.has(position)).length;
        // A pigtail can hide a pixel more on one side. Clothes that are off by a pixel differ in dozens.
        expect(left.length + mirrored.size - 2 * shared).toBeLessThan(5);
      }
      // A direction without its own picture would show the front.
      views.belakang.forEach((positions, index) => expect(positions).not.toEqual(views.depan[index]));
    }
  });
}

/** Every colour of the hat, and the lowest row where nothing but the hat may show, at medium height. */
const HAT = {
  name: 'Kupluk Inggris',
  colors: ['#1c0c0d', '#ab2025', '#9d1c21', '#8d191e', '#f7f0ed', '#dbd0cd', '#b9acab', '#23242f', '#2c2e3a', '#1d1e28', '#2f313e'],
  lowestRow: 135,
};
/** How far each height lifts the head. */
const LIFTS = { Pendek: -41, Sedang: 0, Tinggi: 27 };

/** Number of pixels above and in a row that are not in one of the colours. */
function othersAbove(page: Page, row: number, colors: string[]) {
  return page.locator('.phaser-host canvas').evaluate((element, [lowest, allowed]) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, lowest + 1);
    const values = allowed.map((color) => parseInt(color.slice(1), 16));
    let others = 0;
    for (let index = 0; index < data.length; index += 4) {
      if (data[index + 3] > 0 && !values.includes((data[index] << 16) + (data[index + 1] << 8) + data[index + 2])) others += 1;
    }
    return others;
  }, [row, colors] as const);
}

for (const gender of ['Cowok', 'Cewek']) {
  test(`the hat covers the hair of ${gender} in every direction and height, and gives it back`, async ({ page }) => {
    await open(page, gender);
    // Its red, which no other hat colour on the way down to the feet has.
    const red = HAT.colors[1];
    const seen: Record<string, string[]> = {};
    for (const [height, lift] of Object.entries(LIFTS)) {
      await press(page, height);
      await openClothes(page, 'Topi');
      for (const direction of DIRECTIONS) {
        await press(page, `Tampak ${direction}`);
        const without = await picture(page);
        expect(await othersAbove(page, HAT.lowestRow - lift, HAT.colors)).toBeGreaterThan(1_000);
        await press(page, HAT.name);
        await expect(button(page, HAT.name)).toHaveAttribute('aria-pressed', 'true');
        expect(await othersAbove(page, HAT.lowestRow - lift, HAT.colors)).toBe(0);
        // The hat rides on the head and keeps its size.
        const positions = (await pixelsOf(page, red)).map((position) => {
          const [x, y] = position.split(',').map(Number);
          return `${x},${y + lift}`;
        });
        expect(positions.length).toBeGreaterThan(300);
        expect(positions).toEqual(seen[direction] ??= positions);
        await press(page, HAT.name);
        expect(await picture(page) === without).toBe(true);
      }
      await openCreator(page);
    }
    // The left view mirrors the right one, the back has its own picture.
    expect([...seen.kiri].sort()).toEqual(seen.kanan.map((position) => {
      const [x, y] = position.split(',').map(Number);
      return `${374 - x},${y}`;
    }).sort());
    expect(seen.belakang).not.toEqual(seen.depan);
  });
}

for (const [gender, styles] of Object.entries(HAIRSTYLES)) {
  test(`no hairstyle of ${gender} sticks out above the hat, in its own colour or in another`, async ({ page }) => {
    await open(page, gender);
    await openClothes(page, 'Topi');
    await press(page, HAT.name);
    await openCreator(page);
    for (const color of ['Warna asli', 'Biru']) {
      await press(page, color);
      for (const direction of DIRECTIONS) {
        await press(page, `Tampak ${direction}`);
        for (const style of styles) {
          await press(page, style);
          expect(await othersAbove(page, HAT.lowestRow, HAT.colors)).toBe(0);
        }
      }
    }
  });
}

test('clothes cut for one character are only offered to them, and stay on while the other one is on stage', async ({ page }) => {
  await open(page, 'Cewek');
  await openClothes(page, 'Aksesori');
  await expect(page.getByRole('region', { name: 'Aksesori' })).toContainText('Khusus Cowok');
  await openClothes(page, 'Baju');
  await expect(button(page, 'Hoodie Hitam')).toHaveCount(0);
  await wear(page, ['Jeans Pendek']);
  const woman = await picture(page);

  await openCreator(page);
  await press(page, 'Cowok');
  await expect(page.locator('.status')).toHaveText('Karakter Cowok dipilih.');
  expect((await pixelsOf(page, 'base clothes')).length).toBeGreaterThan(3_000);
  await openClothes(page, 'Celana');
  await expect(button(page, 'Jeans Pendek')).toHaveCount(0);
  await wear(page, ['Hoodie Hitam']);
  const man = await picture(page);

  await openCreator(page);
  await press(page, 'Cewek');
  expect(await picture(page) === woman).toBe(true);
  await press(page, 'Cowok');
  expect(await picture(page) === man).toBe(true);

  // Both outfits are in the save. The game opens with the character in slot 1.
  await press(page, 'Simpan');
  await reopenGame(page);
  await expect.poll(async () => await picture(page) === man).toBe(true);
  await press(page, 'Cewek');
  await expect.poll(async () => await picture(page) === woman).toBe(true);
});

// The flip-flops are not here: they lie next to each other on their button, and that picture is the same for both.
for (const names of [['Kemeja Dasi', 'Jeans Panjang'], ['Kaos Hitam', 'Celana Hitam']]) {
  test(`${names.join(' and ')}: both can wear it, in a cut for each`, async ({ page }) => {
    await openGame(page);
    /** Checks that the items are worn, and returns the pictures on their buttons. */
    const icons = async () => {
      const found: (string | null)[] = [];
      for (const name of names) {
        await find(page, name);
        await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
        found.push(await button(page, name).locator('img').getAttribute('src'));
      }
      return found;
    };
    await wear(page, names);
    const hers = await icons();
    // He has not worn anything of his own yet, so he takes over what she has on.
    await openCreator(page);
    await press(page, 'Cowok');
    (await icons()).forEach((icon, index) => expect(icon).not.toBe(hers[index]));
  });
}

test('the man keeps his clothes from an old save that has the woman on stage', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pixel-world:character-slot:1', JSON.stringify({
    schemaVersion: 2, gender: 'female', cosmetics: { shirt: 'hoodie-hitam', pants: 'celana-pendek' },
  })));
  await openGame(page);
  await wear(page, ['Kemeja Dasi']);
  await openCreator(page);
  await press(page, 'Cowok');
  for (const name of ['Hoodie Hitam', 'Celana Pendek']) {
    await find(page, name);
    await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
  }
  await openCreator(page);
  await press(page, 'Cewek');
  await find(page, 'Kemeja Dasi');
  await expect(button(page, 'Kemeja Dasi')).toHaveAttribute('aria-pressed', 'true');
});

test('a double click in the start menu does not press what is under it in the creator', async ({ page }) => {
  await open(page, 'Cewek');
  const before = await picture(page);
  let covered = 0;
  // Along the button there are hairstyles and colours below it.
  for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    await press(page, 'Simpan dan lanjut');
    const customize = button(page, 'Kustomisasi Karakter');
    const { x, y, width, height } = (await customize.boundingBox())!;
    await customize.dblclick({ position: { x: width * share, y: height / 2 } });
    await expect(page.getByRole('heading', { name: 'Buat Karakter' })).toBeVisible();
    await expect.poll(async () => await picture(page) === before).toBe(true);
    if (await page.evaluate(([left, top]) => Boolean(document.elementFromPoint(left, top)?.closest('button')), [x + width * share, y + height / 2])) covered += 1;
  }
  expect(covered).toBeGreaterThan(0);
  // The next click counts again.
  await press(page, 'Tinggi');
  await expect(button(page, 'Tinggi')).toHaveAttribute('aria-pressed', 'true');
});

test('a click on an item counts even when the mouse moves a little', async ({ page }) => {
  await open(page, 'Cewek');
  await find(page, 'Kemeja Dasi');
  const { x, y, width, height } = (await button(page, 'Kemeja Dasi').boundingBox())!;
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 10, y + height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(button(page, 'Kemeja Dasi')).toHaveAttribute('aria-pressed', 'true');
});

test('clothes stay on in the creator, and the wardrobe can take them off and put them on', async ({ page }) => {
  const { name, color } = CLOTHES.find((item) => item.gender === 'Cewek')!;
  await open(page, 'Cewek');
  await wear(page, [name]);
  await openCreator(page);
  // Reset is for what the creator offers: the hair, the face and the body.
  await press(page, 'Tinggi');
  await press(page, 'Reset');
  await expect(button(page, 'Sedang')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, HAIRSTYLES.Cewek[0])).toHaveAttribute('aria-pressed', 'true');
  expect((await pixelsOf(page, color)).length).toBeGreaterThan(20);

  await openClothes(page, 'Baju');
  await expect(page.getByRole('region', { name: 'Baju' })).toBeVisible();
  await expect(button(page, name)).toHaveAttribute('aria-pressed', 'true');
  await press(page, name);
  await expect(page.locator('.status')).toHaveText('Item dilepas.');
  await expect.poll(async () => (await pixelsOf(page, color)).length).toBe(0);
  // It is the way out of the wardrobe, so it also works without clothes, and these stay off.
  await leaveWardrobe(page);
  await openClothes(page, 'Baju');
  await expect(button(page, name)).toHaveAttribute('aria-pressed', 'false');
  // Quick clicks in a row count as one.
  await button(page, name).click({ clickCount: 3 });
  await expect(page.locator('.status')).toHaveText(`Pilihan ${name} dipakai. Klik lagi untuk melepas.`);
  await expect.poll(async () => (await pixelsOf(page, color)).length).toBeGreaterThan(20);
});
