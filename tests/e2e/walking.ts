import { expect, type Page } from '@playwright/test';
import type { WorldMap } from '../../src/data/world';
import { isSolid, PLAYER_FOOT } from '../../src/game/ground';
import { button, reopenGame } from './characters';

/** World pixels in a square of the maps. */
export const CELL = 48;
/**
 * The game as a phone shows it, on its side. The large screen keeps the frame around it away, which has its own tests in phone.spec.ts:
 * without it, a place in the game is the same place on the page.
 */
export const PHONE = { viewport: { width: 844, height: 390 }, screen: { width: 1024, height: 768 }, hasTouch: true, isMobile: true };
/** Drawing the village takes longer on a busy computer. */
export const LOADING = { timeout: 45_000 };
/** The player walks on between two looks, so they have to be close together. */
export const OFTEN = { intervals: [40] };

const PROGRESS = 'pixel-world:progress';
/** What is saved of a player who has done the whole tutorial. */
const TAUGHT = { tutorial: 99 };

export const worldReady = (page: Page) => expect(page.locator('.world-host')).toHaveAttribute('data-ready', 'true', LOADING);

/** From the creator through the start menu, or straight from there. The tutorial, which has its own tests, is over by then. */
export async function enterWorld(page: Page) {
  const save = button(page, 'Simpan dan lanjut');
  if (await save.isVisible()) await save.click();
  const start = button(page, 'Mulai Game');
  await expect(start).toBeVisible();
  const progress = await saved(page);
  if (!progress?.tutorial) {
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [PROGRESS, JSON.stringify({ ...progress, ...TAUGHT })]);
    await page.reload();
  }
  await start.click();
  await worldReady(page);
}

/** Where the player is, which way it looks, and whether it walks. */
export const player = (page: Page) => page.locator('.world-host').evaluate((host) => {
  const { x, y, facing, walking } = (host as HTMLElement).dataset;
  return { map: (host as HTMLElement).dataset.map, x: Number(x), y: Number(y), facing, walking: walking === 'true' };
});


/** What the player owns, as it is saved. */
export const saved = (page: Page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), PROGRESS);

type SavedSlots = ({ id: string; count: number } | null)[];

/** What the player owns, with only the slots that have something in them: { bag: { 0: 'mujair 3' } }. */
export async function belongings(page: Page) {
  const { coins, hand, rack, bag, bar, chest } = await saved(page);
  const list = (slots: SavedSlots) => Object.fromEntries(slots.flatMap((stack, index) => (stack ? [[index, `${stack.id} ${stack.count}`]] : [])));
  return { coins, hand, rack: list(rack), bag: list(bag), bar: list(bar), chest: list(chest) };
}

/** A slot of the bag, the bar, a chest, or the rack, counted from 0. */
export const slot = (page: Page, place: 'bag' | 'bar' | 'chest' | 'chest2' | 'shed' | 'rack', index: number) => page.locator(`[data-slot="${place}:${index}"]`);

/** Starts the game with these things and goes into the world. */
export async function enterWith(page: Page, progress: object) {
  await page.goto('/');
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [PROGRESS, JSON.stringify({ ...TAUGHT, ...progress })]);
  await reopenGame(page);
  await enterWorld(page);
}

/** Holds a key until the player is where it should be. */
export async function hold(page: Page, key: string, done: (place: Awaited<ReturnType<typeof player>>) => boolean) {
  await page.keyboard.down(key);
  await expect.poll(async () => done(await player(page)), { ...OFTEN, timeout: 40_000 }).toBe(true);
  await page.keyboard.up(key);
}

/** Which places, in cells, the player can reach on foot from where it enters the map. */
export function reach(map: WorldMap, closed: (x: number, y: number) => boolean = () => false, start = map.start) {
  const step = 4;
  const [columns, rows] = [map.width / step, map.height / step];
  const seen = new Uint8Array(columns * rows);
  const next = [[Math.round(start[0] / step), Math.round(start[1] / step)]];
  while (next.length) {
    const [column, row] = next.pop()!;
    if (column < 0 || row < 0 || column >= columns || row >= rows || seen[row * columns + column]) continue;
    const [x, y] = [column * step, row * step];
    if (isSolid(map, x, y, PLAYER_FOOT) || closed(x, y)) continue;
    seen[row * columns + column] = 1;
    next.push([column + 1, row], [column - 1, row], [column, row + 1], [column, row - 1]);
  }
  return (x: number, y: number) => [-2, -1, 0, 1, 2].some((down) => [-2, -1, 0, 1, 2].some((right) => seen[(Math.round((y * CELL) / step) + down) * columns + Math.round((x * CELL) / step) + right] === 1));
}
