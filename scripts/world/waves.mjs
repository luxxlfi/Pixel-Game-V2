// Draws the moving light and the small waves that lie on still water. They repeat without a jump.
import { RIVER } from './ground.mjs';
import { Sprite, noise } from './kit.mjs';

const FRAMES = 12;
/** Distance between two waves on their way to the shore, and how far from the shore they begin. */
const [APART, REACH] = [26, 60];

/** ground: what paintGround returns. Gives the pictures and the place of their top left corner on the map. */
export function drawWaves({ width, height, water, surface }) {
  let [left, top, right, bottom] = [width, height, 0, 0];
  surface.forEach((wet, pixel) => {
    if (!wet) return;
    const [x, y] = [pixel % width, Math.floor(pixel / width)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  });
  const [first, second, patches] = [noise(71), noise(72), noise(73)];
  const frames = Array.from({ length: FRAMES }, (_, frame) => {
    const sprite = new Sprite(right - left + 1, bottom - top + 1);
    const time = frame / FRAMES;
    const [swayX, swayY] = [Math.cos(time * Math.PI * 2) * 0.26, Math.sin(time * Math.PI * 2) * 0.26];
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const pixel = y * width + x;
        const deep = water[pixel];
        if (!surface[pixel] || deep < 9) continue;
        const patch = patches(x / 46, y / 30);
        // Waves that roll to the shore and get stronger on their way.
        if (deep < REACH) {
          const phase = (deep / APART + time + patch * 0.5) % 1;
          if (phase < 0.085 && patches(x / 17 + 40, y / 17) > 0.36 + (deep / REACH) * 0.3) {
            sprite.set(x - left, y - top, deep < 24 ? RIVER[5] : RIVER[4]);
            continue;
          }
        }
        // A net of light, broken into patches.
        const net = Math.abs(first(x / 34 + swayX, y / 17 + swayY) + second(x / 27 - swayX, y / 14 - swayY) - 1);
        if (deep > 16 && patch > 0.42 && net < 0.035) sprite.set(x - left, y - top, patch > 0.62 && net < 0.02 ? RIVER[4] : RIVER[3]);
      }
    }
    return sprite;
  });
  return { frames, left, top };
}
