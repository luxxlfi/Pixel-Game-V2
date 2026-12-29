import Phaser from 'phaser';
import { fishFor, getRod, isAxe, isFarmTool, isFish, isRod, type AxeId, type FishId, type ItemId, type RodId } from '../data/items';
import { HIT, startOf, type SwingKind } from '../data/swings';
import type { AtWork } from './AtWork';
import { layFingers } from './fingers';
import type { WorldSpot, WorldScene } from './WorldScene';
import type { Direction } from '../types/character';

/** ready: nothing in the water. bite: a fish hangs on the line and the player has to land it. */
export type FishingStage = 'ready' | 'casting' | 'waiting' | 'bite' | 'landing';

export interface Hand {
  x: number;
  y: number;
}

interface FishingOptions {
  isWater: (x: number, y: number) => boolean;
  /** fish: what hangs on the line. It is known, and the game starts, a moment after the bite. */
  onStage: (stage: FishingStage, fish: FishId | null) => void;
}

/** Seconds until the line flies away. */
const SWING = startOf('cast', HIT.cast);
/** Seconds: the flight of the float, how long a fish needs to reach it, the mark above the head, and showing the catch. */
const [FLIGHT, APPROACH, MARK, LANDING, SHOW] = [0.46, 1.3, 0.75, 0.5, 1.3];
const WAIT = [1.8, 4.6] as const;
/** The float does not land closer to the feet than this. */
const NEAREST = 38;
const LINE = 0xf1e6c8;

/** What the player holds, and what happens at the other end of the line. */
export class Fishing {
  private rod: RodId | null = null;
  private axe: AxeId | null = null;
  /** Something else from the bar, held up for everyone to see. */
  private shown: Exclude<ItemId, RodId | AxeId> | null = null;
  private stage: FishingStage = 'ready';
  private clock = 0;
  private wait = 0;
  private fish: FishId | null = null;
  private caught = false;
  private announced = false;
  private goal = { x: 0, y: 0 };
  /** The end of the rod. */
  private tip = { x: 0, y: 0 };
  private readonly toolImage: Phaser.GameObjects.Sprite;
  private readonly fingers: Phaser.GameObjects.Sprite;
  private readonly float: Phaser.GameObjects.Sprite;
  private readonly mark: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Sprite;
  private readonly prize: Phaser.GameObjects.Image;
  private readonly heldThing: Phaser.GameObjects.Image;
  private readonly line: Phaser.GameObjects.Graphics;

  constructor(private readonly scene: WorldScene, private readonly atWork: AtWork, private readonly options: FishingOptions) {
    this.toolImage = scene.addSprite('rod-wood-front-hold', 0, 0).setVisible(false);
    this.fingers = scene.add.sprite(0, 0, 'player').setVisible(false);
    this.float = scene.addSprite('float-air', 0, 0).setVisible(false);
    this.mark = scene.addSprite('bite-mark', 0, 0).play('bite-mark').setVisible(false);
    this.shadow = scene.addSprite('fish-0', 0, 0).setDepth(-1.4).setVisible(false);
    this.prize = scene.add.image(0, 0, 'item-mujair').setVisible(false);
    this.heldThing = scene.add.image(0, 0, 'item-mujair').setVisible(false);
    this.line = scene.add.graphics();
  }

  /** The player cannot walk now. While it only waits for a fish, walking pulls the line in. */
  get busy(): boolean {
    return this.stage === 'casting' || this.stage === 'bite' || (this.stage === 'landing' && this.clock < LANDING);
  }

  get isWaiting(): boolean {
    return this.stage === 'waiting';
  }

  get hasRod(): boolean {
    return this.rod !== null;
  }

  setItem(item: ItemId | null): void {
    const rod = item !== null && isRod(item) ? item : null;
    if (rod !== this.rod && !this.busy) this.reelIn();
    this.rod = rod;
    this.axe = item !== null && isAxe(item) ? item : null;
    this.shown = item !== null && !isRod(item) && !isAxe(item) ? item : null;
    if (!this.shown) return;
    if (isFish(this.shown)) this.heldThing.setTexture(`item-${this.shown}`).setFlipX(false).setOrigin(0.5);
    else this.scene.lookLike(this.heldThing, `held-${this.shown}`);
  }

