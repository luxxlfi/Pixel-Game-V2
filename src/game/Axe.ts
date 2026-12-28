import Phaser from 'phaser';
import { isAxe, type AxeId, type ItemId } from '../data/items';
import type { Direction } from '../types/character';
import type { Hand } from './Fishing';
import { layFingers } from './fingers';
import type { WorldScene } from './WorldScene';

/** Seconds from the start of a swing: until the axe comes down, until it hits, and until it is over. */
const [LIFTED, HITS, OVER] = [0.16, 0.22, 0.42];

/** The axe in the player's hand. */
export class Axe {
  private axe: AxeId | null = null;
  private clock = OVER;
  private onHit: (() => void) | null = null;
  private readonly image: Phaser.GameObjects.Sprite;
  private readonly fingers: Phaser.GameObjects.Sprite;

  constructor(private readonly scene: WorldScene) {
    this.image = scene.addSprite('axe-old-front-hold', 0, 0).setVisible(false);
    this.fingers = scene.add.sprite(0, 0, 'player').setVisible(false);
  }

  /** The player cannot walk now. */
  get busy(): boolean {
    return this.clock < OVER;
  }

  get inHand(): boolean {
    return this.axe !== null;
  }

  setItem(item: ItemId | null): void {
    this.axe = item !== null && isAxe(item) ? item : null;
  }

  swing(onHit: () => void): void {
    if (!this.axe || this.busy) return;
    this.clock = 0;
    this.onHit = onHit;
  }

  /** hand: where the axe is held. hero: the picture of the player in this moment. */
  update(seconds: number, hand: Hand, hero: Phaser.GameObjects.Sprite, facing: Direction): void {
    this.clock += seconds;
    if (this.clock >= HITS && this.onHit) {
      this.onHit();
      this.onHit = null;
    }
    this.image.setVisible(this.axe !== null);
    this.fingers.setVisible(this.axe !== null);
    if (!this.axe) return;
    const pose = !this.busy ? 'hold' : this.clock < LIFTED ? 'back' : this.clock < HITS ? 'swing' : 'hit';
    // Away from the viewer, the axe is on the far side of the body.
    const far = facing === 'back' && (pose === 'swing' || pose === 'hit');
    const name = `${this.axe}-${facing}-${pose}`;
    this.image.setTexture('chopping', `${name}-0`).setDisplayOrigin(...this.scene.spriteInfo(name).foot).setPosition(hand.x, hand.y).setDepth(hero.depth + (far ? -0.03 : 0.02));
    layFingers(this.fingers, hand, hero);
    if (far) this.fingers.setVisible(false);
  }
}
