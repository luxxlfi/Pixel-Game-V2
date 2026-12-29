/// <reference types="node" />
import { expect, test, type Browser, type Page } from '@playwright/test';
import { button } from './characters';
import { FakeServer } from './fakeServer';
import { hold, LOADING, PHONE, player, worldReady } from './walking';
import { canRunVillage, VillageServer } from './villageServer';

test.skip(!canRunVillage, 'The tools of the server are not installed: npm install in the folder "server".');

const server = new VillageServer(8792 + Number(process.env.TEST_PARALLEL_INDEX));
test.beforeAll(() => server.start());
test.afterAll(() => server.stop());

interface Who { name: string; look?: object; account?: string; xp?: number; options?: object }

/** Somebody with a browser of their own, in the village. account: they are logged in. */
async function enter(browser: Browser, { name, look = {}, account, xp = 0, options = {} }: Who, url: string | null = server.url): Promise<Page> {
  const context = await browser.newContext(options);
  if (account) {
    const google = new FakeServer((id) => server.login(id));
    google.user = { id: account, name: 'Nama Google' };
    await google.serve(context);
  }
  await context.addInitScript(([address, character, progress]) => {
    if (address) sessionStorage.setItem('pixel-world:server', address);
    if (localStorage.getItem('pixel-world:progress')) return;
    localStorage.setItem('pixel-world:character-slot:1', character!);
    localStorage.setItem('pixel-world:progress', progress!);
  }, [url, JSON.stringify({ schemaVersion: 2, name, gender: 'female', ...look }), JSON.stringify({ tutorial: 99, xp })]);
  const page = await context.newPage();
  page.on('pageerror', (error) => { throw error; });
  await page.goto('/');
  if (account) {
    await button(page, 'Masuk dengan Google').click();
    await page.getByRole('link', { name: 'Pilih akun' }).click();
    await expect(page.locator('.account-plate')).toHaveClass(/saved/);
  }
  await button(page, 'Mulai Game').click();
  await worldReady(page);
  await hold(page, 'ArrowDown', ({ map }) => map === 'village');
  return page;
}

const chat = (page: Page) => button(page, 'Ngobrol');
const crowd = (page: Page) => page.locator('.chat-button i');
const dots = (page: Page) => page.locator('.mini-map-mark.person');
const log = (page: Page) => page.getByRole('log', { name: 'Obrolan' });
const bubble = (page: Page, text: string) => page.locator('.chat-bubble .speech-box', { hasText: text });
/** Where the others are, as the small map shows it. */
const seen = (page: Page) => dots(page).evaluateAll((marks) => marks.map((mark) => [Number((mark as HTMLElement).dataset.x), Number((mark as HTMLElement).dataset.y)]));
const say = async (page: Page, text: string) => {
  await page.keyboard.press('Enter');
  await page.getByLabel('Pesan').fill(text);
  await page.keyboard.press('Enter');
};
const leave = (...pages: Page[]) => Promise.all(pages.map((page) => page.context().close()));

test('two players meet in the village, see each other walk, and find out who the other one is', async ({ browser }) => {
  const [budi, sari] = await Promise.all([enter(browser, { name: 'Budi' }), enter(browser, { name: 'Sari Laut', look: { gender: 'male', height: 'tall' }, xp: 120 })]);
  await Promise.all([budi, sari].map((page) => expect(crowd(page)).toHaveText('2', LOADING)));
  await Promise.all([budi, sari].map((page) => hold(page, 'ArrowDown', ({ y }) => y > 430)));
  const { x } = await player(budi);
  await hold(sari, 'ArrowRight', (place) => place.x > x + 70);

  // The way that somebody took arrives at the same spot in the other game.
  const [here, there] = [await player(budi), await player(sari)];
  await expect.poll(() => seen(budi)).toEqual([[there.x, there.y]]);
  await expect.poll(() => seen(sari)).toEqual([[here.x, here.y]]);

  // The player stands in the middle of the screen, and the others where they are from there.
  const touch = () => budi.mouse.click(640 + there.x - here.x, 360 + 50 + there.y - here.y - 50);
  const card = budi.getByRole('dialog', { name: 'Sari Laut' });
  await touch();
  await expect(card).toBeVisible();
  await expect(card).toContainText('Level 2');
  // Nobody can talk without a login, so there is nothing to mute.
  await expect(card.getByRole('button')).toHaveCount(0);
  await budi.mouse.click(300, 420);
  await expect(card).toHaveCount(0);
  await touch();
  await expect(card).toBeVisible();

  // Going home, somebody is gone for the others.
  await hold(sari, 'ArrowLeft', (place) => place.x <= x);
  await hold(sari, 'ArrowUp', ({ map }) => map === 'plot');
  await expect(card).toHaveCount(0);
  await expect(crowd(budi)).toHaveText('1');
  await expect(dots(budi)).toHaveCount(0);
  await expect(chat(sari), 'at home there is nobody to talk to').toHaveCount(0);
  await leave(budi, sari);
});

