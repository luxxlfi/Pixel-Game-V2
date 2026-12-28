import Phaser from 'phaser';
import { bedKey, bedOf, CELL, deedFor, getCrop, grown, isBed, removalOf, secondsLeft, woodOn, type CropId, type Deed, type Farm, type Land, type Patch } from '../data/farm';
import type { ItemId } from '../data/items';
import type { Direction } from '../types/character';
import { isInside } from './ground';
import type { Thing, WorldScene } from './WorldScene';

/** The ground is put together from quarters of a cell. */
const PART = CELL / 2;
/** The bed that the player works on lies this far from its foot. */
const AHEAD: Record<Direction, [number, number]> = { front: [0, 30], back: [0, -36], left: [-38, -8], right: [38, -8] };
/** How far away a bed can be that the player taps, in world pixels. */
const REACH = 150;
/** How far beside a bed that stands alone the player can aim and still mean it. */
const AROUND = 26;
/** Seconds after which the field looks whether something has grown. */
const LOOK = 0.4;
/** From this step on nobody can walk through the trunk of a tree. */
const TRUNK_STEP = 2;

/** Seconds that a tree needs to fall. */
const FALL = 0.62;
/** The axe only gets to a trunk that is this close, in world pixels. */
const CLOSE = 74;

/** What the player can do right now with one bed. */
export interface FieldDeed {
  cell: string;
  deed: Deed;
}

interface Plant {
  thing: Thing;
  shadow: Phaser.GameObjects.Image;
  crop: CropId;
  step: number;
}

/** One garden: tilled earth and what grows on it. What happens to it is decided in data/farm.ts, this only shows it. */
export class FarmField {
  private readonly soil: Phaser.Textures.CanvasTexture;
  private readonly ground: Phaser.GameObjects.Image;
  private readonly marker: Phaser.GameObjects.Graphics;
  /** Size of the whole garden in cells. */
  private readonly cells: [number, number];
  private readonly plants = new Map<string, Plant>();
  /** How often the axe has hit a tree. */
  private readonly cuts = new Map<string, number>();
  /** The bed whose tree is falling right now. */
  private falling: string | null = null;
  private farm: Farm = {};
  private untilLook = 0;
  /** Which beds were tilled and wet when the ground was last drawn. */
  private drawn = '';
  private marked: string | null = null;

  constructor(private readonly scene: WorldScene, private readonly land: Land, private readonly left: number, private readonly top: number) {
    const { tier, columns, rows, size, pitch } = land;
    this.cells = [(columns - 1) * pitch[0] + size, (rows - 1) * pitch[1] + size];
    const key = `farm-ground-${tier}`;
    const texture = scene.textures.exists(key) ? scene.textures.get(key) as Phaser.Textures.CanvasTexture : scene.textures.createCanvas(key, this.cells[0] * CELL, this.cells[1] * CELL);
    if (!texture) throw new Error('Could not draw the garden.');
    this.soil = texture;
    this.ground = scene.add.image(left, top, key).setOrigin(0).setDepth(-1.2);
    this.marker = scene.add.graphics().setDepth(-0.6).setVisible(false);
    this.marker.fillStyle(0xfff6d8, 0.9);
    // The four corners of a bed.
    const side = size * CELL;
    for (const [x, y] of [[0, 0], [side - 12, 0], [0, side - 3], [side - 12, side - 3]]) this.marker.fillRect(x, y, 12, 3);
    for (const [x, y] of [[0, 0], [side - 3, 0], [0, side - 12], [side - 3, side - 12]]) this.marker.fillRect(x, y, 3, 12);
  }

  /** Everything that belongs on the small map. */
  get images(): Phaser.GameObjects.GameObject[] {
    return [this.ground, ...[...this.plants.values()].flatMap(({ thing, shadow }) => [shadow, thing.image])];
  }

  /** What the player may be behind. */
  get things(): Thing[] {
    return [...this.plants.values()].map(({ thing }) => thing);
  }

  set(farm: Farm): void {
    this.farm = Object.fromEntries(Object.entries(farm).filter(([bed]) => bedOf(bed).tier === this.land.tier));
    this.refresh();
  }

  update(seconds: number): void {
    this.untilLook -= seconds;
    if (this.untilLook > 0) return;
    this.untilLook = LOOK;
    this.refresh();
  }

  /** The bed in front of the player, or below it. */
  aim({ x, y, facing }: { x: number; y: number; facing: Direction }): string | null {
    const [dx, dy] = AHEAD[facing];
    return this.bedAt(x + dx, y + dy) ?? this.bedAt(x, y - 5);
  }

