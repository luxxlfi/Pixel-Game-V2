import { expect, test, type Browser, type Page } from '@playwright/test';
import { button, finish } from './characters';
import { FakeServer } from './fakeServer';
import { saved, worldReady } from './walking';

const plate = (page: Page) => page.locator('.account-plate');
const PROGRESS = 'pixel-world:progress';

/** A device that knows the server but nobody yet. */
async function device(browser: Browser, server: FakeServer, options = {}): Promise<Page> {
  const context = await browser.newContext(options);
  await server.serve(context);
  const page = await context.newPage();
  page.on('pageerror', (error) => { throw error; });
  await page.goto('/');
  return page;
}

/** Makes a character and gets some coins, as somebody does who has played for a while. */
async function play(page: Page, name: string, coins: number) {
  await button(page, 'Kustomisasi Karakter').click();
  await page.getByLabel('Nama Karakter').fill(name);
  await finish(page);
  await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), tutorial: 99, coins: value })), [PROGRESS, coins] as const);
  await page.reload();
}

async function logIn(page: Page) {
  await button(page, 'Masuk dengan Google').click();
  await page.getByRole('link', { name: 'Pilih akun' }).click();
  await expect(plate(page)).toHaveClass(/saved/);
}

const nameOf = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('pixel-world:character-slot:1') ?? 'null') as { name?: string } | null)?.name ?? null);
/** Another tab came to the front, and now this one again. */
const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('the first login takes along what was played, and another device goes on with it', async ({ browser }) => {
  const server = new FakeServer();
  const laptop = await device(browser, server);
  await play(laptop, 'Sari', 250);
  await logIn(laptop);
  await expect(plate(laptop)).toHaveText('Budi Tes');
  expect(new URL(laptop.url()).search, 'the answer of the login is gone from the address').toBe('');
  expect(server.row).toMatchObject({ rev: 1, save: { progress: { coins: 250 }, characters: { 1: { name: 'Sari' } } } });

  const phone = await device(browser, server);
  await logIn(phone);
  expect([(await saved(phone)).coins, await nameOf(phone)]).toEqual([250, 'Sari']);
  // It is on the screen too, not only in the storage.
  await button(phone, 'Kustomisasi Karakter').click();
  await expect(phone.getByLabel('Nama Karakter')).toHaveValue('Sari');
  await phone.getByLabel('Nama Karakter').fill('  Sari   Laut ');
  await finish(phone);
  await expect.poll(() => server.row?.save.characters[1].name, { timeout: 15_000 }).toBe('Sari Laut');

  // The laptop finds out as soon as somebody looks at it again.
  await comeBack(laptop);
  await expect(laptop.getByText('Progres terbaru dari akunmu udah dimuat.')).toBeVisible();
  expect(await nameOf(laptop)).toBe('Sari Laut');
  // The login stays, and so does the progress.
  await laptop.reload();
  await expect(plate(laptop)).toHaveClass(/saved/);
  expect((await saved(laptop)).coins).toBe(250);
});

test('the account counts, and what was played without it comes back after leaving it', async ({ browser }) => {
  const server = new FakeServer();
  server.rows.set(server.user.id, { id: server.user.id, rev: 4, save: { progress: { schemaVersion: 10, coins: 900, tutorial: 99 }, characters: { 1: { schemaVersion: 2, gender: 'male', name: 'Joko' } }, lastSlot: '1' } });
  const page = await device(browser, server);
  await play(page, 'Tamu', 30);
  await logIn(page);
  expect([(await saved(page)).coins, await nameOf(page)]).toEqual([900, 'Joko']);
  await plate(page).click();
  await expect(page.getByRole('dialog', { name: 'Akun Kamu' })).toContainText('Budi Tes');
  await button(page, 'Keluar dari akun').click();
  await expect(plate(page)).toHaveText('Masuk dengan Google');
  expect([(await saved(page)).coins, await nameOf(page)]).toEqual([30, 'Tamu']);
  expect(server.row?.save.characters[1].name).toBe('Joko');

  // Somebody else on the same device starts with what was played without a login.
  server.user = { id: '22222222-2222-4222-8222-222222222222', name: 'Orang Lain' };
  await logIn(page);
  await expect(plate(page)).toHaveText('Orang Lain');
  expect(server.row).toMatchObject({ rev: 1, save: { progress: { coins: 30 }, characters: { 1: { name: 'Tamu' } } } });
});

