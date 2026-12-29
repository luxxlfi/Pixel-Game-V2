import Phaser from 'phaser';
import { momentsOf, type SwingKind } from '../data/swings';
import type { Direction } from '../types/character';
import { drawWork, makePuppet, type Puppet } from './arms';
import type { PoseAnswer, PoseRequest } from './poseWorker';
import { shrink, type BodyShape, type CharacterLayers } from './walkFrames';

const ROWS: Direction[] = ['front', 'right', 'back', 'left'];

/** The pictures of the player at work. They are drawn once the player holds a tool that needs them. */
export class PoseBook {
  private readonly asked = new Set<SwingKind>();
  private readonly drawn = new Set<string>();
  private puppet: Puppet | null = null;
  private worker: Worker | null = null;

  /** size: of every picture, in pixels of the world. */
  constructor(private readonly textures: Phaser.Textures.TextureManager, private readonly layers: Record<Direction, CharacterLayers>, readonly shape: BodyShape, private readonly size: [number, number]) {
    try {
      this.worker = new Worker(new URL('./poseWorker.ts', import.meta.url), { type: 'module' });
      this.worker.addEventListener('message', ({ data }: MessageEvent<PoseAnswer>) => this.keep(data));
      this.worker.addEventListener('error', () => this.close());
      this.send({ layers, shape });
    } catch {
      // Without the thread, every picture is drawn when it is needed.
      this.worker = null;
    }
  }

  /** Draws these pictures, so that they are there when the work begins. */
  ask(kinds: SwingKind[]): void {
    for (const kind of kinds) {
      if (this.asked.has(kind)) continue;
      this.asked.add(kind);
      this.send({ kind });
    }
  }

  /** The body, and the arms in front of the tool, as a texture and its frames. */
  picture(kind: SwingKind, direction: Direction, moment: number): { texture: string; body: string; arms: string } {
    const name = `${direction}-${moment}`;
    if (!this.drawn.has(`${kind}-${name}`)) {
      this.puppet ??= makePuppet(this.layers, this.shape);
      const { body, arms } = drawWork(this.puppet, direction, momentsOf(kind, direction)[moment]);
      this.keep({ kind, direction, moment, body: shrink(body), arms: shrink(arms) });
    }
    return { texture: `player-${kind}`, body: `${name}-body`, arms: `${name}-arms` };
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  private send(request: PoseRequest): void {
    this.worker?.postMessage(request);
  }

  private keep({ kind, direction, moment, body, arms }: PoseAnswer): void {
    const name = `${direction}-${moment}`;
    if (this.drawn.has(`${kind}-${name}`)) return;
    this.drawn.add(`${kind}-${name}`);
    const [width, height] = this.size;
    const key = `player-${kind}`;
    const sheet = this.textures.exists(key) ? this.textures.get(key) as Phaser.Textures.CanvasTexture : this.textures.createCanvas(key, width * 2 * momentsOf(kind, direction).length, height * ROWS.length);
    if (!sheet) throw new Error('Could not draw the player at work.');
    [body, arms].forEach(({ data }, index) => {
      const [left, top] = [(moment * 2 + index) * width, ROWS.indexOf(direction) * height];
      sheet.context.putImageData(new ImageData(data, width, height), left, top);
      sheet.add(`${name}-${index ? 'arms' : 'body'}`, 0, left, top, width, height);
    });
    sheet.refresh();
  }
}
