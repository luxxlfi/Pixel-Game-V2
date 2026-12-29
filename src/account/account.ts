import { SERVER } from '../data/server';
import { isBlank, readSave, replaceSave, watchSave, type GameSave } from '../storage/gameSave';
import { takeLoginAnswer } from './loginAnswer';
import type { Server } from './server';

/**
 * Keeps the save of the browser and the one of the Google account the same. The game itself only knows the one of the browser, so it can be
 * played without a login and without a connection. The account counts: whoever logs in gets what is there, and what somebody played on this
 * device without a login waits until they log out again. Only an account that has nothing yet takes over what is in the browser.
 */
export interface Account {
  /** off: this copy of the game has no server. */
  state: 'off' | 'out' | 'opening' | 'in';
  /** The name of the Google account. Only its owner gets to see it. */
  name: string;
  /** Whether the account has everything that is in the browser. */
  saving: 'saved' | 'waiting' | 'failed';
  note: string | null;
  /** Goes up when another save took the place of the one that is on the screen. */
  loads: number;
}

/** What the browser remembers of the account. */
interface Link {
  user: string;
  name: string;
  /** The save of the account that the one in the browser goes on from. 0: the account has none yet. */
  rev: number;
  /** The browser has something that the account does not have yet. */
  ahead: boolean;
  /** The marks of the saves that were sent without an answer since. One of them may have arrived all the same. */
  sent: string[];
}

interface MarkedSave extends GameSave { mark?: string }

const LINK_KEY = 'pixel-world:account';
const GUEST_KEY = 'pixel-world:guest-save';
/** Milliseconds from a change until it is sent, until a failed attempt is repeated, and that the start menu waits for the account. */
const [SOON, AGAIN, PATIENCE] = [6_000, 20_000, 8_000];
const NOTES = {
  offline: 'Belum bisa nyambung ke server. Coba lagi sebentar, ya.',
  cancelled: 'Login-nya belum jadi. Coba lagi, ya.',
  expired: 'Kamu udah keluar dari akun. Masuk lagi biar progresnya tetap tersimpan.',
  newer: 'Progres terbaru dari akunmu udah dimuat.',
  unsaved: 'Progres terakhirmu belum sempat tersimpan. Cek internetnya, terus coba keluar lagi.',
};

let account: Account = { state: SERVER.url && SERVER.key ? 'out' : 'off', name: '', saving: 'saved', note: null, loads: 0 };
const listeners = new Set<() => void>();
export const readAccount = () => account;
export function watchAccount(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function show(change: Partial<Account>): void {
  account = { ...account, ...change };
  for (const listener of listeners) listener();
}

function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown): void {
  if (value === null) localStorage.removeItem(key);
  else localStorage.setItem(key, JSON.stringify(value));
}

let link: Link | null = null;
function setLink(next: Link | null): void {
  link = next;
  write(LINK_KEY, next);
}

/** The same text for the same save. The database puts the parts of a save into an order of its own. */
const textOf = (save: GameSave | null) => {
  const { progress = null, characters = {}, lastSlot = null } = save ?? {};
  return JSON.stringify({ progress, characters, lastSlot }, (_key, value: unknown) => (value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([one], [other]) => (one < other ? -1 : 1)))
    : value));
};
/** The save as it was at the last look. */
let seen = '';

/** Puts a save on the screen, unless it is there already. */
function load(save: GameSave | null, note: string | null = null): void {
  const text = textOf(save);
  if (text === textOf(readSave())) return;
  replaceSave(save);
  seen = text;
  show({ loads: account.loads + 1, note });
}

let server: Server | null = null;
let isRetryable: (error: unknown) => boolean = () => true;
async function connect(): Promise<Server> {
  if (server) return server;
  const { createServer, isAuthRetryableFetchError } = await import('./server');
  isRetryable = isAuthRetryableFetchError;
  server ??= createServer();
  return server;
}

/** Sends the save of the browser. False: the account has another one by now. */
async function send(to: Server, { user, rev }: Link): Promise<boolean> {
  const save = readSave();
  // Somebody who has not even made a character has nothing worth keeping.
  if (isBlank(save)) return true;
  const mark = crypto.randomUUID();
  setLink({ ...link!, sent: [...link!.sent, mark].slice(-50) });
  const marked: MarkedSave = { ...save, mark };
  const { data, error } = rev === 0
    ? await to.from('saves').insert({ id: user, save: marked, rev: 1 }).select('rev')
    : await to.from('saves').update({ save: marked, rev: rev + 1 }).eq('id', user).eq('rev', rev).select('rev');
  // 23505: another device was the first to save something.
  if (error && error.code !== '23505') throw error;
  if (!data?.length) return false;
  setLink({ ...link!, rev: rev + 1, ahead: textOf(readSave()) !== textOf(save), sent: [] });
  return true;
}

