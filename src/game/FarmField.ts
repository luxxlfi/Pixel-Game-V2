import Phaser from 'phaser';
import { cellKey, cellOf, deedFor, FIELD, getCrop, grown, isInField, secondsLeft, type CropId, type Deed, type Farm, type Patch } from '../data/farm';
import type { ItemId } from '../data/items';
import type { Direction } from '../types/character';
import { isInside } from './ground';
import type { Thing, WorldScene } from './WorldScene';

const { cell: CELL, columns: COLUMNS, rows: ROWS } = FIELD;
/** The ground is put together from quarters of a cell. */
const PART = CELL / 2;
/** The cell that the player works on lies this far from its foot. */
const AHEAD: Record<Direction, [number, number]> = { front: [0, 30], back: [0, -36], left: [-38, -8], right: [38, -8] };
/** How far away a cell can be that the player taps, in world pixels. */
const REACH = 150;
/** Seconds after which the field looks whether something has grown. */
const LOOK = 0.4;
/** From this step on nobody can walk through the trunk of a tree. */
const TRUNK_STEP = 2;

/** What the player can do right now with one cell. */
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

/** The garden: tilled earth and what grows on it. What happens to it is decided in data/farm.ts, this only shows it. */
export class FarmField {
  private readonly soil: Phaser.Textures.CanvasTexture;
  private readonly ground: Phaser.GameObjects.Image;
  private readonly marker: Phaser.GameObjects.Graphics;
  private readonly plants = new Map<string, Plant>();
  private farm: Farm = {};
  private untilLook = 0;
  /** Which cells were tilled and wet when the ground was last drawn. */
  private drawn = '';
  private marked: string | null = null;

  constructor(private readonly scene: WorldScene, private readonly left: number, private readonly top: number) {
    const key = 'farm-ground';
    const texture = scene.textures.exists(key) ? scene.textures.get(key) as Phaser.Textures.CanvasTexture : scene.textures.createCanvas(key, COLUMNS * CELL, ROWS * CELL);
    if (!texture) throw new Error('Could not draw the garden.');
    this.soil = texture;
    this.ground = scene.add.image(left, top, key).setOrigin(0).setDepth(-1.2);
    this.marker = scene.add.graphics().setDepth(-0.6).setVisible(false);
    this.marker.fillStyle(0xfff6d8, 0.9);
    // The four corners of a cell.
    for (const [x, y] of [[0, 0], [CELL - 12, 0], [0, CELL - 3], [CELL - 12, CELL - 3]]) this.marker.fillRect(x, y, 12, 3);
    for (const [x, y] of [[0, 0], [CELL - 3, 0], [0, CELL - 12], [CELL - 3, CELL - 12]]) this.marker.fillRect(x, y, 3, 12);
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
    this.farm = farm;
    this.refresh();
  }

  update(seconds: number): void {
    this.untilLook -= seconds;
    if (this.untilLook > 0) return;
    this.untilLook = LOOK;
    this.refresh();
  }

  /** The cell in front of the player, or below it. */
  aim({ x, y, facing }: { x: number; y: number; facing: Direction }): string | null {
    const [dx, dy] = AHEAD[facing];
    return this.cellAt(x + dx, y + dy) ?? this.cellAt(x, y - 5);
  }

  cellAt(x: number, y: number): string | null {
    const [column, row] = [Math.floor((x - this.left) / CELL), Math.floor((y - this.top) / CELL)];
    return isInField(column, row) ? cellKey(column, row) : null;
  }

  isNear(cell: string, { x, y }: { x: number; y: number }): boolean {
    const spot = this.middle(cell);
    return Math.hypot(spot.x - x, spot.y - y) < REACH;
  }

  deed(cell: string, held: ItemId | null, hasRoom: (crop: CropId) => boolean): Deed {
    return deedFor(this.farm, cell, held, hasRoom, Date.now());
  }

