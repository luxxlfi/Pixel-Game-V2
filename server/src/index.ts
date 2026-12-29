import { DurableObject } from 'cloudflare:workers';
import { Logins, markOf } from './login.ts';
import { CLOSED, LONGEST_NAME, LONGEST_TALK, MOST_PEOPLE, PING, PONG, VERSION, type Facing, type FromPlayer, type Look, type Person, type Step, type ToPlayer } from './protocol.ts';
import { tidyName, tidyTalk } from './words.ts';

interface Env {
  WORLD: DurableObjectNamespace<World>;
  SUPABASE_URL: string;
  GAME: string;
}

/** Kept with a connection, so that it is still there after the object has slept. Before somebody has joined there is no person. */
interface Seat { village: string; person: Person | null }

/** The most connections from one address: a family or a class in school shares one. */
const MOST_FROM_ONE = 12;
/** How many messages somebody may send at once, and how many more every second. The game sends far fewer. */
const [MESSAGES, MORE_MESSAGES] = [60, 20];
/** The same for what they say. */
const [WORDS, MORE_WORDS] = [4, 0.4];
/** The longest message, in letters. */
const LONGEST_MESSAGE = 6_000;
/** Milliseconds without a sign after which somebody is gone, and between two looks for them. The game sends a sign every 25 seconds. */
const [GONE, SWEEP] = [80_000, 20_000];
/** No spot of a map is further away, and nobody walks faster. */
const [FARTHEST, FASTEST] = [8_000, 260];

const FACINGS: Facing[] = ['front', 'right', 'back', 'left'];
const isLocal = (origin: string) => /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);

const number = (value: unknown, least: number, most: number) => (typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.max(least, Math.min(most, value))) : least);
const oneOf = <T>(value: unknown, list: readonly T[]) => (list.includes(value as T) ? (value as T) : list[0]);
const color = (value: unknown) => (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : null);
const readStep = ({ x, y, vx, vy, facing }: Partial<Step>): Step => ({ x: number(x, 0, FARTHEST), y: number(y, 0, FARTHEST), vx: vx ? number(vx, -FASTEST, FASTEST) : 0, vy: vy ? number(vy, -FASTEST, FASTEST) : 0, facing: oneOf(facing, FACINGS) });
const readLook = (look: Partial<Look> | undefined): Look => ({
  gender: oneOf(look?.gender, ['female', 'male'] as const),
  height: oneOf(look?.height, ['medium', 'short', 'tall'] as const),
  cosmetics: Object.fromEntries(Object.entries(look?.cosmetics ?? {}).slice(0, 16).filter(([kind, item]) => /^[a-zA-Z]{1,16}$/.test(kind) && typeof item === 'string' && /^[\w-]{1,40}$/.test(item))),
  hairColor: color(look?.hairColor),
  hairHighlight: color(look?.hairHighlight),
  skinColor: color(look?.skinColor),
});

/** A purse that fills up again. */
class Purse {
  private at = Date.now();
  constructor(private left: number, private readonly most: number, private readonly perSecond: number) {}

  take(): boolean {
    const now = Date.now();
    this.left = Math.min(this.most, this.left + ((now - this.at) / 1000) * this.perSecond);
    this.at = now;
    if (this.left < 1) return false;
    this.left -= 1;
    return true;
  }
}

/**
 * Everybody who is outside of their own land. One object is enough for all villages: it is there around the clock without leaving the free plan.
 * Nothing is stored. While nobody does anything it sleeps, and the connections stay.
 */
