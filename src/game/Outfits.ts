import Phaser from 'phaser';
import type { Look } from '../../server/src/protocol';
import { normalizeStoredCharacter } from '../storage/characterStorage';
import type { CharacterAppearance, Direction } from '../types/character';
import type { CharacterPreviewScene } from './CharacterPreviewScene';
import type { CrowdAnswer, CrowdRequest } from './crowdWorker';
import { drawColumn, topOf, WALK_COLUMNS } from './walkFrames';

const ROWS: Direction[] = ['front', 'right', 'back', 'left'];
/** How many outfits are kept that nobody wears right now: somebody may come back. */
const SPARE = 6;
/** Somebody is dressed from one side in one of so many frames, so that the world goes on while many people come. */
const REST = 3;

export interface Outfit {
  readonly id: number;
  readonly texture: string;
  /** World pixels from the feet to the top of the head, known with the first picture. */
  tall: number;
  readonly drawn: Set<string>;
  wearers: number;
}

/** The pictures of other people. Whoever looks the same shares them. They are drawn bit by bit after somebody has come. */
export class Outfits {
  private readonly known = new Map<string, Outfit>();
  private readonly waiting: { outfit: Outfit; appearance: CharacterAppearance; direction: Direction }[] = [];
  private worker: Worker | null = null;
  private count = 0;
  private rest = 0;

  /** size: of every picture, and where the feet are in it. */
  constructor(private readonly textures: Phaser.Textures.TextureManager, private readonly stage: CharacterPreviewScene, private readonly size: [number, number, number]) {
    try {
      this.worker = new Worker(new URL('./crowdWorker.ts', import.meta.url), { type: 'module' });
      this.worker.addEventListener('message', ({ data }: MessageEvent<CrowdAnswer>) => this.keep(data));
      this.worker.addEventListener('error', () => this.close());
    } catch {
      // Without the thread, the pictures are drawn here.
      this.worker = null;
    }
  }

  wear(look: Look): Outfit {
    const key = JSON.stringify(look);
    let outfit = this.known.get(key);
    // Items that this game does not know are left out.
    const appearance = outfit ? null : normalizeStoredCharacter(look);
    if (!outfit) {
      this.count += 1;
      outfit = { id: this.count, texture: `crowd-${this.count}`, tall: 118, drawn: new Set(), wearers: 0 };
      this.known.set(key, outfit);
      if (appearance) for (const direction of ROWS) this.waiting.push({ outfit, appearance, direction });
    }
    outfit.wearers += 1;
    return outfit;
  }

  takeOff(outfit: Outfit): void {
    outfit.wearers -= 1;
    const spare = [...this.known].filter(([, { wearers }]) => wearers === 0);
    for (const [key, { texture }] of spare.slice(0, Math.max(0, spare.length - SPARE))) {
      this.known.delete(key);
      if (this.textures.exists(texture)) this.textures.remove(texture);
    }
  }

  /** Called every frame. Now and then it dresses one person from one side, which is quick enough not to be noticed. */
  update(): void {
    this.rest = (this.rest + 1) % REST;
    if (this.rest !== 0) return;
    const next = this.waiting.shift();
    if (!next || !this.isKnown(next.outfit)) return;
    const { outfit: { id }, appearance, direction } = next;
    const request: CrowdRequest = { id, direction, layers: this.stage.takeLayers(direction, appearance), shape: this.stage.shapeOf(appearance) };
    if (this.worker) {
      const { behind, body, head } = request.layers;
      this.worker.postMessage(request, [behind, body, head].map(({ data }) => data.buffer));
      return;
    }
    for (let column = 0; column < WALK_COLUMNS; column += 1) this.keep({ id, direction, column, picture: drawColumn(request.layers, direction, column, request.shape) });
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  private isKnown(outfit: Outfit): boolean {
    return [...this.known.values()].includes(outfit);
  }

  private keep({ id, direction, column, picture }: CrowdAnswer): void {
    const outfit = [...this.known.values()].find((one) => one.id === id);
    if (!outfit) return;
    const [width, height, feet] = this.size;
    const { texture } = outfit;
    const sheet = this.textures.exists(texture) ? this.textures.get(texture) as Phaser.Textures.CanvasTexture : this.textures.createCanvas(texture, width * WALK_COLUMNS, height * ROWS.length);
    if (!sheet) return;
    const [left, top] = [column * width, ROWS.indexOf(direction) * height];
    sheet.context.putImageData(new ImageData(picture.data, picture.width, picture.height), left, top);
    sheet.add(`${direction}-${column}`, 0, left, top, width, height);
    sheet.refresh();
    if (direction === 'front' && column === 0) outfit.tall = feet - topOf(picture);
    outfit.drawn.add(`${direction}-${column}`);
  }
}
