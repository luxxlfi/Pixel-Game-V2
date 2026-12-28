import type Phaser from 'phaser';
import type { Hand } from './Fishing';

/** Lays a few pixels of the hand over a thing, so that the player really holds it. */
export function layFingers(fingers: Phaser.GameObjects.Sprite, hand: Hand, hero: Phaser.GameObjects.Sprite): void {
  const [left, top] = [hand.x - hero.x + hero.displayOriginX - 3, hand.y - hero.y + hero.displayOriginY - 2];
  fingers.setTexture('player', hero.frame.name).setDisplayOrigin(hero.displayOriginX, hero.displayOriginY).setPosition(hero.x, hero.y).setDepth(hero.depth + 0.03).setCrop(left, top, 7, 5);
}
