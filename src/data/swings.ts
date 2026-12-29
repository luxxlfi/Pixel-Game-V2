import type { Direction } from '../types/character';
import swings from './swings.json';

/** How the character works in one moment. Pixels of the world, seen by someone who looks to the right: x to the front, y up from the ground. */
export interface WorkPose {
  /** Where the tool is held. */
  hand: [number, number];
  /** Where the tool points: 0 is ahead, 90 is up. */
  angle: number;
  /** The second hand is this far along the tool. null: it hangs down. */
  second: number | null;
  /** How far the shoulders move ahead, and how far the body sinks. */
  lean: number;
  sink: number;
  /** How far each foot is from the other one. */
  stance: number;
}

/** length and sag, how long the tool looks and how much a rod bends, are for scripts/world/swings.mjs, which draws the tools. */
export interface Moment extends WorkPose {
  length: number;
  sag?: number;
  /** The tool is on the far side of the body. */
  far?: boolean;
}

export type SwingKind = keyof typeof swings;

/** until: the seconds at which each moment ends. The left side is the right one turned around. */
const SWINGS = swings as unknown as Record<SwingKind, { until: number[] } & Record<'right' | 'front' | 'back', Moment[]>>;

/** The moment in which the tool hits, the water runs, or the line flies away. */
export const HIT = { chop: 4, till: 4, pour: 2, fill: 2, cast: 3 } as const;
/** The moments with a trail in the air: the first one, and how many there are. */
export const TRAIL = { first: 2, count: 3 } as const;
export const hasTrail = (kind: SwingKind): kind is 'chop' | 'till' | 'cast' => kind === 'chop' || kind === 'till' || kind === 'cast';

export const momentsOf = (kind: SwingKind, direction: Direction): Moment[] => SWINGS[kind][direction === 'left' ? 'right' : direction];

export const startOf = (kind: SwingKind, moment: number): number => (moment ? SWINGS[kind].until[moment - 1] : 0);

/** The moment this many seconds after the start. loops: after the last one comes the first one again. */
export function momentAt(kind: SwingKind, seconds: number, loops = false): number {
  const { until } = SWINGS[kind];
  const time = loops ? seconds % until[until.length - 1] : seconds;
  const moment = until.findIndex((end) => time < end);
  return moment < 0 ? until.length - 1 : moment;
}

export const lengthOf = (kind: SwingKind): number => startOf(kind, SWINGS[kind].until.length);
