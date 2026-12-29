import Phaser from 'phaser';
import type { GoalSpot } from '../data/tutorial';
import { isInside } from './ground';
import { Villager } from './Villager';
import type { WorldScene } from './WorldScene';

/** Milliseconds until the cloud is large enough to hide Blue, and between leaving one place and being at the next. */
const [HIDDEN, AWAY] = [130, 330];
/** Seconds that he waves after he has come. */
const WAVES = 1.7;

interface Spot {
  x: number;
  y: number;
}

/** Blue, who shows new players around, and the arrow above the next goal. He does not walk: he is suddenly there. */
export class Guide {
  /** Where he is, or is about to be. null: not on this map. */
  spot: Spot | null = null;
  readonly blue: Villager;
  private readonly image: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly arrow: Phaser.GameObjects.Sprite;
  private clock = 0;
  goal: GoalSpot | null = null;

  constructor(private readonly scene: WorldScene) {
    this.image = scene.addSprite('blue-front', 0, 0).setVisible(false);
    this.shadow = scene.addShadow(24, 8).setVisible(false);
    this.arrow = scene.addSprite('goal-arrow', 0, 0).setDepth(1e5).setVisible(false);
    this.blue = new Villager(scene, 'blue', this.image);
  }

  /** Whether somebody can talk to him now. */
  get isHere(): boolean {
    return this.image.visible;
  }

  /** Puts him somewhere without a cloud, for a map that the player just came to. */
  place(spot: Spot | null): void {
    this.spot = spot;
    this.show(spot !== null);
  }

  /** Lets him vanish, and turn up somewhere else. */
  go(spot: Spot | null, wave = false): void {
    const wait = this.isHere ? AWAY : 0;
    if (this.isHere && this.spot) this.burst(this.spot, () => this.show(false));
    this.spot = spot;
    if (!spot) return;
    this.scene.time.delayedCall(wait, () => {
      // He may have been sent on in the meantime.
      if (this.spot !== spot) return;
      this.burst(spot, () => {
        if (this.spot !== spot) return;
        this.show(true);
        if (wave) this.blue.wave(WAVES);
      });
    });
  }

  update(seconds: number, player: Spot | null): void {
    this.clock += seconds;
    if (this.isHere) this.blue.update(seconds, player);
    this.arrow.setVisible(this.goal !== null);
    if (!this.goal) return;
    const { indoors } = this.goal;
    const { at: [x, y], lift } = indoors && player && indoors.floor.some((box) => isInside(box, player.x, player.y)) ? indoors : this.goal;
    this.arrow.setPosition(Math.round(x), Math.round(y - lift + Math.sin(this.clock * 5) * 5));
  }

  private burst({ x, y }: Spot, onHidden: () => void): void {
    this.scene.playOnce('poof', x, y).setDepth(y + 0.5);
    this.scene.time.delayedCall(HIDDEN, onHidden);
  }

  private show(visible: boolean): void {
    this.image.setVisible(visible);
    this.shadow.setVisible(visible);
    if (!this.spot || !visible) return;
    const { x, y } = this.spot;
    this.image.setPosition(x, y).setDepth(y);
    this.shadow.setPosition(x + 4, y - 2).setDepth(y - 0.1);
  }
}