  /** Throws the line towards a spot. Returns where the player looks then, or null if there is no water within reach. */
  cast(from: WorldSpot, x: number, y: number): Direction | null {
    if (!this.rod || (this.stage !== 'ready' && this.stage !== 'landing')) return null;
    const [dx, dy] = [x - from.x, y - from.y];
    const distance = Math.hypot(dx, dy) || 1;
    // As far as it goes in this direction, and back from there until there is water.
    for (let reach = Math.min(distance, getRod(this.rod).reach); reach >= NEAREST; reach -= 5) {
      const goal = { x: Math.round(from.x + (dx / distance) * reach), y: Math.round(from.y + (dy / distance) * reach) };
      if (!this.options.isWater(goal.x, goal.y)) continue;
      this.goal = goal;
      this.prize.setVisible(false);
      this.enter('casting');
      if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
      return dy < 0 ? 'back' : 'front';
    }
    return null;
  }

  /** Takes the line out of the water without a fish. */
  reelIn(): void {
    if (this.stage === 'ready') return;
    for (const image of [this.float, this.mark, this.shadow, this.prize]) image.setVisible(false);
    this.enter('ready');
  }

  /** The end of the game with the fish on the line. */
  land(caught: boolean): void {
    if (this.stage !== 'bite') return;
    this.caught = caught;
    this.scene.splash(this.goal.x, this.goal.y);
    this.mark.setVisible(false);
    if (caught && this.fish) this.prize.setTexture(`item-${this.fish}`);
    this.enter('landing');
  }

  /** hand: where things are held. hero: the picture of the player in this moment. working: the player uses the tool, which AtWork shows. */
  update(seconds: number, hand: Hand, hero: Phaser.GameObjects.Sprite, facing: Direction, working: boolean): void {
    this.clock += seconds;
    this.play(hero);
    this.line.clear();
    // Tools point away from the body.
    if (this.shown !== null && isFarmTool(this.shown)) this.scene.lookLike(this.heldThing, `held-${this.shown}`, { turned: facing === 'left' || facing === 'front' });
    const pose = this.pose();
    const tool = this.rod ?? this.axe;
    const idle = !working && !pose;
    this.heldThing.setVisible(idle && this.shown !== null).setPosition(hand.x, hand.y).setDepth(hero.depth + 0.02);
    this.toolImage.setVisible(idle && tool !== null);
    layFingers(this.fingers, hand, hero);
    this.fingers.setVisible(idle && (tool !== null || this.shown !== null));
    if (pose && this.rod) {
      this.tip = this.atWork.show(pose, this.clock, this.rod, hero, facing, this.stage === 'waiting' || this.stage === 'bite');
      if (this.float.visible) this.drawLine(this.tip.x, this.tip.y, hero.depth + (facing === 'back' ? -0.04 : 0.01));
    } else if (tool) {
      this.scene.lookLike(this.toolImage, `${tool}-${facing}-hold`);
      this.toolImage.setPosition(hand.x, hand.y).setDepth(hero.depth + 0.02);
    }
  }

  /** How the player stands while the line is out, or null. */
  private pose(): SwingKind | null {
    if (this.stage === 'casting') return 'cast';
    if (this.stage === 'waiting') return 'wait';
    if (this.stage === 'bite') return 'pull';
    return this.stage === 'landing' && this.clock < LANDING ? 'land' : null;
  }

  private enter(stage: FishingStage): void {
    this.stage = stage;
    this.clock = 0;
    if (stage === 'waiting') {
      this.wait = Phaser.Math.FloatBetween(...WAIT);
      this.fish = null;
    }
    if (stage === 'bite') {
      this.fish = fishFor(this.rod ?? 'rod-wood');
      this.announced = false;
    }
    this.options.onStage(stage, null);
  }