  /** The bed at a spot. One that stands alone also counts if the spot is close beside it. */
  bedAt(x: number, y: number): string | null {
    const { tier, size, pitch } = this.land;
    const around = pitch[0] > size ? AROUND : 0;
    const [column, row] = [x - this.left, y - this.top].map((distance, axis) => {
      const step = pitch[axis] * CELL;
      const index = Math.floor((distance + around) / step);
      return distance + around - index * step < size * CELL + around * 2 ? index : -1;
    });
    return isBed(tier, column, row) ? bedKey(tier, column, row) : null;
  }

  isNear(cell: string, { x, y }: { x: number; y: number }): boolean {
    const spot = this.middle(cell);
    return Math.hypot(spot.x - x, spot.y - y) < REACH;
  }

  deed(cell: string, held: ItemId | null, hasRoom: (crop: CropId) => boolean): Deed {
    return deedFor(this.farm, cell, held, hasRoom, Date.now());
  }

  /** How the plant on a bed can be taken away from where the player stands. */
  removal(bed: string, { x, y }: { x: number; y: number }): 'pull' | 'chop' | null {
    const removal = removalOf(this.farm, bed, Date.now());
    const trunk = this.middle(bed);
    return removal === 'chop' && Math.hypot(trunk.x - x, trunk.y + 14 - y) > CLOSE ? null : removal;
  }

  /** Whether a tree is falling. */
  get busy(): boolean {
    return this.falling !== null;
  }

  /** The axe hits a tree. hits: how often it has to. onDown: the tree lies on the ground. Returns whether it falls. */
  chop(bed: string, player: { x: number; y: number }, hits: number, onDown: () => void): boolean {
    const plant = this.plants.get(bed);
    if (!plant || this.falling) return false;
    const { image } = plant.thing;
    const side = player.x > image.x ? -1 : 1;
    const cuts = (this.cuts.get(bed) ?? 0) + 1;
    this.cuts.set(bed, cuts);
    this.sprinkle(image.x - side * 8, image.y - 26, [0xd3b178, 0xbb945c, 0x7d5637], 8, 18, 24);
    this.dropLeaves(image.x, image.y - image.height * 0.7, image.width * 0.3, 5);
    if (cuts < hits) {
      this.scene.tweens.chain({ targets: image, tweens: [{ angle: side * 2.4, duration: 50 }, { angle: side * -1.6, duration: 70 }, { angle: 0, duration: 60 }] });
      return false;
    }
    this.cuts.delete(bed);
    this.falling = bed;
    plant.thing.hides = null;
    plant.shadow.setVisible(false);
    image.setAlpha(1).setDepth(image.y + 40);
    this.scene.tweens.add({ targets: image, angle: side * 86, duration: FALL * 1000, ease: 'Quad.easeIn', onComplete: () => {
      this.falling = null;
      const wood = woodOn(this.farm, bed, Date.now());
      for (const along of [0.25, 0.5, 0.8]) this.sprinkle(image.x + side * image.height * along, image.y - 4, [0x6ea34d, 0xa4bf62, 0x4c6b3f], 7, 26);
      for (let index = 0; index < wood; index += 1) this.throwWood(image.x + side * image.height * (0.2 + index * 0.17), image.y - 8, player, index * 70);
      onDown();
    } });
    return true;
  }

  /** Shows which bed is meant. */
  mark(cell: string | null): void {
    if (cell === this.marked) return;
    this.marked = cell;
    this.marker.setVisible(cell !== null);
    if (cell === null) return;
    const { column, row } = bedOf(cell);
    this.marker.setPosition(this.left + column * this.land.pitch[0] * CELL, this.top + row * this.land.pitch[1] * CELL);
  }

  /** Whether a trunk is in the way. Whoever already stands there can leave. */
  blocks(from: { x: number; y: number }, x: number, y: number): boolean {
    for (const [cell, { crop, step }] of this.plants) {
      if (getCrop(crop).tier !== 3 || step < TRUNK_STEP) continue;
      const trunk = this.middle(cell);
      if (!isInside([trunk.x - 27, trunk.y - 2, 54, 32], x, y)) continue;
      if (Math.hypot(x - trunk.x, y - trunk.y - 12) < Math.hypot(from.x - trunk.x, from.y - trunk.y - 12)) return true;
    }
    return false;
  }

