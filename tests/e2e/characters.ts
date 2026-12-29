import { expect, type Page } from '@playwright/test';

/** The hairstyles that each character is offered, in the order of the buttons. */
export const HAIRSTYLES: Record<string, string[]> = {
  Cewek: ['Bob Poni', 'Kuncir Dua', 'Bob Sebahu', 'Panjang Terurai'],
  Cowok: ['Belah Tengah', 'Mulet', 'Conrow', 'Layer Pendek', 'Ikal'],
};

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Saves the character that is on stage, which needs a name, and goes back to the start menu. */
export async function finish(page: Page) {
  const name = page.getByLabel('Nama Karakter');
  if (!(await name.inputValue())) await name.fill('Budi');
  await button(page, 'Simpan dan lanjut').click();
}

/** Opens the game and goes on to the creator, which the start menu leads to with or without a saved character. */
export async function openGame(page: Page) {
  await page.goto('/');
  await button(page, 'Kustomisasi Karakter').click();
}

/** Opens the creator with a character that was saved without clothes. A new one would wear the starter clothes. */
export async function openUndressed(page: Page) {
  await page.addInitScript((slot) => {
    if (!localStorage.getItem(slot)) localStorage.setItem(slot, JSON.stringify({ schemaVersion: 2, gender: 'female' }));
  }, 'pixel-world:character-slot:1');
  await openGame(page);
}

/** Starts the game again, with what it saved, and goes on to the creator. */
export async function reopenGame(page: Page) {
  await page.reload();
  await button(page, 'Kustomisasi Karakter').click();
}

/** Waits until the preview shows a whole character. Every screen has a preview of its own. */
export async function drawn(page: Page) {
  await expect.poll(() => page.locator('.phaser-host canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return data.filter((value, index) => index % 4 === 3 && value > 200).length;
  })).toBeGreaterThan(15_000);
}

/** Clicks a button and waits until the preview has drawn the result. */
export async function press(page: Page, name: string) {
  await button(page, name).click();
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }));
}
