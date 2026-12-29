import { expect, test } from '@playwright/test';
import type { Step } from '../../server/src/protocol';
import { Crowd } from '../../src/game/Crowd';
import { Steps } from '../../src/online/steps';

/** A world with nothing in it: only the places of the pictures count here. */
function emptyWorld() {
  const picture = () => ({ x: 0, y: 0, visible: false, setVisible() { return this; }, setAlpha() { return this; }, setTexture() { return this; }, setDisplayOrigin() { return this; }, setDepth() { return this; }, setPosition() { return this; }, destroy() {} });
  const scene = { add: { sprite: picture }, addShadow: picture, heightOfBridge: () => 0, cameras: { main: { worldView: { x: 0, y: 0, right: 9999, bottom: 9999 } } } };
  const outfits = { wear: () => ({ texture: 'x', tall: 118, drawn: new Set(['front-0', 'right-0', 'back-0', 'left-0']) }), takeOff() {} };
  return new Crowd(scene as never, outfits as never, [125, 143]);
}

const SPEED = 172;
const FRAME = 1000 / 60;
/** Seconds, and the way that somebody goes in them. */
const WALK: [number, number, number][] = [[1.5, 1, 0], [0.4, 0, 0], [0.9, 0, 1], [0.12, 1, 1], [0.8, 1, 0], [0.05, 0, 0], [1.2, -1, 1], [0.3, -1, 0], [2.5, 0, -1], [0.15, 0, 0], [0.1, 1, 0], [1.5, 0, 0]];

for (const [name, delay, wobble] of [['a good', 40, 10], ['a slow', 180, 60], ['a bad', 250, 220]] as const) {
  test(`somebody walks the same way in the other game, over ${name} connection`, () => {
    const crowd = emptyWorld();
    const steps = new Steps();
    const place = { x: 1000, y: 1000 };
    crowd.add({ id: 'a', who: '', name: 'Sari', level: 1, look: {} as never, ...place, vx: 0, vy: 0, facing: 'front' });
    let [now, seed, facing] = [0, 7, 'front' as Step['facing']];
    const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const onTheWay: { step: Step; at: number }[] = [];
    let before = { ...place };
    let [longest, sent] = [0, 0];
    for (const [seconds, right, down] of [...WALK, [1.5, 0, 0] as const]) {
      for (let end = now + seconds * 1000; now < end; now += FRAME) {
        const pace = right || down ? SPEED / Math.hypot(right, down) : 0;
        place.x += (right * pace * FRAME) / 1000;
        place.y += (down * pace * FRAME) / 1000;
        if (right || down) facing = right > 0 ? 'right' : right < 0 ? 'left' : down < 0 ? 'back' : 'front';
        const step: Step = { x: Math.round(place.x), y: Math.round(place.y), vx: Math.round(right * pace), vy: Math.round(down * pace), facing };
        if (steps.isNews(step, now)) {
          sent += 1;
          // Messages keep their order: one that is late holds up the next ones.
          onTheWay.push({ step, at: Math.max(now + delay + chance() * wobble, onTheWay.at(-1)?.at ?? 0) });
        }
        while (onTheWay.length && onTheWay[0].at <= now) crowd.hear('a', onTheWay.shift()!.step);
        crowd.update(FRAME / 1000);
        const [[, x, y]] = crowd.places;
        longest = Math.max(longest, Math.hypot(x - before.x, y - before.y));
        before = { x, y };
      }
    }
    expect(Math.hypot(before.x - place.x, before.y - place.y), 'they end up in the same spot').toBeLessThan(2);
    // 2.9 pixels are one picture of a walk.
    expect(longest, 'nobody jumps').toBeLessThan(9);
    expect(sent / (now / 1000), 'messages per second').toBeLessThan(4);
  });
}
