import { expect, test, type Page } from '@playwright/test';
import chopping from '../../assets/world/chopping.json' with { type: 'json' };
import crops from '../../assets/world/crops.json' with { type: 'json' };
import fishing from '../../assets/world/fishing.json' with { type: 'json' };
import swings from '../../src/data/swings.json' with { type: 'json' };
import { CELL, enterWith, hold, saved } from './walking';

/** Milliseconds from the first moment of a kind of work to one of the others. */
const until = (kind: keyof typeof swings, moment: number) => swings[kind].until[moment - 1] * 1000;

/** The tools of a picture file that the player can carry. */
const toolsOf = (pictures: object) => Object.keys(pictures).flatMap((name) => name.match(/^(.+)-right-hold$/)?.[1] ?? []);

/** The middle of the screen, where the player is. */
const look = (page: Page) => page.locator('.world-host canvas').evaluate((canvas) => {
  const { width, height } = canvas as HTMLCanvasElement;
  return [...(canvas as HTMLCanvasElement).getContext('2d')!.getImageData(width / 2 - 100, height / 2 - 100, 200, 200).data].join();
});

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('every tool has a picture for every moment of its work, and every swing a trail', () => {
  const pictures = new Set(Object.keys({ ...chopping, ...crops, ...fishing }));
  const [axes, rods] = [toolsOf(chopping), toolsOf(fishing)];
  expect([axes.length, rods.length]).toEqual([3, 3]);
  const work = [
    ...axes.map((id) => [id, 'chop'] as const), ['hoe', 'till'] as const,
    ...rods.flatMap((id) => (['cast', 'wait', 'pull', 'land'] as const).map((kind) => [id, kind] as const)),
  ];
  for (const side of ['right', 'front', 'back'] as const) {
    for (const [tool, kind] of work) swings[kind][side].forEach((_, moment) => expect(pictures).toContain(`${tool}-${side}-${kind}-${moment}`));
    for (const kind of ['chop', 'till', 'cast']) expect(pictures).toContain(`trail-${kind}-${side}`);
    for (const kind of Object.values(swings)) expect(kind[side]).toHaveLength(kind.until.length);
  }
});

test('the earth is only tilled when the hoe hits it, and the player moves with it', async ({ page }) => {
  await page.clock.install();
  await enterWith(page, { schemaVersion: 8, coins: 0, level: 2, house: 1, farm: { '1:0,0': { crop: null, step: 0, wet: null } }, water: 10, bag: [], bar: [{ id: 'hoe', count: 1 }], chest: [], chest2: [], shed: [], rack: [], hand: 0 });
  await hold(page, 'ArrowDown', ({ y }) => y > 24.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 31.6 * CELL);
  await hold(page, 'ArrowUp', ({ y }) => y < 18.6 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 30.6 * CELL);
  await expect(page.getByRole('button', { name: 'E Cangkul' })).toBeVisible();

  // From here on the time only goes on when the test says so.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 200));
  await page.clock.runFor(500);
  const pictures = [await look(page)];
  const tilled = async () => Object.keys((await saved(page)).farm).length;
  await page.keyboard.press('KeyE');
  await page.clock.runFor(until('till', 1) + 40);
  pictures.push(await look(page));
  await page.clock.runFor(until('till', 4) - until('till', 1) - 80);
  pictures.push(await look(page));
  expect(await tilled(), 'while the hoe is in the air').toBe(1);
  await page.clock.runFor(80);
  expect(await tilled(), 'when the hoe has hit').toBe(2);
  await page.clock.runFor(60);
  pictures.push(await look(page));
  expect(new Set(pictures).size, 'the player looks different each time').toBe(pictures.length);
});
