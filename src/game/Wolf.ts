import Phaser from 'phaser';
import type { WorldScene } from './WorldScene';

/** From how far away the wolf notices the player, in world pixels. */
const NOTICES = 230;
/** Seconds that it stays happy after a meal. */
const HAPPY = 4.5;
const HEARTS = 5;

/** The wolf in the village. It sits and breathes, blinks, moves its ears, looks at the player, and is happy after a meal. */
export class Wolf {
  /** Seconds until it blinks or moves its ears. */
  private untilMove = 2;
  private happy = 0;
  private untilHeart = 0;
  private side = 0;

  constructor(private readonly scene: WorldScene, private readonly image: Phaser.GameObjects.Sprite) {}

  /** Shows that the food was good. */
  thank(): void {
    this.happy = HAPPY;
    this.untilHeart = 0;
  }

  update(seconds: number, player: { x: number; y: number } | null): void {
    this.happy = Math.max(0, this.happy - seconds);
    if (this.happy) {
      this.side = 0;
      this.image.setFlipX(false).play('wolf-happy', true);
      this.untilHeart -= seconds;
      if (this.untilHeart <= 0) this.addHeart();
      return;
    }
    const side = this.sideOf(player);
    if (side !== this.side || this.image.anims.getName() === 'wolf-happy') {
      this.side = side;
      this.calm();
    }
    this.untilMove -= seconds;
    if (this.untilMove > 0) return;
    this.untilMove = Phaser.Math.FloatBetween(1.6, 4.4);
    this.image.play({ key: this.side ? 'wolf-side-blink' : Math.random() < 0.65 ? 'wolf-blink' : 'wolf-ears', repeat: 0 });
    this.image.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => this.calm());
  }

  private calm(): void {
    this.image.off(Phaser.Animations.Events.ANIMATION_COMPLETE).setFlipX(this.side < 0).play(this.side ? 'wolf-side' : 'wolf');
  }

  /** Where it looks: 1 to the right, -1 to the left, 0 to the front, also when the player is behind it. */
  private sideOf(player: { x: number; y: number } | null): number {
    if (!player) return 0;
    const [dx, dy] = [player.x - this.image.x, player.y - this.image.y];
    // It only turns when the player is clearly on another side, so that it does not turn back and forth.
    const wide = this.side ? 1 : 1.5;
    return Math.hypot(dx, dy) < NOTICES && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * wide ? Math.sign(dx) : 0;
  }

  private addHeart(): void {
    this.untilHeart = HAPPY / HEARTS;
    const { x, y } = this.image;
    const heart = this.scene.addSprite('heart', x + Phaser.Math.Between(-26, 26), y - 88).setDepth(y + 1);
    this.scene.tweens.add({ targets: heart, y: heart.y - 38, alpha: { from: 1, to: 0 }, duration: 1300, ease: 'Sine.easeOut', onComplete: () => heart.destroy() });
  }
}
