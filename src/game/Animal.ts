import type Phaser from 'phaser';
import type { WorldSpot, WorldScene } from './WorldScene';

/** World pixels per second that fit the steps in the pictures. */
const PACE: Record<string, number> = { cow: 52, 'cow-brown': 52, sheep: 34, pig: 34, hen: 34, 'hen-brown': 34, rooster: 34, chick: 16, duck: 27, rabbit: 56, dog: 60 };
/** These run away when the player comes close. */
const SHY = ['hen', 'hen-brown', 'chick', 'rabbit', 'duck'];

export interface Surroundings {
  player: WorldSpot | null;
  isSolid: (x: number, y: number) => boolean;
}

/** An animal that walks from spot to spot in its part of the map, and rests in between. */
export class Animal {
  private x: number;
  private y: number;
  private goal: { x: number; y: number } | null = null;
  private rest: number;
  private looksLeft: boolean;
  private hurry = 1;
  private readonly image: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly shadowPlace: [number, number];
  private readonly solid: [number, number, number, number] | undefined;

  constructor(private readonly scene: WorldScene, private readonly kind: string, private readonly area: [number, number, number, number], index: number) {
    const spread = (part: number) => (index * part + 0.31) % 1;
    this.x = area[0] + area[2] * spread(0.377);
    this.y = area[1] + area[3] * spread(0.619);
    this.rest = 1 + spread(0.713) * 5;
    this.looksLeft = index % 2 === 1;
    const { shadow: [[x, y, radiusX, radiusY]], solid } = scene.spriteInfo(`${kind}-idle`);
    this.shadow = scene.addShadow(radiusX, radiusY);
    this.shadowPlace = [x, y];
    this.solid = solid[0];
    this.image = scene.addSprite(`${kind}-idle`, this.x, this.y);
    this.show(false, index % 4);
  }

  update(seconds: number, { player, isSolid }: Surroundings): void {
    const distance = player ? Math.hypot(player.x - this.x, (player.y - this.y) * 1.3) : Infinity;
    if (player && SHY.includes(this.kind) && distance < 62) {
      this.goal = this.clamp(this.x + (this.x - player.x || 1) * 3, this.y + (this.y - player.y) * 2);
      this.hurry = 2.1;
    }
    if (!this.goal) {
      this.rest -= seconds;
      if (this.rest > 0) return;
      this.goal = this.clamp(this.area[0] + Math.random() * this.area[2], this.area[1] + Math.random() * this.area[3]);
    }
    const [dx, dy] = [this.goal.x - this.x, this.goal.y - this.y];
    const left = Math.hypot(dx, dy);
    const step = PACE[this.kind] * this.hurry * seconds;
    const [x, y] = [this.x + (dx / (left || 1)) * step, this.y + (dy / (left || 1)) * step];
    const meetsPlayer = player && this.solid && distance < 84 && Math.hypot(player.x - x, (player.y - y) * 1.3) < distance;
    if (left <= step || meetsPlayer || (isSolid(x, y) && !isSolid(this.x, this.y))) {
      this.goal = null;
      this.hurry = 1;
      this.rest = 2 + Math.random() * 5;
      this.show(false);
      return;
    }
    [this.x, this.y] = [x, y];
    if (Math.abs(dx) > 2) this.looksLeft = dx < 0;
    this.show(true);
  }

  /** Whether the animal is in the way of a player at spot who wants to go to x, y. Walking away from it is always possible. */
  blocks(spot: WorldSpot, x: number, y: number, halfWidth: number): boolean {
    if (!this.solid) return false;
    const [left, top, width, height] = this.solid;
    const inside = x + halfWidth > this.x + left && x - halfWidth < this.x + left + width && y > this.y + top - 4 && y - 8 < this.y + top + height;
    return inside && Math.hypot(x - this.x, y - this.y) < Math.hypot(spot.x - this.x, spot.y - this.y);
  }

  private clamp(x: number, y: number): { x: number; y: number } {
    const [left, top, width, height] = this.area;
    return { x: Math.max(left, Math.min(left + width, x)), y: Math.max(top, Math.min(top + height, y)) };
  }

  private show(walking: boolean, startFrame = 0): void {
    const name = `${this.kind}-${walking ? 'walk' : 'idle'}`;
    if (this.image.anims.getName() !== name) this.image.play({ key: name, startFrame });
    this.image.anims.timeScale = this.hurry;
    // The two animations have boxes of different sizes, and the animal has to turn around its foot.
    const { foot, frames } = this.scene.spriteInfo(name);
    this.image.setFlipX(this.looksLeft).setDisplayOrigin(this.looksLeft ? frames[0][2] - foot[0] : foot[0], foot[1]);
    this.image.setPosition(Math.round(this.x), Math.round(this.y)).setDepth(this.y);
    this.shadow.setPosition(Math.round(this.x) + (this.looksLeft ? -this.shadowPlace[0] : this.shadowPlace[0]), Math.round(this.y) + this.shadowPlace[1]).setDepth(this.y - 0.1);
  }
}
