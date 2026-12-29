/** Draws how other people walk in a thread of its own, so that the world does not stop when somebody comes. */
import type { Direction } from '../types/character';
import { drawColumn, WALK_COLUMNS, type BodyShape, type CharacterLayers, type Picture } from './walkFrames';

/** Somebody from one side. id: of the outfit. */
export interface CrowdRequest { id: number; direction: Direction; layers: CharacterLayers; shape: BodyShape }
export interface CrowdAnswer { id: number; direction: Direction; column: number; picture: Picture }

self.addEventListener('message', ({ data: { id, direction, layers, shape } }: MessageEvent<CrowdRequest>) => {
  for (let column = 0; column < WALK_COLUMNS; column += 1) {
    const answer: CrowdAnswer = { id, direction, column, picture: drawColumn(layers, direction, column, shape) };
    self.postMessage(answer, { transfer: [answer.picture.data.buffer] });
  }
});
