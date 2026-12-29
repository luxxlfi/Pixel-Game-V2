import Phaser from 'phaser';
import type { GoalSpot } from '../data/tutorial';
import { isInside } from './ground';
import type { Spot } from './path';
import { Villager } from './Villager';
import type { WorldScene } from './WorldScene';

/** Milliseconds until the cloud is large enough to hide Blue, and in which he is gone after he has left the map. */
const [HIDDEN, GONE] = [130, 260];
/** Seconds that he waves after he has turned up, and while he waits for the player. */
const [HELLO, HERE] = [1.7, 1.4];
/** World pixels per second: beside the player, and when he has to catch up. */
const [WALKS, RUNS] = [172, 260];
/** World pixels that he gets ahead with one round of the pictures of his walk, and how many pictures that are. */
const [ROUND, STEPS] = [86, 8];
/** How far behind him the player is when he waits, when he goes on, and when he comes back for them. */
const [WAITS, GOES_ON, FETCHES] = [250, 170, 520];
/** Seconds until he looks again where the player is. */
const LOOKS = 0.35;
/** Where he stands to talk to the player, who then still sees both of them. */
const BESIDE = { x: 56, y: 40 };

const farFrom = (one: Spot, other: Spot) => Math.hypot(one.x - other.x, one.y - other.y);

/**
 * stay: he stands where he is. come: he walks up to the player to tell something. lead: he walks ahead to the next goal and does not lose the player.
 * leave: he goes his own way.
 */
type Mode = 'stay' | 'come' | 'lead' | 'leave';

/** Blue, who shows new players around, and the arrow above the next goal. Only the first time he is suddenly there. After that he walks. */
export class Guide {
  readonly blue: Villager;
  readonly spot: Spot = { x: 0, y: 0 };
  goal: GoalSpot | null = null;
  isHere = false;
  isWalking = false;
  private readonly image: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly arrow: Phaser.GameObjects.Sprite;
  private clock = 0;
  private mode: Mode = 'stay';
  /** While he leads: he goes ahead, waits for the player, goes back for them, or is where he wanted to be. */
  private leads: 'ahead' | 'waits' | 'back' | 'there' = 'ahead';
  /** Where the goal wants him to be, and the free spot next to it. */
  private aim: { at: readonly [number, number]; spot: Spot } | null = null;
  /** Where he leaves the player for, and whether that is the end of the map. */
  private away: { spot: Spot; isExit: boolean } | null = null;
  /** The corners of his way, and the spot that it leads to. */
  private way: Spot[] = [];
  private target: Spot | null = null;
  private untilLook = 0;
  /** World pixels that he has walked. */
  private walked = 0;
  private view: 'front' | 'back' | 'left' | 'right' = 'front';

  /** onHere: he has walked up to the player and can start to talk. */
  constructor(private readonly scene: WorldScene, private readonly onHere: () => void) {
    this.image = scene.addSprite('blue-front', 0, 0).setVisible(false);
    this.shadow = scene.addShadow(24, 8).setVisible(false);
    this.arrow = scene.addSprite('goal-arrow', 0, 0).setDepth(1e5).setVisible(false);
    this.blue = new Villager(scene, 'blue', this.image);
  }

  /** Whether he is on his way to the goal and wants the player to follow. */
  get isLeading(): boolean {
    return this.isHere && this.mode === 'lead' && this.leads !== 'there';
  }

  /** He is on this map from the start. */
  place(spot: Spot): void {
    Object.assign(this.spot, spot);
    this.show(true);
  }

  /** He turns up in a cloud and waves, because the player does not know him yet. */
  appear(spot: Spot): void {
    Object.assign(this.spot, spot);
    this.scene.playOnce('poof', spot.x, spot.y).setDepth(spot.y + 0.5);
    this.scene.time.delayedCall(HIDDEN, () => {
      this.show(true);
      this.blue.wave(HELLO);
    });
  }

  stay(): void {
    this.turnTo('stay');
  }

  /** Something new comes next. He stops until he has told the player about it. */
  pause(): void {
    if (this.mode === 'lead') this.stay();
  }

  come(): void {
    if (this.mode !== 'come') this.turnTo('come');
  }

  lead(player: Spot): void {
    this.turnTo('lead');
    this.leads = this.isTooFar(player, WAITS) ? 'back' : 'ahead';
  }

  leave(spot: Spot, isExit: boolean): void {
    this.turnTo('leave');
    this.away = { spot, isExit };
  }

  update(seconds: number, player: Spot | null): void {
    this.clock += seconds;
    this.untilLook -= seconds;
    this.isWalking = false;
    if (this.isHere) {
      if (player) this.act(seconds, player);
      if (!this.isWalking) this.blue.update(seconds, player);
    }
    this.arrow.setVisible(this.goal !== null);
    if (!this.goal) return;
    const { indoors } = this.goal;
    const { at: [x, y], lift } = indoors && player && indoors.floor.some((box) => isInside(box, player.x, player.y)) ? indoors : this.goal;
    this.arrow.setPosition(Math.round(x), Math.round(y - lift + Math.sin(this.clock * 5) * 5));
  }

