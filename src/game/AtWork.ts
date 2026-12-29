import Phaser from 'phaser';
import { hasTrail, HIT, lengthOf, momentAt, momentsOf, startOf, TRAIL, type SwingKind } from '../data/swings';
import type { ItemId } from '../data/items';
import type { Direction } from '../types/character';
import { liftOf } from './arms';
import type { PoseBook } from './PoseBook';
import type { WorldScene } from './WorldScene';

/** Work that is over by itself. Fishing.ts knows how long a rod is in use. */
export type TaskKind = 'chop' | 'till' | 'pour' | 'fill';

/** Seconds for which the trail stays after the hit. */
const FADES = 0.07;

/** The player at work: the body and the arms in the pose of the moment, the tool in the hands, and its trail in the air. */
export class AtWork {
  private work: { kind: TaskKind; tool: ItemId; onHit: (() => void) | null } | null = null;
  private clock = 0;
  private readonly tool: Phaser.GameObjects.Sprite;
  private readonly trail: Phaser.GameObjects.Sprite;
  private readonly arms: Phaser.GameObjects.Image;

  /** onSwing: called when the tool begins to come down. */
  constructor(private readonly scene: WorldScene, private readonly book: PoseBook, private readonly onSwing: () => void) {
    this.trail = scene.addSprite('trail-chop-right', 0, 0).setAlpha(0.9);
    this.tool = scene.addSprite('held-watering-can', 0, 0);
    this.arms = scene.add.image(0, 0, 'player');
    this.hide();
  }

  /** The player cannot walk now. Straightening up again can be cut short. */
  get busy(): boolean {
    return this.work !== null && this.clock < startOf(this.work.kind, momentsOf(this.work.kind, 'front').length - 1);
  }

  /** onHit: called in the moment in which the tool does its work. */
  start(kind: TaskKind, tool: ItemId, onHit: () => void): void {
    this.work = { kind, tool, onHit };
    this.clock = 0;
  }

  stop(): void {
    this.work = null;
  }

  /** Returns whether the player is at work in this moment. */
  update(seconds: number, hero: Phaser.GameObjects.Sprite, facing: Direction): boolean {
    this.hide();
    const { work } = this;
    if (!work) return false;
    const before = this.clock;
    this.clock += seconds;
    const swings = startOf(work.kind, TRAIL.first);
    if (hasTrail(work.kind) && before < swings && this.clock >= swings) this.onSwing();
    if (this.clock >= startOf(work.kind, HIT[work.kind]) && work.onHit) {
      const { onHit } = work;
      work.onHit = null;
      onHit();
    }
    if (this.clock >= lengthOf(work.kind)) {
      this.work = null;
      return false;
    }
    this.show(work.kind, this.clock, work.tool, hero, facing);
    return true;
  }

  /** Shows the player in this kind of work, this many seconds after its start. Returns where the end of the tool is. */
  show(kind: SwingKind, seconds: number, tool: ItemId, hero: Phaser.GameObjects.Sprite, facing: Direction, loops = false): { x: number; y: number } {
    const index = momentAt(kind, seconds, loops);
    const moment = momentsOf(kind, facing)[index];
    // Whoever looks to the left does everything the other way around.
    const [side, way] = facing === 'left' ? ['right', -1] as const : [facing, 1] as const;
    const { texture, body, arms } = this.book.picture(kind, facing, index);
    const { displayOriginX, displayOriginY } = hero;
    hero.anims.stop();
    for (const [image, frame] of [[hero, body], [this.arms, arms]] as const) image.setTexture(texture, frame).setDisplayOrigin(displayOriginX, displayOriginY);
    this.arms.setPosition(hero.x, hero.y).setDepth(hero.depth + 0.04).setVisible(true);

    const lift = Math.round(liftOf(this.book.shape.stretch));
    const depth = hero.depth + (moment.far ? -0.03 : 0.02);
    const [x, y] = [hero.x + way * moment.hand[0], hero.y - moment.hand[1] - lift];
    this.tool.setPosition(x, y).setDepth(depth).setVisible(true);
    let tip = { x, y };
    if (tool === 'watering-can') {
      // The can points away from the body, and tips over.
      const turned = facing === 'left' || facing === 'front';
      this.scene.lookLike(this.tool, 'held-watering-can', { turned });
      this.tool.setAngle(turned ? moment.angle : -moment.angle);
    } else {
      const name = `${tool}-${side}-${kind}-${index}`;
      const end = this.scene.spriteInfo(name).tip;
      this.scene.lookLike(this.tool, name, { turned: way < 0 });
      this.tool.setAngle(0);
      if (end) tip = { x: x + way * end[0], y: y + end[1] };
    }

    const step = index - TRAIL.first;
    if (hasTrail(kind) && step >= 0 && step < TRAIL.count && (step < TRAIL.count - 1 || seconds < startOf(kind, index) + FADES)) {
      this.scene.lookLike(this.trail, `trail-${kind}-${side}`, { frame: step, turned: way < 0 });
      this.trail.setPosition(hero.x, hero.y - lift).setDepth(depth - 0.005).setVisible(true);
    }
    return tip;
  }

  private hide(): void {
    for (const image of [this.tool, this.trail, this.arms]) image.setVisible(false);
  }
}
