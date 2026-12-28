import { expect, type Page } from '@playwright/test';

/** The hairstyles that each character is offered, in the order of the buttons. */
export const HAIRSTYLES: Record<string, string[]> = {
  Cewek: ['Bob Poni', 'Kuncir Dua', 'Bob Sebahu', 'Panjang Terurai'],
  Cowok: ['Belah Tengah', 'Mulet', 'Conrow', 'Layer Pendek', 'Ikal'],
};

export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Opens the game and goes on to the creator, which the start menu leads to with or without a saved character. */
export async function openGame(page: Page) {
  await page.goto('/');
  await button(page, 'Kustomisasi Karakter').click();
}

/** Starts the game again, with what it saved, and goes on to the creator. */
export async function reopenGame(page: Page) {
  await page.reload();
  await button(page, 'Kustomisasi Karakter').click();
}

/** Waits until the preview shows a whole character. Every screen has a preview of its own. */
async function drawn(page: Page) {
  await expect.poll(() => page.locator('.phaser-host canvas').evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return data.filter((value, index) => index % 4 === 3 && value > 200).length;
  })).toBeGreaterThan(15_000);
}

/** Opens a tab of the catalogue, from the creator or from another tab. */
export async function openCatalogue(page: Page, tab: string) {
  if (await page.getByRole('heading', { name: 'Buat Karakter' }).isVisible()) {
    await page.getByRole('button', { name: /Lanjut ke katalog/ }).click();
    await drawn(page);
  }
  await page.getByRole('navigation', { name: 'Kategori' }).getByRole('button', { name: tab, exact: true }).click();
}

/** Goes back to the creator, where the character, the height and the hair are chosen. */
export async function openCreator(page: Page) {
  await page.getByRole('button', { name: /Edit karakter/ }).click();
  await drawn(page);
}

/** Clicks a button and waits until the preview has drawn the result. */
export async function press(page: Page, name: string) {
  await button(page, name).click();
  await page.evaluate(() => new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }));
}
