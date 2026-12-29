/** What the tutorial adds to the world: the cloud in which Blue comes and goes, and the arrow above the next goal. Run: node scripts/world/guide.mjs */
import { saveGroup } from './atlas.mjs';
import { random, Sprite } from './kit.mjs';

const CLOUD = ['#5f7fd8', '#8fb0f5', '#c3d6ff', '#f2f6ff'];
/** The cloud bursts out from the middle of the body, breaks up into puffs, and rises. */
function poof(picture) {
  const sprite = new Sprite(140, 160);
  const next = random(31);
  const time = (picture + 0.5) / 7;
  for (let index = 0; index < 13; index += 1) {
    const [angle, reach, size] = [(index / 13) * Math.PI * 2 + next() * 0.5, 26 + next() * 26, 13 + next() * 9];
    const away = reach * (1 - (1 - time) ** 3);
    const radius = size * (time < 0.3 ? 0.7 + time * 1.6 : 1.25 * (1 - time) ** 0.8 + 0.06);
    const [x, y] = [70 + Math.cos(angle) * away, 88 + Math.sin(angle) * away * 1.25 - time * 14];
    if (radius < 1.2) continue;
    sprite.ellipse(x, y, radius, radius, (px, py, u, v) => CLOUD[Math.max(0, Math.min(3, Math.floor((1.9 - u - v * 1.4 - time * 0.9) * 1.25)))]);
  }
  // Sparks that fly further than the cloud.
  for (let index = 0; index < 8; index += 1) {
    const angle = (index / 8) * Math.PI * 2 + 0.3;
    const away = 30 + time * 34;
    const [x, y, long] = [Math.round(70 + Math.cos(angle) * away), Math.round(86 + Math.sin(angle) * away * 1.1), picture < 2 ? 3 : picture < 5 ? 2 : 1];
    if (picture === 6 && index % 2) continue;
    sprite.rect(x - long, y, long * 2 + 1, 1, '#fff7c9');
    sprite.rect(x, y - long, 1, long * 2 + 1, '#fff7c9');
  }
  return sprite;
}

const [LINE, GOLD] = ['#3a2010', ['#d8871c', '#f5b52e', '#ffd95c', '#fff0ad']];
/** Points down at what to do next. */
function arrow() {
  const sprite = new Sprite(30, 34);
  const inside = (x, y) => (y >= 2 && y < 16 ? x >= 9 && x < 21 : y >= 16 && y < 30 ? Math.abs(x - 14.5) < (30 - y) * 0.95 : false);
  for (let y = 0; y < 34; y += 1) {
    for (let x = 0; x < 30; x += 1) {
      if (inside(x, y)) sprite.set(x, y, GOLD[!inside(x - 2, y) ? 3 : !inside(x + 2, y) || !inside(x, y + 2) ? 0 : x < 15 ? 2 : 1]);
      else if ([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [2, 0], [-2, 0], [0, 2]].some(([u, v]) => inside(x + u, y + v))) sprite.set(x, y, LINE);
    }
  }
  return sprite;
}

saveGroup('guide', [
  { name: 'poof', frames: Array.from({ length: 7 }, (_, picture) => poof(picture)), foot: [70, 150], rate: 16 },
  { name: 'goal-arrow', sprite: arrow(), foot: [15, 32] },
]);
