import { CLOSED, PING, VERSION, type FromPlayer, type Look, type Person, type Step, type ToPlayer } from '../../server/src/protocol';
import { takeToken } from '../account/account';
import { Steps } from './steps';

/**
 * joining: not in yet, or on the way back in. in: others see the player. For good: the same account came in somewhere else, or the page is older
 * than the server.
 */
export type Connection = 'joining' | 'in' | 'elsewhere' | 'old';

export interface Me { name: string; level: number; look: Look }

export interface VillageEvents {
  onConnection: (connection: Connection) => void;
  /** Everybody who is there already. you: what the server calls the player. */
  onHere: (people: Person[], you: string, mayTalk: boolean) => void;
  onJoin: (person: Person) => void;
  onLeave: (id: string) => void;
  onStep: (id: string, step: Step) => void;
  onLevel: (id: string, level: number) => void;
  onSay: (id: string, text: string) => void;
  onUnsaid: (why: 'fast' | 'login') => void;
}

/** Milliseconds between two signs that the connection is still there, and without an answer until it counts as broken. */
const [SIGN, SILENCE] = [25_000, 60_000];
/** Seconds until the next attempts. After the last one it goes on with the same wait. */
const ATTEMPTS = [1, 2, 4, 8, 15, 30];
/** Milliseconds in the background after which the player leaves until the page is looked at again. */
const AWAY = 300_000;

/** The connection to the other people in the village. It finds its way back by itself. */
export class Village {
  private socket: WebSocket | null = null;
  private isIn = false;
  private isOver = false;
  private attempt = 0;
  private heardAt = 0;
  private now: Step | null = null;
  private steps = new Steps();
  private retry: ReturnType<typeof setTimeout> | undefined;
  private leaving: ReturnType<typeof setTimeout> | undefined;
  private readonly signs: ReturnType<typeof setInterval>;

  constructor(private readonly url: string, private me: Me, private readonly events: VillageEvents) {
    this.signs = setInterval(() => this.sign(), SIGN);
    document.addEventListener('visibilitychange', this.look);
    window.addEventListener('online', this.look);
    this.connect();
  }

  /** Called all the time with where the player is. Only what the others cannot know is sent. */
  step(step: Step): void {
    this.now = step;
    if (this.isIn && this.steps.isNews(step, performance.now())) this.send({ do: 'step', ...step });
  }

  say(text: string): void {
    this.send({ do: 'say', text });
  }

  level(level: number): void {
    this.me = { ...this.me, level };
    this.send({ do: 'level', level });
  }

  close(): void {
    this.isOver = true;
    clearInterval(this.signs);
    clearTimeout(this.retry);
    clearTimeout(this.leaving);
    document.removeEventListener('visibilitychange', this.look);
    window.removeEventListener('online', this.look);
    this.drop();
  }

  private connect(): void {
    clearTimeout(this.retry);
    this.events.onConnection('joining');
    const socket = new WebSocket(`${this.url}/village`);
    this.socket = socket;
    this.heardAt = Date.now();
    socket.addEventListener('open', () => void this.join(socket));
    socket.addEventListener('message', ({ data }) => { if (socket === this.socket) this.hear(data as string); });
    socket.addEventListener('close', ({ code }) => { if (socket === this.socket) this.lose(code); });
  }

  private async join(socket: WebSocket): Promise<void> {
    const token = await takeToken();
    if (socket !== this.socket || socket.readyState !== WebSocket.OPEN) return;
    this.steps = new Steps();
    const place = this.now ?? { x: 0, y: 0, vx: 0, vy: 0, facing: 'front' as const };
    socket.send(JSON.stringify({ do: 'join', version: VERSION, token, ...this.me, ...place } satisfies FromPlayer));
  }

  private hear(data: string): void {
    this.heardAt = Date.now();
    if (!data.startsWith('{')) return;
    const { events } = this;
    const news = JSON.parse(data) as ToPlayer;
    if (news.is === 'here') {
      this.isIn = true;
      this.attempt = 0;
      events.onHere(news.people, news.you, news.mayTalk);
      events.onConnection('in');
    } else if (news.is === 'join') events.onJoin(news.person);
    else if (news.is === 'leave') events.onLeave(news.id);
    else if (news.is === 'step') events.onStep(news.id, news);
    else if (news.is === 'level') events.onLevel(news.id, news.level);
    else if (news.is === 'say') events.onSay(news.id, news.text);
    else if (news.is === 'unsaid') events.onUnsaid(news.why);
  }

  private lose(code: number): void {
    this.drop();
    if (code === CLOSED.elsewhere || code === CLOSED.old) {
      this.isOver = true;
      return this.events.onConnection(code === CLOSED.old ? 'old' : 'elsewhere');
    }
    this.events.onConnection('joining');
    if (this.isOver || document.hidden) return;
    const wait = ATTEMPTS[Math.min(this.attempt, ATTEMPTS.length - 1)];
    this.attempt += 1;
    // Not everybody at once after a break of the server.
    this.retry = setTimeout(() => this.connect(), wait * 1000 * (0.8 + Math.random() * 0.4));
  }

  private drop(): void {
    const { socket } = this;
    this.socket = null;
    if (this.isIn) this.events.onHere([], '', false);
    this.isIn = false;
    socket?.close();
  }

  private sign(): void {
    if (this.socket?.readyState !== WebSocket.OPEN) return;
    if (Date.now() - this.heardAt > SILENCE + (document.hidden ? SILENCE : 0)) return this.lose(0);
    this.socket.send(PING);
  }

  /** The page went to the background or came back, or there is internet again. */
  private readonly look = (): void => {
    clearTimeout(this.leaving);
    if (this.isOver) return;
    if (document.hidden) this.leaving = setTimeout(() => { this.drop(); this.events.onConnection('joining'); }, AWAY);
    else if (!this.socket) this.connect();
  };

  private send(message: FromPlayer): void {
    if (this.isIn && this.socket?.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(message));
  }
}