  /** Shows which cell is meant. */
  mark(cell: string | null): void {
    if (cell === this.marked) return;
    this.marked = cell;
    this.marker.setVisible(cell !== null);
    if (cell === null) return;
    const [column, row] = cellOf(cell);
    this.marker.setPosition(this.left + column * CELL, this.top + row * CELL);
  }

  /** Whether a trunk is in the way. Whoever already stands there can leave. */
  blocks(from: { x: number; y: number }, x: number, y: number): boolean {
    for (const [cell, { crop, step }] of this.plants) {
      if (!getCrop(crop).tree || step < TRUNK_STEP) continue;
      const trunk = this.middle(cell);
      if (!isInside([trunk.x - 27, trunk.y - 2, 54, 32], x, y)) continue;
      if (Math.hypot(x - trunk.x, y - trunk.y - 12) < Math.hypot(from.x - trunk.x, from.y - trunk.y - 12)) return true;
    }
    return false;
  }

  /** The work on a cell: the tool, and what flies around. crop: what is harvested. */
  show(deed: Deed, cell: string, player: { x: number; y: number }, crop: CropId | null): void {
    const { x, y } = this.middle(cell);
    if (deed === 'till') {
      const hoe = this.scene.addSprite('hoe', x - 16, y + 14).setDepth(y + 60).setAngle(-52);
      this.scene.tweens.add({ targets: hoe, angle: 34, duration: 170, ease: 'Quad.easeIn', onComplete: () => this.sprinkle(x, y + 8, [0x925336, 0x6f2f25, 0xa06a44], 9, 20) });
      this.scene.tweens.add({ targets: hoe, alpha: 0, delay: 240, duration: 140, onComplete: () => hoe.destroy() });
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

  private middle(cell: string): { x: number; y: number } {
    const [column, row] = cellOf(cell);
    return { x: this.left + (column + 0.5) * CELL, y: this.top + (row + 0.5) * CELL };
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
    if (before?.crop === crop && before.step === step) return;
    const { steps, tree } = getCrop(crop);
    const name = `${crop}-${steps[step]}`;
    const { x, y } = this.middle(cell);
    const foot = y + 18;
    const sprite = this.scene.spriteInfo(name);
    const [[left, top, radiusX, radiusY]] = sprite.shadow;
    const shadow = this.scene.addShadow(radiusX, radiusY).setPosition(x + left, foot + top).setDepth(-0.5);
    const image = this.scene.addSprite(name, x, foot);
    if (before) this.pull(cell, before);
    this.plants.set(cell, { thing: { image, sprite, sails: null, hides: tree && step >= TRUNK_STEP ? 'crown' : null }, shadow, crop, step });
    // It stretches a little when it has grown.
    if (this.untilLook !== 0 || before) this.scene.tweens.add({ targets: image, scaleY: { from: 0.72, to: 1 }, scaleX: { from: 1.12, to: 1 }, duration: 260, ease: 'Back.easeOut' });
  }

  private drawGround(wet: string[]): void {
    const { context } = this.soil;
    const [whole, hole] = ['farm-soil', 'farm-soil-hole'].map((name) => this.scene.textures.getFrame('crops', `${name}-0`));
    const covered = (column: number, row: number) => this.farm[cellKey(Math.floor(column / 2), Math.floor(row / 2))] !== undefined;
    // As in tilledEarth of scripts/world/tiles.mjs: every quarter looks at the ones around it.
    context.clearRect(0, 0, COLUMNS * CELL, ROWS * CELL);
    for (let row = 0; row < ROWS * 2; row += 1) {
      for (let column = 0; column < COLUMNS * 2; column += 1) {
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
      const [column, row] = cellOf(cell);
      context.fillRect(column * CELL + 3, row * CELL, CELL - 6, CELL);
      context.fillRect(column * CELL, row * CELL + 3, 3, CELL - 6);
      context.fillRect((column + 1) * CELL - 3, row * CELL + 3, 3, CELL - 6);
    }
    context.globalCompositeOperation = 'source-over';
    this.soil.refresh();
  }
}
