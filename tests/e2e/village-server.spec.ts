/// <reference types="node" />
import { expect, test } from '@playwright/test';
import { CLOSED, MOST_PEOPLE, VERSION, type FromPlayer, type ToPlayer } from '../../server/src/protocol';
import { canRunVillage, VillageServer } from './villageServer';

test.describe.configure({ mode: 'serial' });
test.skip(!canRunVillage, 'The tools of the server are not installed: npm install in the folder "server".');

const server = new VillageServer(8791);
test.beforeAll(() => server.start());
test.afterAll(() => server.stop());

const LOOK = { gender: 'male', height: 'tall', cosmetics: { hair: 'mulet', hat: null }, hairColor: '#112233', hairHighlight: null, skinColor: null } as const;
const PLACE = { x: 100, y: 200, vx: 0, vy: 0, facing: 'front' } as const;

/** Somebody with a connection, and everything that the server tells them. */
class Player {
  readonly heard: ToPlayer[] = [];
  code = 0;
  private readonly socket: WebSocket;

  constructor(origin = 'http://localhost:5173', address = '10.0.0.1') {
    // Node lets a program choose the headers.
    this.socket = new WebSocket(`${server.url}/village`, { headers: { Origin: origin, 'CF-Connecting-IP': address } } as never);
    this.socket.addEventListener('message', ({ data }) => { if (data !== 'pong') this.heard.push(JSON.parse(data as string) as ToPlayer); });
    this.socket.addEventListener('close', ({ code }) => { this.code = code; });
  }

  async join(name: string, token: string | null = null, version = VERSION): Promise<this> {
    await expect.poll(() => this.socket.readyState).toBe(WebSocket.OPEN);
    this.say({ do: 'join', version, name, level: 3, look: LOOK, token, ...PLACE });
    return this;
  }

  say(message: FromPlayer | string): void { this.socket.send(typeof message === 'string' ? message : JSON.stringify(message)); }
  leave(): void { this.socket.close(); }
  all<Kind extends ToPlayer['is']>(kind: Kind) { return this.heard.filter((one): one is Extract<ToPlayer, { is: Kind }> => one.is === kind); }
  async here() {
    await expect.poll(() => this.all('here').length).toBe(1);
    return this.all('here')[0];
  }
}

test('people in the village see each other come, walk, rise and leave', async () => {
  const first = await new Player().join('Budi');
  const { you, people, mayTalk } = await first.here();
  expect([people, mayTalk]).toEqual([[], false]);

  const second = await new Player().join('Sari');
  const seen = (await second.here()).people;
  expect(seen).toEqual([{ id: you, who: '', name: 'Budi', level: 3, look: { ...LOOK, cosmetics: { hair: 'mulet' } }, ...PLACE }]);
  await expect.poll(() => first.all('join').map(({ person }) => person.name)).toEqual(['Sari']);

  second.say({ do: 'step', x: 150.4, y: -5, vx: 172, vy: 99999, facing: 'right' });
  second.say({ do: 'level', level: 4 });
  const { id } = first.all('join')[0].person;
  await expect.poll(() => first.heard.slice(2)).toEqual([{ is: 'step', id, x: 150, y: 0, vx: 172, vy: 260, facing: 'right' }, { is: 'level', id, level: 4 }]);
  // Nobody hears about themselves.
  expect(second.all('step')).toEqual([]);

  const third = await new Player().join('Tono');
  expect((await third.here()).people.map(({ name, x, level }) => [name, x, level])).toEqual([['Budi', 100, 3], ['Sari', 150, 4]]);

  second.leave();
  await expect.poll(() => first.all('leave')).toEqual([{ is: 'leave', id }]);
  first.leave();
  third.leave();
});

// Has to come before the other tests with logins: afterwards the server knows the keys for them already.
test('the login of everybody counts when several come at the same moment', async () => {
  const names = ['Budi', 'Sari', 'Tono'];
  const tokens = await Promise.all(names.map((name) => server.login(`akun-${name}`)));
  const players = await Promise.all(names.map((name, index) => new Player().join(name, tokens[index])));
  const answers = await Promise.all(players.map((player) => player.here()));
  expect(answers.map(({ mayTalk }) => mayTalk)).toEqual([true, true, true]);
  for (const player of players) player.leave();
});

