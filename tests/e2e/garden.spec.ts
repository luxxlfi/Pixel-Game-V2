import { expect, test, type Page } from '@playwright/test';
import plotData from '../../assets/world/plot.json' with { type: 'json' };
import villageData from '../../assets/world/village.json' with { type: 'json' };
import { bedKey, CROPS, deedFor, getCrop, grown, isRipe, LANDS, normalizeFarm, removalOf, woodOn, workOn, type CropId, type Farm } from '../../src/data/farm';
import { FELL_XP, startOf } from '../../src/data/level';
import type { WorldMap } from '../../src/data/world';
import { closedAreas, isInside } from '../../src/game/ground';
import { button, reopenGame } from './characters';
import { belongings, CELL, enterWith, enterWorld, hold, player, reach, saved, PHONE } from './walking';

const [plot, village] = [plotData, villageData] as unknown as WorldMap[];
const CAN = 'watering-can';
const [hoe, can] = [{ id: 'hoe', count: 1 }, { id: CAN, count: 1 }];
const seeds = (id: CropId, count: number) => ({ id: `seed-${id}`, count });
const owner = (more: object) => ({ schemaVersion: 6, coins: 0, level: 2, farm: {}, bag: [], bar: [], chest: [], rack: [], hand: null, ...more });

/** A garden in which every bed is tilled. */
const tilled = (tier: number): Farm => {
  const { columns, rows } = LANDS[tier - 1];
  return Object.fromEntries(Array.from({ length: columns * rows }, (_, index) => [`${tier}:${index % columns},${Math.floor(index / columns)}`, { crop: null, step: 0, wet: null }]));
};

/** From the door to the sign at the land that opens first. */
async function walkToTheSign(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 24.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 31.6 * CELL);
}

/** From the sign to a bed in the middle of the garden, looking at it from the right. Returns which one it is: on a busy computer the player walks a little further. */
async function walkToTheEarth(page: Page) {
  await hold(page, 'ArrowUp', ({ y }) => y < 18.6 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 30.6 * CELL);
  const { x, y } = await player(page);
  const [left, top] = plot.gardens[0];
  return bedKey(1, Math.floor((x - 38 - left) / CELL), Math.floor((y - 8 - top) / CELL));
}

/** From the door along the road to the west, and into the garden of tier 2 to the bed 1,3, looking at it from below. */
async function walkToTierTwo(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 24.8 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 13.7 * CELL);
  await hold(page, 'ArrowUp', ({ y }) => y < 23.6 * CELL);
}

/** The big button for what can be done here. On a computer its name starts with the key. */
const work = (page: Page, name: string) => page.getByRole('button', { name });
const cell = async (page: Page, key: string) => (await saved(page)).farm[key];

/** The forest at the left edge of the small map, which is never in view from the sign. */
const edgeOfMap = (page: Page) => page.locator('.mini-map-view img').evaluate(async (element) => {
  const picture = element as HTMLImageElement;
  await picture.decode();
  const [width, height] = [Math.floor(picture.naturalWidth * 0.2), picture.naturalHeight];
  const context = Object.assign(document.createElement('canvas'), { width, height }).getContext('2d')!;
  context.drawImage(picture, 0, 0);
  return [...context.getImageData(0, 0, width, height).data].join();
});

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('every plant grows from its seed to a harvest, only with water, and gives more than it costs', () => {
  for (const { id, tier, seconds, seedPrice, price, gives, back, steps } of CROPS) {
    const held = `seed-${id}` as const;
    const bed = bedKey(tier, 1, 1);
    let now = 1_000_000;
    let farm: Farm = workOn({}, bed, 'till', null, now);
    expect([null, held, 'hoe' as const].map((thing) => deedFor({}, bed, thing, 10, () => true, now))).toEqual(['no-hoe', 'no-hoe', 'till']);
    expect(deedFor(farm, bed, null, 10, () => true, now)).toBe('no-seed');
    farm = workOn(farm, bed, 'plant', held, now);
    for (let step = 1; step < steps.length; step += 1) {
      expect(grown(farm[bed], now + 1e9), `${id} without more water`).toEqual(grown(farm[bed], now));
      expect([deedFor(farm, bed, held, 10, () => true, now), deedFor(farm, bed, CAN, 0, () => true, now), deedFor(farm, bed, CAN, 1, () => true, now)]).toEqual(['no-can', 'dry-can', 'water']);
      farm = workOn(farm, bed, 'water', held, now);
      now += seconds * 1000 - 1;
      expect(deedFor(farm, bed, CAN, 10, () => true, now)).toBe('growing');
      now += 1;
      expect(grown(farm[bed], now).step, id).toBe(step);
    }
    expect(isRipe(grown(farm[bed], now))).toBe(true);
    expect(deedFor(farm, bed, null, 0, () => false, now)).toBe('full');
    farm = workOn(farm, bed, 'harvest', null, now);
    expect(farm[bed]).toEqual(back === null ? { crop: null, step: 0, wet: null } : { crop: id, step: back, wet: null });
    expect(back === null ? price : price * gives * 2, id).toBeGreaterThan(seedPrice);
  }
});