  /** The work on a bed: the tool, and what flies around. crop: what is harvested. */
  show(deed: Deed | 'pull', cell: string, player: { x: number; y: number }, crop: CropId | null): void {
    const { x, y } = this.middle(cell);
    if (deed === 'till') {
      const hoe = this.scene.addSprite('hoe', x - 16, y + 14).setDepth(y + 60).setAngle(-52);
      this.scene.tweens.add({ targets: hoe, angle: 34, duration: 170, ease: 'Quad.easeIn', onComplete: () => this.sprinkle(x, y + 8, [0x925336, 0x6f2f25, 0xa06a44], 9, 20) });
      this.scene.tweens.add({ targets: hoe, alpha: 0, delay: 240, duration: 140, onComplete: () => hoe.destroy() });
    } else if (deed === 'pull') {
      this.sprinkle(x, y + 6, [0x6ea34d, 0x4c6b3f, 0x925336, 0x6f2f25], 14, 30);
    } else if (deed === 'plant') {
      this.sprinkle(x, y - 8, [0xf3d68c, 0xc79d62, 0x8a5e34], 6, 10);
    } else if (deed === 'water') {
      const can = this.scene.addSprite('watering-can', x + 26, y - 14).setDepth(y + 60).setAngle(0);
      this.scene.tweens.add({ targets: can, angle: -26, duration: 130, yoyo: true, hold: 260, onComplete: () => can.destroy() });
      for (const delay of [90, 180, 270]) this.scene.time.delayedCall(delay, () => this.sprinkle(x - 4, y - 12, [0x5fabc0, 0x94cfd6, 0x3a8dac], 5, 8, 26));
    } else if (deed === 'harvest' && crop) {
      this.sprinkle(x, y, [0x6ea34d, 0xa4bf62, 0x925336], 8, 18);
      const prize = this.scene.addSprite(`held-${crop}`, x, y - 10).setDepth(player.y + 60);
      this.scene.tweens.add({ targets: prize, x: player.x, duration: 380, ease: 'Sine.easeOut' });
      this.scene.tweens.add({ targets: prize, y: player.y - 136, duration: 380, ease: 'Back.easeOut' });
      this.scene.tweens.add({ targets: prize, alpha: 0, delay: 780, duration: 200, onComplete: () => prize.destroy() });
    }
  }

  /** A piece of wood jumps to the player. */
  private throwWood(x: number, y: number, player: { x: number; y: number }, delay: number): void {
    const piece = this.scene.addSprite('held-wood', x, y).setDepth(player.y + 60);
    this.scene.tweens.add({ targets: piece, x: player.x, delay: 160 + delay, duration: 380, ease: 'Sine.easeInOut' });
    this.scene.tweens.chain({ targets: piece, tweens: [
      { y: Math.min(y, player.y) - 96, delay: 160 + delay, duration: 200, ease: 'Quad.easeOut' },
      { y: player.y - 44, duration: 180, ease: 'Quad.easeIn' },
    ], onComplete: () => piece.destroy() });
  }

  /** Leaves that sail down from the crown. */
  private dropLeaves(x: number, y: number, wide: number, count: number): void {
    for (let index = 0; index < count; index += 1) {
      const leaf = this.scene.add.rectangle(x + Phaser.Math.Between(-wide, wide), y + Phaser.Math.Between(-10, 24), 4, 3, Phaser.Math.RND.pick([0x4e6223, 0x7d8d2e, 0xa4a53a])).setDepth(y + 400);
      this.scene.tweens.add({ targets: leaf, y: leaf.y + 90, x: leaf.x + Phaser.Math.Between(-22, 22), alpha: { from: 1, to: 0.2 }, duration: Phaser.Math.Between(600, 900), onComplete: () => leaf.destroy() });
    }
  }

  private middle(cell: string): { x: number; y: number } {
    const { column, row } = bedOf(cell);
    const { size, pitch } = this.land;
    return { x: this.left + (column * pitch[0] + size / 2) * CELL, y: this.top + (row * pitch[1] + size / 2) * CELL };
  }

  /** Small crumbs that fly up and fall down. */
  private sprinkle(x: number, y: number, colors: number[], count: number, up: number, down = 12): void {
    for (let index = 0; index < count; index += 1) {
      const crumb = this.scene.add.rectangle(x + Phaser.Math.Between(-10, 10), y, 3, 3, Phaser.Math.RND.pick(colors)).setDepth(y + 58);
      this.scene.tweens.add({ targets: crumb, x: crumb.x + Phaser.Math.Between(-16, 16), duration: 360 });
      this.scene.tweens.chain({ targets: crumb, tweens: [{ y: y - Phaser.Math.Between(up / 2, up), duration: 130, ease: 'Quad.easeOut' }, { y: y + Phaser.Math.Between(down / 2, down), duration: 230, ease: 'Quad.easeIn' }], onComplete: () => crumb.destroy() });
    }
  }

