import Phaser from 'phaser';
import type { RodId } from '../data/items';
import type { HouseSite } from '../data/world';
import { isInside, PLAYER_FOOT } from './ground';
import type { WorldScene } from './WorldScene';

/** The door falls shut behind a player who is further away than this. */
const LEAVES = 74;

/** The player's house: a door that opens, and a roof and a front that fade away while the player is inside. */
export class House {
  private isOpen: boolean;
  private indoors: boolean;
  private readonly roof: Phaser.GameObjects.Sprite;
  private readonly door: Phaser.GameObjects.Sprite;
  private readonly lid: Phaser.GameObjects.Sprite;
  private readonly axe: Phaser.GameObjects.Sprite;
  /** One for each place of the rack. */
  private readonly rods: Phaser.GameObjects.Sprite[];

  constructor(private readonly scene: WorldScene, private readonly site: HouseSite, private readonly smoke: Phaser.GameObjects.Image[], player: { x: number; y: number }) {
    const { x, y } = site;
    this.indoors = this.holds(player.x, player.y);
    this.isOpen = this.indoors;
    // Whatever stands on its floor is drawn on top of the room.
    scene.addSprite('home-room', x, y).setDepth(Math.min(...site.inside.map(([, top]) => top)));
    scene.addSprite('cabin-front', x, y).setDepth(y - 0.05);
    this.roof = scene.addSprite('cabin-open', x, y).setAlpha(this.indoors ? 0 : 1);
    this.door = scene.addSprite('cabin-door', x, y).setDepth(y + 0.05);
    if (this.isOpen) this.door.setFrame(`cabin-door-${scene.spriteInfo('cabin-door').frames.length - 1}`);
    this.lid = scene.addSprite('chest-open', ...site.chest).setDepth(site.chest[1] + 0.05).setVisible(false);
    this.axe = scene.addSprite('axe-in-block', ...site.axe).setDepth(site.axe[1] + 0.05).setVisible(false);
    this.rods = site.rack.map(([left, foot]) => scene.addSprite('rod-wood-standing', left, foot).setDepth(foot + 0.05).setVisible(false));
    this.fade(1);
  }

  /** Whether the player can go in. */
  get opened(): boolean {
    return this.isOpen;
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.door.play({ key: 'cabin-door', repeat: 0 });
  }

  /** Whether the closed door is in the way of the player at this spot. */
  blocks(x: number, y: number): boolean {
    const [left, top, width, height] = this.site.door;
    return !this.isOpen && isInside([left - PLAYER_FOOT.halfWidth, top, width + PLAYER_FOOT.halfWidth * 2, height + PLAYER_FOOT.depth], x, y);
  }

  setRods(onRack: (RodId | null)[]): void {
    this.rods.forEach((rod, index) => {
      const id = onRack[index] ?? null;
      rod.setVisible(id !== null);
      if (id) rod.setTexture('fishing', `${id}-standing-0`).setDisplayOrigin(...this.scene.spriteInfo(`${id}-standing`).foot);
    });
  }

  setAxe(isHere: boolean): void {
    this.axe.setVisible(isHere);
  }

  setChest(open: boolean): void {
    this.lid.setVisible(open);
  }

  update(seconds: number, { x, y }: { x: number; y: number }): void {
    this.indoors = this.holds(x, y);
    const [left, top, width, height] = this.site.door;
    if (this.isOpen && !this.indoors && Math.hypot(x - left - width / 2, y - top - height) > LEAVES) {
      this.isOpen = false;
      this.door.playReverse({ key: 'cabin-door', repeat: 0 });
    }
    this.fade(Math.min(1, seconds * 9));
  }

  private holds(x: number, y: number): boolean {
    return this.site.inside.some((box) => isInside(box, x, y));
  }

  private fade(part: number): void {
    const goal = this.indoors ? 0 : 1;
    const alpha = Math.abs(goal - this.roof.alpha) < 0.02 ? goal : this.roof.alpha + (goal - this.roof.alpha) * part;
    for (const image of [this.roof, this.door, ...this.smoke]) image.setAlpha(alpha);
  }
}
