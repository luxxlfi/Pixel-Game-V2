import Phaser from 'phaser';
import type { FarmToolId, RodId } from '../data/items';
import type { HouseSite } from '../data/world';
import { isInside, PLAYER_FOOT } from './ground';
import type { WorldScene } from './WorldScene';

/** The door falls shut behind a player who is further away than this. It can be opened from every spot that is closer. */
const LEAVES = 110;
/** Nor does it fall shut on somebody who is closer than this. */
const DOORWAY = 60;

/** The player's house or the shed of the farm: a door that opens, and a roof and a front that fade away while the player is inside. */
export class House {
  private isOpen: boolean;
  private indoors: boolean;
  /** The rooms, seen from above. */
  readonly room: Phaser.GameObjects.Sprite;
  private readonly roof: Phaser.GameObjects.Sprite;
  private readonly door: Phaser.GameObjects.Sprite;
  private readonly fading: Phaser.GameObjects.Image[];
  /** One for each chest. */
  private readonly lids: Phaser.GameObjects.Sprite[];
  /** One for each place of the rack. */
  private readonly rods: Phaser.GameObjects.Sprite[];
  private readonly tools: { id: FarmToolId; image: Phaser.GameObjects.Sprite }[];

  constructor(private readonly scene: WorldScene, private readonly site: HouseSite, smoke: Phaser.GameObjects.Image[], player: { x: number; y: number }) {
    const { look, x, y } = site;
    this.indoors = this.holds(player.x, player.y);
    this.isOpen = this.indoors;
    // Whatever stands on its floor is drawn on top of the room.
    this.room = scene.addSprite(`${look}-room`, x, y).setDepth(Math.min(...site.inside.map(([, top]) => top)));
    scene.addSprite(`${look}-front`, x, y).setDepth(y - 0.05);
    this.roof = scene.addSprite(`${look}-open`, x, y).setAlpha(this.indoors ? 0 : 1);
    this.door = scene.addSprite(`${look}-door`, x, y).setDepth(y + 0.05);
    this.fading = [this.roof, this.door, ...site.fading.map((thing) => scene.addSprite(...thing)), ...smoke];
    if (this.isOpen) this.door.setFrame(`${look}-door-${scene.spriteInfo(`${look}-door`).frames.length - 1}`);
    this.lids = site.lids.map(([name, left, foot]) => scene.addSprite(name, left, foot).setDepth(foot + 0.05).setVisible(false));
    this.rods = site.rack.map(([left, foot]) => scene.addSprite('rod-wood-standing', left, foot).setDepth(foot + 0.05).setVisible(false));
    this.tools = site.tools.map(([id, left, foot]) => ({ id, image: scene.addSprite(id, left, foot).setDepth(foot + 0.05).setVisible(false) }));
    this.fade(1);
  }

  /** Whether the player can go in. */
  get opened(): boolean {
    return this.isOpen;
  }

  open(): void {
    if (this.isOpen) return;
    this.isOpen = true;
    this.door.play({ key: `${this.site.look}-door`, repeat: 0 });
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

  /** Shows the tools that are kept here. */
  setTools(inShed: FarmToolId[]): void {
    for (const { id, image } of this.tools) image.setVisible(inShed.includes(id));
  }

  /** How far it is from this spot to the door. */
  distance({ x, y }: { x: number; y: number }): number {
    const [left, top, width, height] = this.site.door;
    return Math.hypot(x - left - width / 2, y - top - height);
  }

  /** Opens this chest, counted from 0, and closes every other one. */
  setChest(open: number | null): void {
    this.lids.forEach((lid, index) => lid.setVisible(index === open));
  }

  /** guest: somebody else who may be about to go through the door. */
  update(seconds: number, { x, y }: { x: number; y: number }, guest: { x: number; y: number } | null): void {
    this.indoors = this.holds(x, y);
    if (this.isOpen && !this.indoors && this.distance({ x, y }) > LEAVES && !(guest && this.distance(guest) < DOORWAY)) {
      this.isOpen = false;
      this.door.playReverse({ key: `${this.site.look}-door`, repeat: 0 });
    }
    this.fade(Math.min(1, seconds * 9));
  }

  private holds(x: number, y: number): boolean {
    return this.site.inside.some((box) => isInside(box, x, y));
  }

  private fade(part: number): void {
    const goal = this.indoors ? 0 : 1;
    const alpha = Math.abs(goal - this.roof.alpha) < 0.02 ? goal : this.roof.alpha + (goal - this.roof.alpha) * part;
    for (const image of this.fading) image.setAlpha(alpha);
    if (this.site.wideRooms) this.room.setVisible(alpha < 1).setAlpha(Math.min(1, (1 - alpha) * 2));
  }
}