test('every garden only takes the plants of its own tier, what stays can be pulled out, and a grown tree has to be felled', () => {
  for (const { tier } of LANDS) {
    const beds = tilled(tier);
    const bed = Object.keys(beds)[0];
    for (const { id, tier: own, back } of CROPS) {
      expect(deedFor(beds, bed, `seed-${id}`, 0, () => true, 0), `${id} in garden ${tier}`).toBe(own === tier ? 'plant' : 'other-tier');
      if (own !== tier) continue;
      const planted = workOn(beds, bed, 'plant', `seed-${id}`, 0);
      expect(removalOf(planted, bed, 0), id).toBe(back === null ? null : 'pull');
      const old = { [bed]: { ...planted[bed], step: getCrop(id).steps.length - 1 } };
      expect(removalOf(old, bed, 0), `${id}, grown`).toBe(own === 3 ? 'chop' : back === null ? null : 'pull');
      expect(woodOn(old, bed, 0) > 0, id).toBe(own === 3);
    }
  }
});

test('a save from before the tiers gives the seeds back, and what makes no sense is left out', () => {
  expect(normalizeFarm({ '1,1': { crop: 'corn', step: 99, wet: 'x' }, '2,1': { crop: 'gold', step: 1, wet: 5 }, '4,1': { crop: 'melon', step: 2, wet: null }, '5,7': { crop: 'coconut', step: 4, wet: null }, '99,1': { crop: 'corn' }, '3,1': null, x: {} }, 2)).toEqual({
    farm: { '1:1,1': { crop: 'corn', step: 2, wet: null }, '1:2,1': { crop: null, step: 0, wet: null }, '1:4,1': { crop: null, step: 0, wet: null }, '1:5,7': { crop: null, step: 0, wet: null } },
    misplaced: ['seed-melon', 'seed-coconut'],
  });
  expect(normalizeFarm({ '2:0,0': { crop: 'melon', step: 1, wet: null } }, 2).farm, 'a land that is still closed').toEqual({});
  const { farm } = normalizeFarm({ '2:0,0': { crop: 'melon', step: 1, wet: null }, '2:9,9': { crop: 'melon', step: 1, wet: null } }, 4);
  expect(farm['2:0,0'].crop).toBe('melon');
  expect(Object.keys(farm), 'nothing is tilled that the player has not tilled').toEqual(['2:0,0']);
  expect(normalizeFarm(undefined, 1)).toEqual({ farm: {}, misplaced: [] });
});

test('every sign, every bed and the shop can be reached on foot', () => {
  const nearBox = ([left, top, width, height]: number[], seen: ReturnType<typeof reach>) => {
    for (let x = left + 6; x < left + width; x += 6) for (let y = top + 6; y < top + height; y += 6) if (seen(x / CELL, y / CELL)) return true;
    return false;
  };
  const closedAt = (level: number) => (x: number, y: number) => closedAreas(plot, level).some(({ box }) => isInside(box, x, y));
  const signs = plot.actions.filter(({ kind }) => kind === 'land');
  expect(signs.map(({ tier, until }) => [tier, until])).toEqual(LANDS.map(({ tier, level }) => [tier, level]));
  for (const { tier, box } of signs) expect(nearBox(box, reach(plot, closedAt(1))), `sign ${tier}`).toBe(true);
  LANDS.forEach(({ tier, level, columns, rows, size, pitch }, index) => {
    const [before, seen, [left, top]] = [reach(plot, closedAt(level - 1)), reach(plot, closedAt(level)), plot.gardens[index]];
    for (let column = 0; column < columns; column += 1) for (let row = 0; row < rows; row += 1) {
      const [x, y] = [left / CELL + column * pitch[0] + size / 2, top / CELL + row * pitch[1] + size / 2];
      expect(seen(x, y), `bed ${bedKey(tier, column, row)}`).toBe(true);
      expect(before(x, y), `bed ${bedKey(tier, column, row)} while it is closed`).toBe(false);
    }
  });
  const shop = village.actions.find(({ kind }) => kind === 'shop')!;
  expect(nearBox(shop.box, reach(village, undefined, village.arrivals.plot))).toBe(true);
});

