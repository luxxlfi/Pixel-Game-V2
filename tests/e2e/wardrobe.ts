import type { Page } from '@playwright/test';
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import type { WorldMap } from '../../src/data/world';
import { button, drawn } from './characters';
import { enterWorld, hold, player, worldReady } from './walking';

export const { houses: [house, shed], axe } = plotData as unknown as WorldMap;
/** Where the sprites of the house have their upper left corner: the scripts that draw it count from there. */
export const [LEFT, TOP] = [house.x - 236, house.y - 590];

/** From the front of the house to the middle of the room. */
export async function goIn(page: Page) {
  await page.getByRole('button', { name: 'Buka pintu' }).click();
  await hold(page, 'ArrowUp', ({ y }) => y < TOP + 480);
}

/** From the creator, or from the front of the house, to the wardrobe. Whoever left the world there still stands in front of it. */
export async function openWardrobe(page: Page) {
  if (await page.getByRole('heading', { name: 'Buat Karakter' }).isVisible()) await enterWorld(page);
  if ((await player(page)).y > TOP + 320) {
    await goIn(page);
    await hold(page, 'ArrowUp', ({ y }) => y < TOP + 300);
    await hold(page, 'ArrowLeft', ({ x }) => x < LEFT + 240);
  }
  await page.getByRole('button', { name: 'Buka lemari' }).click();
  await drawn(page);
}

/** Back into the house, in the clothes that are on now. */
export async function leaveWardrobe(page: Page) {
  await button(page, 'Pakai item').click();
  await worldReady(page);
}

/** Opens a tab of the wardrobe, from the creator or from another tab. */
export async function openClothes(page: Page, tab: string) {
  if (!(await page.getByRole('heading', { name: 'Lemari' }).isVisible())) await openWardrobe(page);
  await page.getByRole('navigation', { name: 'Kategori' }).getByRole('button', { name: tab, exact: true }).click();
}

/** Goes from the wardrobe back to the creator, where the character, the height and the hair are chosen. */
export async function openCreator(page: Page) {
  await leaveWardrobe(page);
  await button(page, 'Menu').click();
  await button(page, 'Menu awal').click();
  await button(page, 'Kustomisasi Karakter').click();
  await drawn(page);
}
