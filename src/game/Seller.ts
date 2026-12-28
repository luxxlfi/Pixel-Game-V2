import Phaser from 'phaser';
import type { WorldScene } from './WorldScene';

/** From how far away she notices the player, in world pixels. */
const NOTICES = 250;
/** Seconds: one breath, the part of it with full lungs, and how long her eyes stay closed. */
const [BREATH, FULL, CLOSED] = [2.6, 1.5, 0.13];

/** The woman in front of the shop. She breathes, blinks, and turns to the player. */
export class Seller {
  private clock = 0;
  private untilBlink = 2;
  private view = 'front';

  constructor(private readonly scene: WorldScene, private readonly image: Phaser.GameObjects.Sprite) {
    image.anims.stop();
  }

  update(seconds: number, player: { x: number; y: number } | null): void {
    this.clock += seconds;
    this.untilBlink -= seconds;
    if (this.untilBlink < -CLOSED) this.untilBlink = Phaser.Math.FloatBetween(1.8, 4.8);
    this.view = this.viewOf(player);
    const frame = this.untilBlink < 0 ? 2 : this.clock % BREATH < FULL ? 0 : 1;
    this.image.setFrame(`seller-${this.view}-${frame}`).setDisplayOrigin(...this.scene.spriteInfo(`seller-${this.view}`).foot);
  }

  private viewOf(player: { x: number; y: number } | null): string {
    if (!player) return 'front';
    const [dx, dy] = [player.x - this.image.x, player.y - this.image.y];
    if (Math.hypot(dx, dy) > NOTICES) return 'front';
    // She keeps looking the way she does until the player is clearly on another side.
    const wide = this.view === 'left' || this.view === 'right' ? 0.9 : 1.3;
    if (Math.abs(dx) > Math.abs(dy) * wide) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'back' : 'front';
  }
}
