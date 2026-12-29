import type { Step } from '../../server/src/protocol';

/** Milliseconds between two messages about walking: as soon as something changes, and while everything stays the same. */
const [CHANGE, SAME] = [60, 700];
/** World pixels by which the others may be wrong about where the player is, and pixels per second about how fast. */
const [OFF, FASTER] = [14, 40];

/** Decides which steps the others need to hear about. In between they work out themselves where the player is. */
export class Steps {
  private sent: { step: Step; at: number } | null = null;

  /** Whether this step has to be sent. now: in milliseconds. */
  isNews(step: Step, now: number): boolean {
    const { sent } = this;
    if (sent && now - sent.at < CHANGE) return false;
    const isWalking = step.vx !== 0 || step.vy !== 0;
    if (sent && !this.isOther(sent, step, isWalking, now) && !(isWalking && now - sent.at > SAME)) return false;
    this.sent = { step, at: now };
    return true;
  }

  private isOther({ step: last, at }: { step: Step; at: number }, step: Step, isWalking: boolean, now: number): boolean {
    const seconds = (now - at) / 1000;
    return step.facing !== last.facing || isWalking !== (last.vx !== 0 || last.vy !== 0) || Math.hypot(step.vx - last.vx, step.vy - last.vy) > FASTER
      || Math.hypot(last.x + last.vx * seconds - step.x, last.y + last.vy * seconds - step.y) > OFF;
  }
}