/** Brings the browser and the account together. */
async function meet(): Promise<void> {
  const to = await connect();
  const { data: { session }, error } = await to.auth.getSession();
  if (!session) {
    if (error && isRetryable(error)) throw error;
    show({ state: 'out', note: link ? NOTES.expired : account.note });
    return;
  }
  const { id: user, user_metadata: about, email } = session.user;
  const name = String(about?.full_name || about?.name || email || 'Akun Google');
  if (link?.user === user && link.rev > 0 && link.ahead && await send(to, link)) return show({ state: 'in', name });

  const { data: row, error: trouble } = await to.from('saves').select('rev').eq('id', user).maybeSingle();
  if (trouble) throw trouble;
  if (row && !(link?.user === user && link.rev === row.rev)) {
    const { data: full, error: missing } = await to.from('saves').select('save, rev').eq('id', user).single();
    if (missing) throw missing;
    const save = full.save as MarkedSave;
    // It is from this browser: it arrived, only the answer got lost.
    if (link?.user === user && save.mark && link.sent.includes(save.mark)) setLink({ ...link, rev: full.rev as number, ahead: textOf(readSave()) !== textOf(save), sent: [] });
    else {
      const isFirst = link?.user !== user;
      if (!link && !isBlank(readSave())) write(GUEST_KEY, readSave());
      setLink({ user, name, rev: full.rev as number, ahead: false, sent: [] });
      load(save, isFirst ? null : NOTES.newer);
    }
  } else if (!row && link?.user !== user) {
    // What another account left behind does not belong to this one.
    if (link) load(read<GameSave>(GUEST_KEY));
    write(GUEST_KEY, null);
    setLink({ user, name, rev: 0, ahead: true, sent: [] });
  } else if (!row && link) setLink({ ...link, rev: 0, ahead: true });
  if (link?.ahead && !await send(to, link)) again = true;
  show({ state: 'in', name });
}

let running: Promise<void> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const later = (wait: number) => {
  clearTimeout(timer);
  timer = setTimeout(() => { timer = undefined; void refresh(); }, wait);
};

/** One meeting at a time. Whoever asks for one in between gets another one right after it. */
function refresh(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  clearTimeout(timer);
  timer = undefined;
  running = (async () => {
    try {
      do {
        again = false;
        await meet();
      } while (again);
      show({ saving: link?.ahead && !isBlank(readSave()) ? 'waiting' : 'saved' });
      if (account.saving === 'waiting') later(SOON);
    } catch (error) {
      console.warn('The account cannot be reached.', error);
      show(link ? { state: 'in', name: link.name, saving: 'failed' } : { state: 'out', note: NOTES.offline });
      if (link) later(AGAIN);
    } finally {
      running = null;
    }
  })();
  return running;
}

/** Called once, before anything of the game is on the screen. */
export function startAccount(): void {
  const { code, failed } = takeLoginAnswer(window);
  if (account.state === 'off') return;
  link = read<Link>(LINK_KEY);
  try {
    seen = textOf(readSave());
  } catch {
    // Without storage there is no login either.
    show({ state: 'off' });
    return;
  }
  watchSave(() => {
    if (!link || account.state === 'out') return;
    const text = textOf(readSave());
    if (text === seen) return;
    seen = text;
    if (!link.ahead) setLink({ ...link, ahead: true });
    if (account.saving === 'saved') show({ saving: 'waiting' });
    if (timer === undefined) later(SOON);
  });
  const look = () => { if (link && account.state === 'in') void refresh(); };
  document.addEventListener('visibilitychange', look);
  window.addEventListener('online', look);
  // Coming back from Google with the back button shows the page as it was left.
  window.addEventListener('pageshow', (event) => { if (event.persisted && account.state === 'opening') show({ state: link ? 'in' : 'out' }); });

  if (failed) show({ note: NOTES.cancelled });
  if (!code && !link) return;
  show({ state: 'opening', name: link?.name ?? '' });
  if (link) setTimeout(() => { if (account.state === 'opening') show({ state: 'in', saving: 'failed' }); }, PATIENCE);
  void (async () => {
    if (code) {
      try {
        const { error } = await (await connect()).auth.exchangeCodeForSession(code);
        if (error) throw error;
      } catch (error) {
        console.warn('The login did not work.', error);
        show({ note: NOTES.cancelled });
      }
    }
    await refresh();
  })();
}

/** Proves to the server of the world who is playing. null: without a login, or if it cannot be renewed right now. */
export async function takeToken(): Promise<string | null> {
  if (!link && account.state !== 'opening') return null;
  try {
    // The login may still be on its way.
    await running;
    const { data } = await (await connect()).auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

/** Goes to Google, which leads back to this page. */
export async function logIn(): Promise<void> {
  show({ state: 'opening', note: null });
  // On a phone the game sits in a frame, and Google does not let anybody log in there.
  const page = window.frameElement ? window.parent : window;
  try {
    const { data, error } = await (await connect()).auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: page.location.origin + page.location.pathname, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
    });
    if (error) throw error;
    page.location.assign(data.url);
  } catch (error) {
    console.warn('The login cannot start.', error);
    show({ state: 'out', note: NOTES.offline });
  }
}

/** Leaves the account, once it has everything. Afterwards the browser has what was played here without a login. */
export async function logOut(): Promise<void> {
  await refresh();
  if (account.state !== 'in') return;
  const isSafe = !link?.ahead || isBlank(readSave());
  const { error } = isSafe && server ? await server.auth.signOut({ scope: 'local' }) : { error: true };
  if (error) return show({ note: NOTES.unsaved });
  clearTimeout(timer);
  timer = undefined;
  setLink(null);
  show({ state: 'out', name: '', saving: 'saved', note: null });
  load(read<GameSave>(GUEST_KEY));
  write(GUEST_KEY, null);
}

export const forgetNote = () => { if (account.note) show({ note: null }); };