test('only those who are logged in can talk, and only with a real login', async () => {
  const listener = await new Player().join('Budi');
  await listener.here();
  const speaker = await new Player().join('Sari', await server.login('akun-sari'));
  expect((await speaker.here()).mayTalk).toBe(true);
  speaker.say({ do: 'say', text: '  halo   semua, buka www.jahat.com ' });
  await expect.poll(() => listener.all('say').map(({ text }) => text)).toEqual(['halo semua, buka ***']);
  // They also hear themselves, the way that everybody else does.
  await expect.poll(() => speaker.all('say').length).toBe(1);
  // Nothing of the account gets around.
  const { person } = listener.all('join')[0];
  expect(person.who).toMatch(/^[0-9a-f]{16}$/);
  expect(JSON.stringify(listener.heard)).not.toContain('akun-sari');

  listener.say({ do: 'say', text: 'halo juga' });
  await expect.poll(() => listener.all('unsaid')).toEqual([{ is: 'unsaid', why: 'login' }]);

  const real = await server.login('akun-lain');
  const [head, , signature] = real.split('.');
  const other = Buffer.from(JSON.stringify({ sub: 'akun-sari', aud: 'authenticated', exp: 9e9 })).toString('base64url');
  const past = Math.floor(Date.now() / 1000) - 10;
  for (const token of ['nonsense', `${head}.${other}.${signature}`, await server.login('x', { exp: past }), await server.login('x', { iss: 'https://lain.supabase.co/auth/v1' }), await server.login('x', { aud: 'anon' })]) {
    const player = await new Player().join('Palsu', token);
    expect((await player.here()).mayTalk).toBe(false);
    player.leave();
  }
  expect(speaker.code).toBe(0);
  speaker.leave();
  listener.leave();
});

test('too much talk is not passed on, and nonsense ends the connection', async () => {
  const token = await server.login('akun-ribut');
  const [loud, quiet] = [await new Player().join('Ribut', token), await new Player().join('Tenang')];
  await Promise.all([loud.here(), quiet.here()]);
  for (let index = 0; index < 12; index += 1) loud.say({ do: 'say', text: `pesan ${index}` });
  await expect.poll(() => loud.all('unsaid').length).toBeGreaterThanOrEqual(7);
  expect(quiet.all('say').length).toBeLessThanOrEqual(5);

  for (const message of ['{', 'null', 'x'.repeat(7000)]) {
    const player = await new Player().join('Aneh');
    await player.here();
    player.say(message);
    await expect.poll(() => player.code).toBe(CLOSED.nonsense);
  }
  for (let index = 0; index < 90; index += 1) quiet.say({ do: 'step', ...PLACE });
  await expect.poll(() => quiet.code).toBe(CLOSED.nonsense);
  await expect.poll(() => loud.all('leave').length).toBe(4);
  loud.leave();
});

test('an account is in the village once, an old game is told so, and other pages stay outside', async () => {
  const before = await new Player().join('Sari', await server.login('akun-sari'));
  await before.here();
  const after = await new Player().join('Sari', await server.login('akun-sari'));
  expect((await after.here()).people).toEqual([]);
  await expect.poll(() => before.code).toBe(CLOSED.elsewhere);
  const old = await new Player().join('Lama', null, 0);
  await expect.poll(() => old.code).toBe(CLOSED.old);
  const stranger = new Player('https://lain.example');
  await expect.poll(() => stranger.code).toBe(1006);
  after.leave();
});

test('a full village is followed by the next one, and one address cannot fill them', async () => {
  const crowd: Player[] = [];
  for (let index = 0; index < MOST_PEOPLE; index += 1) crowd.push(await new Player(undefined, `10.0.1.${index % 5}`).join(`Orang ${index}`));
  expect((await crowd.at(-1)!.here()).people.length).toBe(MOST_PEOPLE - 1);
  const next = await new Player(undefined, '10.0.2.1').join('Baru');
  expect((await next.here()).people).toEqual([]);
  const many = Array.from({ length: 14 }, () => new Player(undefined, '10.0.3.1'));
  await expect.poll(() => many.filter(({ code }) => code === 1006).length).toBe(2);
  for (const player of [...crowd, next, ...many]) player.leave();
});