  private refresh(): void {
    const now = Date.now();
    const patches = Object.entries(this.farm).map(([cell, patch]): [string, Patch] => [cell, grown(patch, now)]);
    const looks = patches.map(([cell, patch]) => `${cell}${secondsLeft(patch, now) === null ? '' : '~'}`).sort().join(' ');
    if (looks !== this.drawn) {
      this.drawn = looks;
      this.drawGround(patches.filter(([, patch]) => secondsLeft(patch, now) !== null).map(([cell]) => cell));
    }
    for (const [cell, { crop, step }] of patches) if (crop) this.showPlant(cell, crop, step);
    for (const [cell, plant] of this.plants) if (!this.farm[cell]?.crop) this.pull(cell, plant);
  }

  private pull(cell: string, { thing, shadow }: Plant): void {
    thing.image.destroy();
    shadow.destroy();
    this.plants.delete(cell);
  }

  private showPlant(cell: string, crop: CropId, step: number): void {
    const before = this.plants.get(cell);
    if ((before?.crop === crop && before.step === step) || cell === this.falling) return;
    const { steps, tier } = getCrop(crop);
    const name = `${crop}-${steps[step]}`;
    const { x, y } = this.middle(cell);
    const foot = y + 18;
    const sprite = this.scene.spriteInfo(name);
    const [[left, top, radiusX, radiusY]] = sprite.shadow;
    const shadow = this.scene.addShadow(radiusX, radiusY).setPosition(x + left, foot + top).setDepth(-0.5);
    const image = this.scene.addSprite(name, x, foot);
    if (before) this.pull(cell, before);
    this.plants.set(cell, { thing: { image, sprite, sails: null, hides: tier === 3 && step >= TRUNK_STEP ? 'crown' : null }, shadow, crop, step });
    // It stretches a little when it has grown.
    if (this.untilLook !== 0 || before) this.scene.tweens.add({ targets: image, scaleY: { from: 0.72, to: 1 }, scaleX: { from: 1.12, to: 1 }, duration: 260, ease: 'Back.easeOut' });
  }

  private drawGround(wet: string[]): void {
    const { context } = this.soil;
    const [whole, hole] = ['farm-soil', 'farm-soil-hole'].map((name) => this.scene.textures.getFrame('crops', `${name}-0`));
    const { tier, size, pitch } = this.land;
    const [columns, rows] = this.cells.map((cells) => cells * 2);
    const covered = (column: number, row: number) => {
      const [bedX, bedY] = [Math.floor(column / 2 / pitch[0]), Math.floor(row / 2 / pitch[1])];
      return column / 2 - bedX * pitch[0] < size && row / 2 - bedY * pitch[1] < size && this.farm[bedKey(tier, bedX, bedY)] !== undefined;
    };
    // As in tilledEarth of scripts/world/tiles.mjs: every quarter looks at the ones around it.
    context.clearRect(0, 0, columns * PART, rows * PART);
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        if (!covered(column, row)) continue;
        const [left, right, up, down] = [covered(column - 1, row), covered(column + 1, row), covered(column, row - 1), covered(column, row + 1)];
        const corner = left && right && up && down ? [[1, 1, 1, 1], [-1, 1, 6, 1], [1, -1, 1, 6], [-1, -1, 6, 6]].find(([dx, dy]) => !covered(column + dx, row + dy)) : undefined;
        const [frame, i, j] = corner ? [hole, corner[2], corner[3]] : [whole, !left ? 0 : !right ? 7 : 2 + (column % 4), !up ? 0 : !down ? 7 : 2 + (row % 4)];
        context.drawImage(frame.source.image as CanvasImageSource, frame.cutX + i * PART, frame.cutY + j * PART, PART, PART, column * PART, row * PART, PART, PART);
      }
    }
    // Wet earth is darker.
    context.globalCompositeOperation = 'source-atop';
    context.fillStyle = 'rgba(48, 16, 30, 0.36)';
    for (const cell of wet) {
      const { column, row } = bedOf(cell);
      const [left, top, side] = [column * pitch[0] * CELL, row * pitch[1] * CELL, size * CELL];
      context.fillRect(left + 3, top, side - 6, side);
      context.fillRect(left, top + 3, 3, side - 6);
      context.fillRect(left + side - 3, top + 3, 3, side - 6);
    }
    context.globalCompositeOperation = 'source-over';
    this.soil.refresh();
  }
}
