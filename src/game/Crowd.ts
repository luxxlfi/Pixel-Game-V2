import type Phaser from 'phaser';
import type { Person, Step } from '../../server/src/protocol';
import type { Outfit, Outfits } from './Outfits';
import { WALK_FRAMES } from './walkFrames';
import type { WorldScene } from './WorldScene';

/** World pixels: a difference that is made up for while walking on, and one after which somebody is put to the right place at once. */
const [SMALL, HUGE] = [30, 420];
/** World pixels per second of somebody who has to catch up. */
const RUNS = 290;
/** Seconds that somebody walks on without another word. After that the connection is slow, and they wait. */
const TRUST = 1.1;
/** Pictures per second, walking and standing. */
const [STEPS, BREATHS] = [16, 1.6];
/** World pixels to both sides of somebody that count as them when they are touched, and below their feet. */
const [WIDE, BELOW] = [26, 8];

interface Somebody {
  outfit: Outfit;
  image: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  /** What was heard last, from the spot where they are in the picture. */
  step: Step;
  /** Where they have been since then, if they are far behind. */
  way: Step[];
  /** How far they are off, which goes away little by little. */
  off: { x: number; y: number };
  /** Seconds since they were heard of. */
  silence: number;
  clock: number;
}

/** The other people on this map. They walk through each other and through the player, so that nobody can stand in the way. */
export class Crowd {
  private readonly people = new Map<string, Somebody>();

  /** size: width of a picture of somebody, and where the feet are in it. */
  constructor(private readonly scene: WorldScene, private readonly outfits: Outfits, private readonly size: [number, number]) {}

  add({ id, look, x, y, vx, vy, facing }: Person): void {
    this.remove(id);
    const outfit = this.outfits.wear(look);
    // Until the first picture is there, any other one is hidden.
    const image = this.scene.add.sprite(x, y, 'player').setVisible(false);
    this.people.set(id, { outfit, image, shadow: this.scene.addShadow(24, 8).setVisible(false), step: { x, y, vx, vy, facing }, way: [], off: { x: 0, y: 0 }, silence: 0, clock: Math.random() * 2 });
  }

  remove(id: string): void {
    const somebody = this.people.get(id);
    if (!somebody) return;
    this.people.delete(id);
    somebody.image.destroy();
    somebody.shadow.destroy();
    this.outfits.takeOff(somebody.outfit);
  }

  clear(): void {
    for (const id of [...this.people.keys()]) this.remove(id);
  }

  /** Somebody walks from here on like this. */
  hear(id: string, { x, y, vx, vy, facing }: Step): void {
    const somebody = this.people.get(id);
    if (!somebody) return;
    somebody.silence = 0;
    somebody.way.push({ x, y, vx, vy, facing });
    // The page was in the background, or the connection was away for a while.
    if (somebody.way.length > 12) this.put(somebody, somebody.way.at(-1)!);
  }

  update(seconds: number): void {
    const view = this.scene.cameras.main.worldView;
    for (const somebody of this.people.values()) {
      const isWalking = this.walk(somebody, seconds);
      const { outfit, image, shadow, step } = somebody;
      somebody.clock += seconds;
      const column = isWalking ? 2 + (Math.floor(somebody.clock * STEPS) % WALK_FRAMES) : Number(Math.floor(somebody.clock * BREATHS) % 3 === 2);
      const [x, y] = [Math.round(step.x), Math.round(step.y) - Math.round(this.scene.heightOfBridge(step.x, step.y))];
      const frame = [`${step.facing}-${column}`, `${step.facing}-0`].find((name) => outfit.drawn.has(name));
      const isSeen = frame !== undefined && x > view.x - 80 && x < view.right + 80 && y > view.y - 20 && y < view.bottom + 180;
      image.setVisible(isSeen);
      shadow.setVisible(isSeen);
      if (!isSeen) continue;
      image.setTexture(outfit.texture, frame).setDisplayOrigin(Math.floor(this.size[0] / 2), this.size[1]).setPosition(x, y).setDepth(step.y);
      shadow.setPosition(x + 4, y - 2).setDepth(step.y - 0.1);
    }
  }

  /** Who is at a spot of the map. In front of each other, the one in front. */
  at(x: number, y: number): string | null {
    const found = [...this.people].filter(([, { image, outfit }]) => image.visible && Math.abs(image.x - x) < WIDE && y < image.y + BELOW && y > image.y - outfit.tall - BELOW);
    return found.sort(([, one], [, other]) => other.step.y - one.step.y)[0]?.[0] ?? null;
  }

  /** The spot above the head of somebody who can be seen. */
  headOf(id: string): { x: number; y: number } | null {
    const somebody = this.people.get(id);
    return somebody?.image.visible ? { x: somebody.image.x, y: somebody.image.y - somebody.outfit.tall - 6 } : null;
  }

  get places(): [id: string, x: number, y: number][] {
    return [...this.people].map(([id, { step }]) => [id, Math.round(step.x), Math.round(step.y)]);
  }

  private put(somebody: Somebody, step: Step): void {
    somebody.step = { ...step };
    somebody.way = [];
    somebody.off = { x: 0, y: 0 };
  }

  /** Goes on with the way of somebody. Everything arrives equally late, so they walk the way that they took in their own game. */
  private walk(somebody: Somebody, seconds: number): boolean {
    somebody.silence += seconds;
    const { step, way, off } = somebody;
    let isWalking = false;
    while (way.length) {
      const [next] = way;
      const [dx, dy] = [next.x - step.x - off.x, next.y - step.y - off.y];
      const far = Math.hypot(dx, dy);
      if (far > HUGE) {
        this.put(somebody, way.at(-1)!);
        return false;
      }
      if (far <= SMALL) {
        off.x += dx;
        off.y += dy;
        Object.assign(step, { vx: next.vx, vy: next.vy, facing: next.facing });
        way.shift();
        continue;
      }
      const pace = Math.min(1, (RUNS * seconds) / far);
      step.x += dx * pace;
      step.y += dy * pace;
      step.facing = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'back' : 'front';
      return true;
    }
    if ((step.vx || step.vy) && somebody.silence < TRUST) {
      step.x += step.vx * seconds;
      step.y += step.vy * seconds;
      isWalking = true;
    }
    const share = Math.min(1, seconds * 8);
    const gone = { x: off.x * share, y: off.y * share };
    step.x += gone.x;
    step.y += gone.y;
    off.x -= gone.x;
    off.y -= gone.y;
    return isWalking || Math.hypot(off.x, off.y) > 5;
  }
}