  /** What happens in this moment of the stage. */
  private play(hero: Phaser.GameObjects.Sprite): void {
    const { goal, clock } = this;
    if (this.stage === 'casting') {
      const flown = (clock - SWING) / FLIGHT;
      if (flown < 0) return;
      if (flown >= 1) {
        this.scene.splash(goal.x, goal.y);
        this.showFloat('float', goal.x, goal.y);
        this.enter('waiting');
        return;
      }
      // The end of the rod follows the float a little.
      this.showFloat('float-air', Phaser.Math.Linear(this.tip.x, goal.x, flown), Phaser.Math.Linear(this.tip.y, goal.y, flown) - Math.sin(flown * Math.PI) * 34).setDepth(hero.depth + 40);
    } else if (this.stage === 'waiting') {
      this.showFish(clock - (this.wait - APPROACH));
      if (clock < this.wait) return;
      this.shadow.setVisible(false);
      this.scene.splash(goal.x, goal.y);
      this.showFloat('float-bite', goal.x, goal.y);
      this.enter('bite');
    } else if (this.stage === 'bite') {
      const jerk = Math.sin(clock * 9) * 3;
      this.float.setPosition(Math.round(goal.x + jerk), goal.y);
      this.mark.setVisible(clock < MARK).setPosition(hero.x, hero.y - 122).setDepth(hero.depth + 50);
      if (clock < MARK || this.announced) return;
      this.announced = true;
      this.options.onStage('bite', this.fish);
    } else if (this.stage === 'landing') {
      this.float.setVisible(false);
      if (!this.caught) {
        this.enter('ready');
        return;
      }
      const flown = Math.min(1, clock / LANDING);
      this.prize.setVisible(true).setDepth(hero.depth + 50);
      this.prize.setPosition(Math.round(Phaser.Math.Linear(goal.x, hero.x, flown)), Math.round(Phaser.Math.Linear(goal.y, hero.y - 138, flown) - Math.sin(flown * Math.PI) * 60));
      if (clock < LANDING + SHOW) return;
      this.prize.setVisible(false);
      this.enter('ready');
    }
  }

  private showFloat(name: string, x: number, y: number): Phaser.GameObjects.Sprite {
    if (name === 'float-air') this.float.anims.stop();
    this.float.setTexture('fishing', `${name}-0`).setDisplayOrigin(...this.scene.spriteInfo(name).foot).setPosition(Math.round(x), Math.round(y)).setDepth(-0.8).setVisible(true);
    if (name !== 'float-air') this.float.play(name);
    return this.float;
  }

  /** The shadow of the fish comes to the float. time: seconds since it was first seen. */
  private showFish(time: number): void {
    if (time < 0) return;
    const angle = this.goal.x * 0.7 + this.goal.y;
    const left = 1 - time / APPROACH;
    const [awayX, awayY] = [Math.cos(angle) * 84, Math.sin(angle) * 50];
    const name = this.scene.fishPicture(-awayX, -awayY);
    if (this.shadow.anims.getName() !== name) this.shadow.play(name).setDisplayOrigin(...this.scene.spriteInfo(name).foot);
    this.shadow.setPosition(Math.round(this.goal.x + awayX * left), Math.round(this.goal.y + awayY * left)).setAlpha(Math.min(0.75, time * 1.6)).setVisible(true);
  }

  /** The line hangs through while nothing pulls on it. */
  private drawLine(fromX: number, fromY: number, depth: number): void {
    const [toX, toY] = [this.float.x, this.float.y - (this.float.depth < 0 ? 15 : 17)];
    const steps = Math.max(1, Math.abs(toX - fromX), Math.abs(toY - fromY));
    const sag = this.stage === 'bite' ? 0 : Math.min(26, steps * 0.16);
    this.line.setDepth(depth).fillStyle(LINE, 0.9);
    let last = '';
    for (let step = 0; step <= steps; step += 1) {
      const along = step / steps;
      const [x, y] = [Math.round(fromX + (toX - fromX) * along), Math.round(fromY + (toY - fromY) * along + sag * 4 * along * (1 - along))];
      if (last !== `${x} ${y}`) this.line.fillRect(x, y, 1, 1);
      last = `${x} ${y}`;
    }
  }
}