  private act(seconds: number, player: Spot): void {
    if (this.mode === 'come') {
      if (this.walk(() => this.besides(player), RUNS, seconds)) return;
      this.stay();
      this.onHere();
    } else if (this.mode === 'leave' && this.away) {
      const { spot, isExit } = this.away;
      if (this.walk(() => spot, WALKS, seconds)) return;
      this.stay();
      if (isExit) this.vanish();
    } else if (this.mode === 'lead' && this.goal) {
      this.guide(seconds, player);
    }
  }

  private guide(seconds: number, player: Spot): void {
    const at = this.placeAtGoal();
    if (this.aim?.at !== at) {
      this.aim = { at, spot: this.scene.freeSpot(...at, this.scene.roomAt(...at)) };
      if (this.leads !== 'back') this.keepOn('ahead');
    }
    const { spot } = this.aim;
    if (this.leads === 'ahead') {
      if (this.isTooFar(player, WAITS)) {
        this.keepOn('waits');
        this.blue.wave(HERE);
        // A player who knows the way does not have to wait for him.
      } else if (!this.walk(() => spot, farFrom(player, spot) < farFrom(this.spot, spot) ? RUNS : WALKS, seconds)) this.keepOn('there');
    } else if (this.leads === 'waits') {
      if (this.isTooFar(player, FETCHES)) this.keepOn('back');
      else if (!this.isTooFar(player, GOES_ON)) this.keepOn('ahead');
    } else if (this.leads === 'back' && !this.walk(() => this.besides(player), RUNS, seconds)) this.keepOn('ahead');
  }

  private keepOn(leads: Guide['leads']): void {
    this.leads = leads;
    this.target = null;
  }

  /** Beside the thing in the house as soon as the door is open, and in front of the door until then. */
  private placeAtGoal(): readonly [number, number] {
    const { indoors, blue } = this.goal!;
    return indoors && this.scene.isOpen(this.scene.roomAt(...indoors.blue)) ? indoors.blue : blue;
  }

  /** Whether the player is this far behind him. */
  private isTooFar(player: Spot, distance: number): boolean {
    const goal = this.aim?.spot;
    return farFrom(player, this.spot) > distance && !(goal && farFrom(player, goal) < farFrom(this.spot, goal));
  }

  /** The spot beside the player that is on his side. */
  private besides(player: Spot): Spot {
    return this.scene.freeSpot(player.x + (this.spot.x < player.x ? -BESIDE.x : BESIDE.x), player.y + BESIDE.y, this.scene.roomAt(player.x, player.y));
  }

  /** Goes on to a spot. false: he is there, or as close as he can get. */
  private walk(spotTo: () => Spot, pace: number, seconds: number): boolean {
    if (!this.target || this.untilLook <= 0) {
      this.untilLook = LOOKS;
      const target = spotTo();
      if (!this.target || farFrom(target, this.target) > 10) {
        this.target = target;
        this.way = this.scene.wayTo(this.spot, target);
      }
    }
    let left = pace * seconds;
    while (left > 0 && this.way.length) {
      const [next] = this.way;
      const [dx, dy] = [next.x - this.spot.x, next.y - this.spot.y];
      const far = Math.hypot(dx, dy);
      const part = far > left ? left / far : 1;
      this.scene.openDoorAt(this.spot.x + dx * part, this.spot.y + dy * part);
      if (far > 1) this.look(dx, dy);
      this.spot.x += dx * part;
      this.spot.y += dy * part;
      this.walked += far * part;
      left -= far;
      if (part === 1) this.way.shift();
    }
    this.isWalking = this.way.length > 0;
    if (this.isWalking) {
      const name = `blue-walk-${this.view}`;
      this.image.setFrame(`${name}-${Math.floor((this.walked / ROUND) * STEPS) % STEPS}`).setDisplayOrigin(...this.scene.spriteInfo(name).foot);
    }
    this.move();
    return this.isWalking;
  }

  /** Looks the way he goes. On a slanting way he does not turn all the time. */
  private look(dx: number, dy: number): void {
    const wide = this.view === 'left' || this.view === 'right' ? 0.75 : 1.3;
    if (Math.abs(dx) > Math.abs(dy) * wide) this.view = dx < 0 ? 'left' : 'right';
    else this.view = dy < 0 ? 'back' : 'front';
  }

  private turnTo(mode: Mode): void {
    this.mode = mode;
    this.aim = null;
    this.target = null;
    this.way = [];
  }

  private vanish(): void {
    this.isHere = false;
    this.scene.tweens.add({ targets: [this.image, this.shadow], alpha: 0, duration: GONE, onComplete: () => this.show(false) });
  }

  private show(visible: boolean): void {
    this.isHere = visible;
    for (const part of [this.image, this.shadow]) part.setVisible(visible).setAlpha(1);
    this.move();
  }

  private move(): void {
    const { x, y } = this.spot;
    const top = Math.round(y) - Math.round(this.scene.heightOfBridge(x, y));
    this.image.setPosition(Math.round(x), top).setDepth(y);
    this.shadow.setPosition(Math.round(x) + 4, top - 2).setDepth(y - 0.1);
  }
}