export class World extends DurableObject<Env> {
  private readonly logins: Logins;
  private readonly purses = new WeakMap<WebSocket, { messages: Purse; words: Purse }>();
  private swept = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.logins = new Logins(env.SUPABASE_URL);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
  }

  async fetch(request: Request): Promise<Response> {
    this.sweep(true);
    const from = `from:${(request.headers.get('CF-Connecting-IP') ?? '').slice(0, 60)}`;
    if (this.ctx.getWebSockets(from).length >= MOST_FROM_ONE) return new Response('Too many connections.', { status: 429 });
    // The first village that has room, so that people meet.
    let copy = 1;
    while (this.ctx.getWebSockets(`village-${copy}`).length >= MOST_PEOPLE) copy += 1;
    const { 0: client, 1: server } = new WebSocketPair();
    const village = `village-${copy}`;
    this.ctx.acceptWebSocket(server, [village, from]);
    this.sit(server, { village, person: null });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const purses = this.pursesOf(socket);
    let said: FromPlayer | null = null;
    if (typeof message === 'string' && message.length <= LONGEST_MESSAGE && purses.messages.take()) {
      try {
        said = JSON.parse(message) as FromPlayer | null;
      } catch { /* Nonsense. */ }
    }
    if (!said || typeof said !== 'object') return this.end(socket, CLOSED.nonsense);
    this.sweep();
    if (said.do === 'join') return this.join(socket, said);
    const { village, person } = this.seatOf(socket);
    // Whatever arrives before the player is in is too early.
    if (!person) return;
    if (said.do === 'step') {
      const step = readStep(said);
      this.sit(socket, { village, person: { ...person, ...step } });
      this.tell(village, { is: 'step', id: person.id, ...step }, socket);
    } else if (said.do === 'level') {
      const level = number(said.level, 1, 999);
      this.sit(socket, { village, person: { ...person, level } });
      this.tell(village, { is: 'level', id: person.id, level }, socket);
    } else if (said.do === 'say') {
      const text = tidyTalk(said.text, LONGEST_TALK);
      if (!text) return;
      if (!person.who) this.send(socket, { is: 'unsaid', why: 'login' });
      else if (!purses.words.take()) this.send(socket, { is: 'unsaid', why: 'fast' });
      else this.tell(village, { is: 'say', id: person.id, text });
    }
  }

  webSocketClose(socket: WebSocket): void {
    this.leave(socket);
  }

  webSocketError(socket: WebSocket): void {
    this.leave(socket);
  }

  private async join(socket: WebSocket, said: Extract<FromPlayer, { do: 'join' }>): Promise<void> {
    if (said.version !== VERSION) return this.end(socket, CLOSED.old);
    const account = typeof said.token === 'string' ? await this.logins.accountOf(said.token) : null;
    const who = account ? await markOf(account) : '';
    const { village, person: already } = this.seatOf(socket);
    if (already || socket.readyState !== WebSocket.OPEN) return;
    // A player who comes in on a second device leaves with the first one.
    if (who) for (const other of this.ctx.getWebSockets()) if (other !== socket && this.seatOf(other).person?.who === who) this.end(other, CLOSED.elsewhere);
    const person: Person = { id: crypto.randomUUID().slice(0, 8), who, name: tidyName(said.name, LONGEST_NAME), level: number(said.level, 1, 999), look: readLook(said.look), ...readStep(said) };
    const people = this.ctx.getWebSockets(village).flatMap((other) => this.seatOf(other).person ?? []);
    this.sit(socket, { village, person });
    this.send(socket, { is: 'here', you: person.id, mayTalk: Boolean(who), people });
    this.tell(village, { is: 'join', person }, socket);
  }

  private leave(socket: WebSocket): void {
    const { village, person } = this.seatOf(socket);
    if (!person) return;
    this.sit(socket, { village, person: null });
    this.tell(village, { is: 'leave', id: person.id }, socket);
  }

  private end(socket: WebSocket, code: number): void {
    this.leave(socket);
    try {
      socket.close(code);
    } catch { /* It is closed already. */ }
  }

  /** Says goodbye for those whose connection broke without a word. */
  private sweep(now = false): void {
    if (!now && Date.now() - this.swept < SWEEP) return;
    this.swept = Date.now();
    for (const socket of this.ctx.getWebSockets()) {
      const seen = this.ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? this.seatOf(socket).since;
      if (Date.now() - seen > GONE) this.end(socket, 1001);
    }
  }

  private seatOf(socket: WebSocket): Seat & { since: number } {
    return (socket.deserializeAttachment() as (Seat & { since: number }) | null) ?? { village: '', person: null, since: 0 };
  }

  private sit(socket: WebSocket, seat: Seat): void {
    socket.serializeAttachment({ ...seat, since: this.seatOf(socket).since || Date.now() });
  }

  private pursesOf(socket: WebSocket) {
    let purses = this.purses.get(socket);
    if (!purses) {
      purses = { messages: new Purse(MESSAGES, MESSAGES, MORE_MESSAGES), words: new Purse(WORDS, WORDS, MORE_WORDS) };
      this.purses.set(socket, purses);
    }
    return purses;
  }

  private send(socket: WebSocket, message: ToPlayer): void {
    this.pass([socket], JSON.stringify(message));
  }

  /** Tells everybody in a village who has joined it. */
  private tell(village: string, message: ToPlayer, except?: WebSocket): void {
    this.pass(this.ctx.getWebSockets(village).filter((socket) => socket !== except && this.seatOf(socket).person), JSON.stringify(message));
  }

  private pass(sockets: WebSocket[], text: string): void {
    for (const socket of sockets) {
      try {
        socket.send(text);
      } catch { /* It is closing: webSocketClose does the rest. */ }
    }
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/') return new Response('Dunia Sanverse jalan.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (pathname !== '/village') return new Response('Not found.', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('This is a WebSocket.', { status: 426 });
    const origin = request.headers.get('Origin') ?? '';
    if (!env.GAME.split(',').includes(origin) && !isLocal(origin)) return new Response('Not from here.', { status: 403 });
    return env.WORLD.get(env.WORLD.idFromName('world'), { locationHint: 'apac' }).fetch(request);
  },
} satisfies ExportedHandler<Env>;
