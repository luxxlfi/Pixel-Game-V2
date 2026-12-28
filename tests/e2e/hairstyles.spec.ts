import { expect, test, type Page } from '@playwright/test';
import { button, HAIRSTYLES, openGame, press, reopenGame } from './characters';

const names = (page: Page) => page.locator('.hair-choices .choice-name').allTextContents();
const chosen = (page: Page) => page.locator('.hair-choices .choice.active .choice-name').allTextContents();

test('each character is offered their own hairstyles and keeps the chosen one', async ({ page }) => {
  await openGame(page);
  for (const [gender, styles] of Object.entries(HAIRSTYLES)) {
    await press(page, gender);
    expect(await names(page)).toEqual(styles);
    // Nobody starts bald.
    expect(await chosen(page)).toEqual([styles[0]]);
  }
  await press(page, 'Conrow');
  await press(page, 'Cewek');
  await press(page, 'Panjang Terurai');
  await press(page, 'Cowok');
  expect(await chosen(page)).toEqual(['Conrow']);

  // The save holds the hair of both. The game opens with the character in slot 1.
  await press(page, 'Simpan');
  await reopenGame(page);
  expect(await chosen(page)).toEqual(['Conrow']);
  await press(page, 'Cewek');
  expect(await chosen(page)).toEqual(['Panjang Terurai']);
});

test('an old save with a hairstyle of the other character loads with one of their own', async ({ page }) => {
  for (const { gender, hair, own, other, passedOn } of [
    { gender: 'female', hair: 'kribo', own: 'Bob Poni', other: 'Cowok', passedOn: 'Conrow' },
    { gender: 'male', hair: 'kuncir-dua', own: 'Belah Tengah', other: 'Cewek', passedOn: 'Kuncir Dua' },
  ]) {
    await openGame(page);
    await page.evaluate((save) => localStorage.setItem('pixel-world:character-slot:1', JSON.stringify(save)), { schemaVersion: 2, gender, cosmetics: { hair } });
    await press(page, 'Muat');
    expect(await chosen(page)).toEqual([own]);
    // The hairstyle is not lost: whoever can wear it has it on.
    await press(page, other);
    expect(await chosen(page)).toEqual([passedOn]);
  }
});

test('Acak only picks hairstyles that the character has', async ({ page }) => {
  await openGame(page);
  const seen = new Set<string>();
  for (let round = 0; round < 30; round += 1) {
    await button(page, 'Acak').click();
    const gender = await button(page, 'Cowok').getAttribute('aria-pressed') === 'true' ? 'Cowok' : 'Cewek';
    const [hair, ...more] = await chosen(page);
    expect(more).toEqual([]);
    expect(HAIRSTYLES[gender]).toContain(hair);
    seen.add(gender);
  }
  expect(seen.size).toBe(2);
});