test('without a connection the game goes on, and the account gets everything later', async ({ browser }) => {
  const server = new FakeServer();
  const page = await device(browser, server);
  await play(page, 'Sari', 10);
  await logIn(page);
  server.online = false;
  await button(page, 'Kustomisasi Karakter').click();
  await page.getByLabel('Nama Karakter').fill('Dewi');
  await finish(page);
  await expect(plate(page)).toHaveClass(/failed/, { timeout: 15_000 });
  // Leaving now would lose something.
  await plate(page).click();
  await button(page, 'Keluar dari akun').click();
  await expect(page.getByText('Progres terakhirmu belum sempat tersimpan.')).toBeVisible();
  await button(page, 'Tutup').click();
  // The game can be opened again and played all the same.
  await page.reload();
  await expect(plate(page)).toHaveClass(/failed/, { timeout: 15_000 });
  await button(page, 'Mulai Game').click();
  await worldReady(page);
  server.online = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(() => server.row?.save.characters[1].name).toBe('Dewi');
  await expect(page.locator('.world-host')).toBeVisible();
});

test('a lost answer does not throw anybody back', async ({ browser }) => {
  const server = new FakeServer();
  const page = await device(browser, server);
  await play(page, 'Sari', 10);
  await logIn(page);
  server.answers = false;
  const rename = async (name: string) => {
    await button(page, 'Kustomisasi Karakter').click();
    await page.getByLabel('Nama Karakter').fill(name);
    await finish(page);
  };
  await rename('Dewi');
  await expect.poll(() => server.row?.save.characters[1].name, { timeout: 15_000 }).toBe('Dewi');
  await expect(plate(page)).toHaveClass(/failed/);
  await rename('Ayu');
  server.answers = true;
  await comeBack(page);
  await expect.poll(() => server.row?.save.characters[1].name, { timeout: 15_000 }).toBe('Ayu');
  expect(await nameOf(page)).toBe('Ayu');
  await expect(page.getByText('Progres terbaru dari akunmu udah dimuat.')).toHaveCount(0);
});

test('whoever changes their mind at Google goes on without a login', async ({ browser }) => {
  const page = await device(browser, new FakeServer());
  await button(page, 'Masuk dengan Google').click();
  await page.getByRole('link', { name: 'Batal' }).click();
  await expect(page.getByText('Login-nya belum jadi.')).toBeVisible();
  await expect(plate(page)).toBeEnabled();
  expect(new URL(page.url()).search).toBe('');
});

test('on a phone the whole page goes to Google, and the game in the frame is logged in afterwards', async ({ browser }) => {
  const server = new FakeServer();
  const page = await device(browser, server, { viewport: { width: 375, height: 640 }, hasTouch: true, isMobile: true });
  const game = page.frameLocator('iframe[title="Sanverse"]');
  await game.locator('.account-plate').evaluate((button: HTMLElement) => button.click());
  await page.getByRole('link', { name: 'Pilih akun' }).click();
  await expect(game.locator('.account-plate')).toHaveText('Budi Tes');
  expect(new URL(page.url()).search).toBe('');
  await page.reload();
  await expect(game.locator('.account-plate')).toHaveText('Budi Tes');
});

test('a character needs a name', async ({ page }) => {
  await page.goto('/');
  await button(page, 'Mulai Game').click();
  const name = page.getByLabel('Nama Karakter');
  await name.fill('   ');
  await button(page, 'Simpan dan lanjut').click();
  await expect(name).toBeFocused();
  await expect(page.getByText('Kasih nama karaktermu dulu, ya.')).toBeVisible();
  await name.fill('Budi');
  await button(page, 'Simpan dan lanjut').click();
  await button(page, 'Kustomisasi Karakter').click();
  await expect(name).toHaveValue('Budi');
});