test('the sign tells what is missing, and opens the garden for a thousand coins', async ({ page }) => {
  await enterWith(page, { schemaVersion: 4, coins: 940, xp: 0, bag: [], bar: [], chest: [], rack: [], hand: null });
  await walkToTheSign(page);
  await work(page, 'Baca papan').click();
  await expect(page.getByRole('dialog', { name: 'Kebun Tier 1' }).getByRole('status')).toContainText('Butuh Level 2, kamu masih Level 1. Koin kamu 940, kurang 60 lagi.');
  await expect(page.getByRole('button', { name: /^Buka lahan/ })).toBeDisabled();

  await enterWith(page, { schemaVersion: 4, coins: 1100, xp: startOf(2), bag: [], bar: [can, hoe], chest: [], rack: [], hand: null });
  const [address, edge] = [await page.locator('.mini-map-view img').getAttribute('src'), await edgeOfMap(page)];
  await walkToTheSign(page);
  await work(page, 'Baca papan').click();
  await page.getByRole('button', { name: /^Buka lahan/ }).click();
  await expect(page.getByText('Kebun Tier 1 kebuka! Kamu dapat 5 Bibit Lobak.')).toBeVisible();
  await expect(work(page, 'Baca papan')).toBeHidden();
  expect(await belongings(page)).toMatchObject({ coins: 100, bar: { 2: 'seed-radish 5' } });
  expect((await saved(page)).level).toBe(2);
  expect((await saved(page)).farm, 'the player tills everything').toEqual({});

  await expect(page.locator('.mini-map-view img')).not.toHaveAttribute('src', address!);
  expect(await edgeOfMap(page) === edge, 'nothing is missing on the new small map').toBe(true);

  const bed = await walkToTheEarth(page);
  await page.keyboard.press('Digit2');
  await page.locator('.world-action', { hasText: 'Cangkul' }).click();
  await work(page, 'Tanam bibit').click();
  await expect(page.getByText('Pegang bibitnya dulu: tekan kotak 3 di bawah.')).toBeVisible();
  await page.keyboard.press('Digit3');
  await work(page, 'Tanam Lobak').click();
  await expect(work(page, 'Siram')).toBeVisible();
  await expect(work(page, 'Cabut')).toBeHidden();
  expect(await belongings(page)).toMatchObject({ bar: { 2: 'seed-radish 4' }, hand: 2 });
  await page.keyboard.press('KeyE');
  await expect(page.getByText('Pegang penyiramnya dulu: tekan kotak 1 di bawah.')).toBeVisible();
  await page.keyboard.press('Digit1');
  await page.keyboard.press('KeyE');
  await expect(work(page, 'Siram')).toBeHidden();
  expect(await cell(page, bed)).toEqual({ crop: 'radish', step: 0, wet: expect.any(Number) });

  // The garden is still there after the game was closed.
  await reopenGame(page);
  await enterWorld(page);
  expect(await cell(page, bed)).toMatchObject({ crop: 'radish', step: 0 });
});

test('the lands open one after the other', async ({ page }) => {
  await enterWith(page, owner({ level: 2, coins: 20_000, xp: startOf(10) }));
  await hold(page, 'ArrowDown', ({ y }) => y > 24.8 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 22.6 * CELL);
  await work(page, 'Baca papan').click();
  const third = page.getByRole('dialog', { name: 'Kebun Tier 3' });
  await expect(third.getByRole('status')).toContainText('Buka Kebun Tier 2 dulu.');
  await expect(page.getByRole('button', { name: /^Buka lahan/ })).toBeDisabled();
  await page.keyboard.press('Escape');
  await hold(page, 'ArrowLeft', ({ x }) => x < 15 * CELL);
  await work(page, 'Baca papan').click();
  await page.getByRole('button', { name: /^Buka lahan/ }).click();
  await expect(page.getByText('Kebun Tier 2 kebuka! Kamu dapat 3 Bibit Brokoli.')).toBeVisible();
  expect(await saved(page)).toMatchObject({ level: 3, coins: 15_000 });
  await hold(page, 'ArrowRight', ({ x }) => x > 21.4 * CELL);
  await work(page, 'Baca papan').click();
  await page.getByRole('button', { name: /^Buka lahan/ }).click();
  await expect(page.getByText('Kebun Tier 3 kebuka! Kamu dapat 1 Bibit Pisang.')).toBeVisible();
  expect(await saved(page)).toMatchObject({ level: 4, coins: 0 });
  expect((await saved(page)).farm).toEqual({});
  await expect(work(page, 'Baca papan')).toBeHidden();
});

