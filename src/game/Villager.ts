import Phaser from 'phaser';
import type { WorldScene } from './WorldScene';

/** From how far away they notice the player, in world pixels. */
const NOTICES = 250;
/** Seconds: one breath, the part of it with full lungs, and how long the eyes stay closed. */
const [BREATH, FULL, CLOSED] = [2.6, 1.5, 0.13];

/** Somebody in the world who stays where they are. They breathe, blink, and turn to the player. */
export class Villager {
  private clock = 0;
  private untilBlink = 2;
  private view = 'front';
  /** Seconds that they still wave. */
  private waves = 0;

  /** name: the first part of the name of the sprites. */
  constructor(private readonly scene: WorldScene, readonly name: string, readonly image: Phaser.GameObjects.Sprite) {
    image.anims.stop();
  }

  /** Waves for some seconds. Only for somebody who has a picture of it. */
  wave(seconds: number): void {
    this.waves = seconds;
  }

  update(seconds: number, player: { x: number; y: number } | null): void {
    this.clock += seconds;
    this.waves -= seconds;
    this.untilBlink -= seconds;
    if (this.untilBlink < -CLOSED) this.untilBlink = Phaser.Math.FloatBetween(1.8, 4.8);
    this.view = this.waves > 0 ? 'wave' : this.viewOf(player);
    const frame = this.untilBlink < 0 ? 2 : this.clock % BREATH < FULL ? 0 : 1;
    this.image.setFrame(`${this.name}-${this.view}-${frame}`).setDisplayOrigin(...this.scene.spriteInfo(`${this.name}-${this.view}`).foot);
  }

  private viewOf(player: { x: number; y: number } | null): string {
    if (!player) return 'front';
    const [dx, dy] = [player.x - this.image.x, player.y - this.image.y];
    if (Math.hypot(dx, dy) > NOTICES) return 'front';
    // They keep looking the way they do until the player is clearly on another side.
    const wide = this.view === 'left' || this.view === 'right' ? 0.9 : 1.3;
    if (Math.abs(dx) > Math.abs(dy) * wide) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'back' : 'front';
  }
}
