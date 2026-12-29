/** Draws the player at work in a thread of its own, so that the world does not stop for it. */
import { momentsOf, type SwingKind } from '../data/swings';
import type { Direction } from '../types/character';
import { drawWork, makePuppet, type Puppet } from './arms';
import { shrink, type BodyShape, type CharacterLayers, type Picture } from './walkFrames';

/** The first message brings the character, every other one the work to draw. */
export type PoseRequest = { layers: Record<Direction, CharacterLayers>; shape: BodyShape } | { kind: SwingKind };

export interface PoseAnswer {
  kind: SwingKind;
  direction: Direction;
  moment: number;
  body: Picture;
  arms: Picture;
}

let puppet: Puppet | null = null;

self.addEventListener('message', ({ data }: MessageEvent<PoseRequest>) => {
  if ('layers' in data) {
    puppet = makePuppet(data.layers, data.shape);
    return;
  }
  if (!puppet) return;
  const { kind } = data;
  // Every direction gets its first moments soon.
  for (const moment of momentsOf(kind, 'front').keys()) {
    for (const direction of ['front', 'right', 'back', 'left'] as const) {
      const work = drawWork(puppet, direction, momentsOf(kind, direction)[moment]);
      const answer: PoseAnswer = { kind, direction, moment, body: shrink(work.body), arms: shrink(work.arms) };
      self.postMessage(answer, { transfer: [answer.body.data.buffer, answer.arms.data.buffer] });
    }
  }
});