test('what has grown while the game was closed gives several pieces, and can be pulled out', async ({ page }) => {
  const watered = Date.now() - getCrop('melon').seconds * 1000 - 1000;
  await enterWith(page, owner({ level: 3, farm: { '2:1,3': { crop: 'melon', step: 2, wet: watered } }, bar: [seeds('corn', 2), seeds('melon', 1)], hand: 0 }));
  await walkToTierTwo(page);
  await work(page, 'Panen Melon').click();
  await expect(work(page, 'Siram')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bag: { 0: 'melon 3' } });
  expect(await cell(page, '2:1,3')).toEqual({ crop: 'melon', step: 2, wet: null });

  // It asks before the plant is gone.
  await page.keyboard.press('KeyQ');
  await expect(work(page, 'Yakin cabut?')).toBeVisible();
  expect(await cell(page, '2:1,3')).toMatchObject({ crop: 'melon' });
  await page.keyboard.press('KeyQ');
  await expect(work(page, 'abut')).toBeHidden();
  expect(await cell(page, '2:1,3')).toEqual({ crop: null, step: 0, wet: null });

  // Corn belongs somewhere else.
  await page.keyboard.press('KeyE');
  await expect(page.getByText('Jagung itu tanaman tier 1. Tanam di Kebun Tier 1.')).toBeVisible();
  expect(await belongings(page)).toMatchObject({ bar: { 0: 'seed-corn 2' } });
  await page.keyboard.press('Digit2');
  await work(page, 'Tanam Melon').click();
  await expect(work(page, 'Siram')).toBeVisible();
  expect(await cell(page, '2:1,3')).toEqual({ crop: 'melon', step: 0, wet: null });
});

/** From the door to the bed 5,1 of the trees, looking at it from the right. */
async function walkToTheTree(page: Page) {
  await hold(page, 'ArrowDown', ({ y }) => y > 27.4 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 34 * CELL);
  await hold(page, 'ArrowDown', ({ y }) => y > 34.3 * CELL);
  await hold(page, 'ArrowLeft', ({ x }) => x < 33 * CELL);
}

test('an axe fells a tree with four blows, which gives wood and room for another tree', async ({ page }) => {
  const tree = { crop: 'coconut', step: 4, wet: null };
  await enterWith(page, owner({ level: 4, farm: { '3:5,1': tree }, bar: [seeds('banana', 1), { id: 'axe-old', count: 1 }], hand: 0 }));
  await walkToTheTree(page);
  await work(page, 'Tebang').click();
  await expect(page.getByText('Pegang kapaknya dulu: tekan kotak 2 di bawah.')).toBeVisible();
  await page.keyboard.press('Digit2');
  for (let blow = 1; blow <= 4; blow += 1) {
    expect(await cell(page, '3:5,1'), `before blow ${blow}`).toEqual(tree);
    await page.keyboard.press('KeyQ');
    // The next blow only counts when the axe is back.
    await page.waitForTimeout(700);
  }
  await expect(page.getByText('Pohonnya tumbang! Dapat 4 Kayu.')).toBeVisible();
  expect((await saved(page)).xp).toBe(startOf(10) + FELL_XP);
  await expect(work(page, 'Tebang')).toBeHidden();
  expect(await cell(page, '3:5,1')).toEqual({ crop: null, step: 0, wet: null });
  expect(await belongings(page)).toMatchObject({ bag: { 0: 'wood 4' }, bar: { 1: 'axe-old 1' }, hand: 1 });
  await page.keyboard.press('Digit1');
  await work(page, 'Tanam Pisang').click();
  await expect(work(page, 'Siram')).toBeVisible();
  expect(await cell(page, '3:5,1')).toEqual({ crop: 'banana', step: 0, wet: null });
});

test('without an axe the game tells where one is', async ({ page }) => {
  await enterWith(page, owner({ level: 4, farm: { '3:5,1': { crop: 'banana', step: 4, wet: null } } }));
  await walkToTheTree(page);
  await work(page, 'Tebang').click();
  await expect(page.getByText('Butuh kapak buat nebang. Ambil dulu di tunggul depan rumah.')).toBeVisible();
  expect(await cell(page, '3:5,1')).toMatchObject({ crop: 'banana', step: 4 });
});

