/** What the game and the server of the world say to each other, as JSON over a WebSocket. The game imports this file, too. */

/** Goes up when an older game cannot talk to the server any more. */
export const VERSION = 1;
/** The most letters of a name, and of something that somebody says. */
export const [LONGEST_NAME, LONGEST_TALK] = [16, 100];
/** The most people in one village. Whoever comes after that gets into the next one. */
export const MOST_PEOPLE = 30;
/** What the server is asked to show that the connection is still there, and what it answers without waking up. */
export const [PING, PONG] = ['ping', 'pong'];

/** Why the server ends a connection for good: the same player came in somewhere else, the game is too old, or it sent nonsense. */
export const CLOSED = { elsewhere: 4001, old: 4002, nonsense: 4003 } as const;

export type Facing = 'front' | 'right' | 'back' | 'left';

/** What a character looks like. The server passes it on without knowing the items. */
export interface Look {
  gender: 'female' | 'male';
  height: 'short' | 'medium' | 'tall';
  cosmetics: Record<string, string | null>;
  hairColor: string | null;
  hairHighlight: string | null;
  skinColor: string | null;
}

/** Where somebody is, and how fast they walk from there, in pixels of the world and per second. */
export interface Step {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Facing;
}

export interface Person extends Step {
  /** Belongs to this visit. */
  id: string;
  /** Stays the same for an account, and tells nothing about it. Empty for somebody who is not logged in. */
  who: string;
  name: string;
  level: number;
  look: Look;
}

export type FromPlayer =
  | ({ do: 'join'; version: number; name: string; level: number; look: Look; token: string | null } & Step)
  | ({ do: 'step' } & Step)
  | { do: 'say'; text: string }
  | { do: 'level'; level: number };

export type ToPlayer =
  /** The answer to join. mayTalk: only for those who are logged in. */
  | { is: 'here'; you: string; mayTalk: boolean; people: Person[] }
  | { is: 'join'; person: Person }
  | { is: 'leave'; id: string }
  | ({ is: 'step'; id: string } & Step)
  | { is: 'say'; id: string; text: string }
  | { is: 'level'; id: string; level: number }
  /** Something was not said to anybody: too much at once, or not logged in. */
  | { is: 'unsaid'; why: 'fast' | 'login' };