test('players who are logged in talk to each other, and can be muted', async ({ browser }) => {
  const [budi, sari] = await Promise.all([enter(browser, { name: 'Budi', account: 'akun-budi' }), enter(browser, { name: 'Sari', account: 'akun-sari', options: PHONE })]);
  await Promise.all([budi, sari].map((page) => expect(crowd(page)).toHaveText('2', LOADING)));
  const before = await player(budi);

  // What is typed belongs to the message: the letters neither move the player nor open anything.
  await budi.keyboard.press('Enter');
  await budi.keyboard.type('wasd ei 12 halo');
  expect(await player(budi)).toEqual(before);
  await expect(budi.getByRole('dialog')).toHaveCount(0);
  await budi.keyboard.press('Enter');
  await expect(budi.getByLabel('Pesan')).toHaveCount(0);
  for (const page of [budi, sari]) {
    await expect(log(page)).toContainText('Budi: wasd ei 12 halo');
    await expect(bubble(page, 'wasd ei 12 halo')).toBeVisible();
  }
  await budi.keyboard.press('Enter');
  await budi.keyboard.type('tidak jadi');
  await budi.keyboard.press('Escape');
  await expect(budi.getByLabel('Pesan')).toHaveCount(0);
  await expect(budi.locator('#world-menu')).toHaveCount(0);

  await chat(sari).tap();
  await sari.getByLabel('Pesan').fill('halo Budi');
  await button(sari, 'Kirim').tap();
  await expect(log(budi)).toContainText('Sari: halo Budi');
  await expect(log(budi)).not.toContainText('tidak jadi');

  // Muted, somebody is still there but says nothing, also after coming back.
  await hold(sari, 'ArrowDown', ({ y }) => y > 430);
  await hold(budi, 'ArrowDown', ({ y }) => y > 430);
  await hold(sari, 'ArrowDown', ({ y }) => y > 430);
  await hold(sari, 'ArrowRight', ({ x }) => x > before.x + 70);
  const [here, there] = [await player(budi), await player(sari)];
  await expect.poll(() => seen(budi)).toEqual([[there.x, there.y]]);
  await budi.mouse.click(640 + there.x - here.x, 360 + there.y - here.y);
  await button(budi, 'Bisukan').click();
  await expect(button(budi, 'Dengar lagi')).toBeVisible();
  await say(sari, 'masih dengar?');
  await expect(log(sari)).toContainText('Sari: masih dengar?');
  await say(budi, 'penutup');
  await expect(log(budi)).toContainText('Budi: penutup');
  await expect(log(budi)).not.toContainText('masih dengar?');
  expect(await budi.evaluate(() => JSON.parse(localStorage.getItem('pixel-world:muted')!))).toHaveLength(1);
  await leave(budi, sari);
});

test('a guest is asked to log in for the chat', async ({ browser }) => {
  const guest = await enter(browser, { name: 'Tamu' });
  await expect(crowd(guest)).toHaveText('1');
  await guest.keyboard.press('Enter');
  await expect(guest.getByText('Login dulu, ya, biar bisa ngobrol.')).toBeVisible();
  await expect(guest.getByLabel('Pesan')).toHaveCount(0);
  await expect(button(guest, 'Login pakai Google')).toBeVisible();
  await button(guest, 'Tutup').click();
  await expect(chat(guest)).toBeVisible();
  await leave(guest);
});

test('without the server the village goes on, and people come back with it', async ({ browser }) => {
  const [alone, budi, sari] = await Promise.all([enter(browser, { name: 'Sendiri' }, null), enter(browser, { name: 'Budi' }), enter(browser, { name: 'Sari' })]);
  await expect(chat(alone)).toHaveCount(0);
  await expect(crowd(budi)).toHaveText('2', LOADING);
  server.stop();
  await expect(crowd(budi)).toHaveCount(0);
  await expect(dots(budi)).toHaveCount(0);
  await chat(budi).click();
  await expect(budi.getByText('Belum nyambung ke pemain lain.')).toBeVisible();
  await button(budi, 'Tutup').click();
  const { y } = await player(budi);
  await hold(budi, 'ArrowDown', (place) => place.y > y + 60);
  await server.start();
  await expect(crowd(budi)).toHaveText('2', { timeout: 40_000 });
  await expect(dots(sari)).toHaveCount(1);
  await leave(alone, budi, sari);
});