test('new earth can be tilled in the first garden', async ({ page }) => {
  await enterWith(page, owner({ farm: { '1:0,0': { crop: null, step: 0, wet: null } }, bar: [hoe] }));
  await walkToTheSign(page);
  const bed = await walkToTheEarth(page);
  await work(page, 'E Cangkul').click();
  await expect(page.getByText('Pegang cangkulnya dulu: tekan kotak 1 di bawah.')).toBeVisible();
  await page.keyboard.press('Digit1');
  await page.keyboard.press('KeyE');
  await expect(work(page, 'Tanam bibit')).toBeVisible();
  expect(await cell(page, bed)).toEqual({ crop: null, step: 0, wet: null });
  await work(page, 'Tanam bibit').click();
  await expect(page.getByText('Kamu belum punya bibit. Beli di Toko Sanverse di kampung.')).toBeVisible();
});

test('the shop buys the harvest and sells seeds, and the fish stay for the wolf', async ({ page }) => {
  await enterWith(page, owner({ coins: 10, bag: [{ id: 'melon', count: 3 }, { id: 'radish', count: 2 }, { id: 'koi', count: 1 }] }));
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowDown', ({ y }) => y > 17.4 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 40.4 * CELL);
  await work(page, 'Belanja di toko').click();
  const shop = page.getByRole('dialog', { name: 'Toko Sanverse' });
  await expect(shop.getByText('Melon ×3')).toBeVisible();
  await expect(shop.getByText(/Koi/)).toHaveCount(0);
  await button(page, 'Jual 1 Melon').click();
  await expect(shop.getByText('Melon ×2')).toBeVisible();
  expect((await belongings(page)).coins).toBe(52);
  await page.getByRole('button', { name: /^Jual semua/ }).click();
  expect(await belongings(page)).toMatchObject({ coins: 52 + 84 + 18, bag: { 2: 'koi 1' } });

  await button(page, 'Beli bibit').click();
  await button(page, 'Beli 5 bibit Jagung').click();
  await expect(shop.getByText('punya 5')).toBeVisible();
  await expect(button(page, 'Beli 5 bibit Jagung')).toBeDisabled();
  await button(page, 'Beli 1 bibit Jagung').click();
  expect(await belongings(page)).toMatchObject({ coins: 4, bar: { 0: 'seed-corn 6' } });
  await expect(button(page, 'Beli 1 bibit Lobak')).toBeDisabled();
  await expect(shop.getByRole('region', { name: 'Tier 2' })).toContainText('buka Kebun Tier 2 dulu');
});

test.describe('on a phone', () => {
  test.use(PHONE);

  test('a tap on the earth plants and waters, and tells how long it takes', async ({ page }) => {
    await enterWith(page, owner({ farm: tilled(1), bar: [seeds('corn', 3), can], hand: 0 }));
    await walkToTheSign(page);
    await walkToTheEarth(page);
    // On this screen a pixel of the world is a pixel of the screen, and 50 pixels above the foot of the player is the middle.
    const { x, y } = await player(page);
    const [left, top] = plot.gardens[0];
    const tap = (column: number, row: number) => page.touchscreen.tap(PHONE.viewport.width / 2 + left + (column + 0.5) * CELL - x, PHONE.viewport.height / 2 + top + (row + 0.5) * CELL - (y - 50));
    await tap(5, 3);
    await expect.poll(async () => (await cell(page, '1:5,3')).crop).toBe('corn');
    await button(page, 'Pegang Penyiram').tap();
    await tap(5, 3);
    await expect.poll(async () => (await cell(page, '1:5,3')).wet).not.toBeNull();
    // Nothing else can be done while the player is still watering.
    await expect(async () => {
      await tap(5, 3);
      await expect(page.getByText(/Jagung lagi tumbuh, tunggu 3 menit lagi/)).toBeVisible({ timeout: 700 });
    }).toPass({ timeout: 12_000 });
  });
});

test('seeds of a higher tier can only be bought when their land is open', async ({ page }) => {
  await enterWith(page, owner({ level: 3, coins: 5000 }));
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  await hold(page, 'ArrowDown', ({ y }) => y > 17.4 * CELL);
  await hold(page, 'ArrowRight', ({ x }) => x > 40.4 * CELL);
  await work(page, 'Belanja di toko').click();
  await expect(button(page, 'Beli 1 bibit Lobak')).toBeEnabled();
  await expect(button(page, 'Beli 1 bibit Melon')).toBeEnabled();
  await expect(button(page, 'Beli 1 bibit Pisang')).toBeDisabled();
});
