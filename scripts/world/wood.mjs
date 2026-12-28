/** Logs, boards, planks, stones and windows: what houses are made of, inside and outside. */
import { Sprite, noise, ramps, random, tone } from './kit.mjs';

export const LOG_END = ['#4a2a2b', '#6b4037', '#825240', '#9a674c', '#b3805d', '#c99a72'];
export const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
export const fraction = (value) => value - Math.floor(value);

/** Paint of a round log that lies from left to right. shade(x, y) makes parts darker, for example below a roof. */
export function lyingLog(top, height, { ramp = ramps.log, seed = 1, shade = () => 0 } = {}) {
  const [grain, blotch] = [noise(seed), noise(seed + 50)];
  return (x, y) => {
    const v = (y + 0.5 - top) / height;
    if (v > 0.95) return ramp[0];
    let light = v < 0.08 ? 0.5 : v < 0.24 ? 0.92 : 0.8 - Math.max(0, v - 0.34) * 0.96;
    const line = grain(x / 26, v * 13);
    if (line > 0.7) light -= 0.17;
    else if (line < 0.24) light += 0.1;
    light += (blotch(x / 40, v * 2) - 0.5) * 0.14;
    return tone(ramp, clamp(light - shade(x, y), 0.02));
  };
}

/** The sawn end of a log, with rings and a crack. */
export function logEnd(sprite, x, y, radius, { ramp = LOG_END, seed = 1, shade = 0 } = {}) {
  const wobble = noise(seed);
  const crack = random(seed)() * 6.28;
  sprite.ellipse(x, y, radius, radius * 0.98, (px, py, u, v) => {
    const reach = Math.hypot(u, v);
    const facing = (-u - v) * 0.7;
    if (reach > 0.9) return ramps.log[0];
    if (reach > 0.72) return tone(ramps.log, clamp(0.55 + facing * 0.42 - shade));
    const turn = Math.atan2(v, u);
    const ring = fraction(reach * 3.1 + wobble(Math.cos(turn) * 2 + 5, Math.sin(turn) * 2 + 5) * 0.8);
    const split = Math.abs(Math.atan2(Math.sin(turn - crack), Math.cos(turn - crack))) * reach * radius < 0.8 && reach > 0.12;
    return tone(ramp, clamp(0.6 + facing * 0.2 - (ring < 0.32 ? 0.2 : 0) - (split ? 0.32 : 0) - shade, 0.02));
  });
}

/** A straight beam from one point to another. Its ends are cut upright, like the boards along the edge of a roof. */
export function board(sprite, [x1, y1], [x2, y2], thickness, { ramp = ramps.beam, seed = 1, base = 0.62 } = {}) {
  const grain = noise(seed);
  const half = thickness / 2;
  sprite.polygon([[x1, y1 - half], [x2, y2 - half], [x2, y2 + half], [x1, y1 + half]], (x, y) => {
    const along = (x + 0.5 - x1) / (x2 - x1);
    const v = (y + 0.5 - (y1 + (y2 - y1) * along - half)) / thickness;
    const toEnd = Math.min(along, 1 - along) * Math.abs(x2 - x1);
    if (toEnd < 1 || v < 1.2 / thickness || v > 1 - 1.4 / thickness) return ramp[0];
    const line = grain(x / 17, v * 7);
    return tone(ramp, clamp(base + 0.24 - v * 0.52 - (line > 0.66 ? 0.17 : 0) + (line < 0.25 ? 0.09 : 0), 0.17));
  });
}

/** A shadow that falls on wood: one or more steps darker in the same ramp. */
export function darken(sprite, left, top, width, height, ramp, steps = 1) {
  sprite.rect(left, top, width, height, (x, y) => {
    const step = ramp.indexOf(sprite.get(x, y));
    return step < 0 ? null : ramp[Math.max(0, step - steps)];
  });
}

/** Upright planks side by side. */
export function planks(sprite, left, top, width, height, count, { ramp = ramps.plank, seed = 1, base = 0.66 } = {}) {
  const grain = noise(seed);
  const next = random(seed);
  const shades = Array.from({ length: count }, () => (next() - 0.5) * 0.16);
  sprite.rect(left, top, width, height, (x, y, u) => {
    const place = u * count;
    const index = Math.min(count - 1, Math.floor(place));
    const across = (place - index) * (width / count);
    if (across < 1 && index) return ramp[0];
    const line = grain(x * 0.8 + index * 9, y / 15);
    const edge = across < 2.4 ? 0.14 : across > width / count - 1.4 ? -0.16 : 0;
    return tone(ramp, clamp(base + shades[index] + edge - (line > 0.68 ? 0.17 : 0) + (line < 0.22 ? 0.08 : 0), 0.17));
  });
}

/** Courses of stones. */
export function masonry(seed, height = 15, length = 24) {
  const next = random(seed);
  const shades = Array.from({ length: 97 }, () => (next() - 0.5) * 0.3);
  const rough = noise(seed);
  return (x, y, shade = 0) => {
    const row = Math.floor(y / height);
    const place = (x + (row % 2) * length * 0.5 + (row % 3) * 5) / length;
    const stone = Math.floor(place);
    const [across, down] = [(place - stone) * length, y - row * height];
    if (across < 1.2 || down < 1.2) return ramps.stone[0];
    const corner = (across < 2.6 || across > length - 1.6) && (down < 2.6 || down > height - 1.6);
    if (corner) return ramps.stone[0];
    let light = 0.56 + shades[Math.abs(row * 13 + stone * 7) % 97] - down * 0.011;
    if (down < 3.2 || across < 3) light += 0.16;
    if (down > height - 2.5) light -= 0.14;
    if (rough(x / 4, y / 3) > 0.72) light -= 0.12;
    return tone(ramps.stone, clamp(light - shade, 0.17));
  };
}

/** Glass between orange boards. half makes it a half circle. */
export function window(sprite, left, top, width, height) {
  const [frame, glass] = [ramps.beam, ramps.glass];
  const pane = (x, y) => tone(glass, (x - left) + (y - top) * 0.6 < width * 0.62 ? 0.66 : (x - left) + (y - top) * 0.6 < width * 0.8 ? 0.8 : 0.42);
  sprite.rect(left - 1, top - 1, width + 2, height + 2, ramps.log[0]);
  sprite.rect(left, top, width, height, (x, y, u) => tone(frame, 0.72 - u * 0.24));
  sprite.rect(left + 5, top + 6, width - 10, height - 11, glass[0]);
  sprite.rect(left + 6, top + 7, width - 12, height - 13, pane);
  sprite.rect(left + 6, top + 7, width - 12, 2, glass[1]);
  const middle = left + width / 2;
  sprite.rect(middle - 2, top + 5, 4, height - 10, (x) => frame[x < middle ? 4 : 2]);
  sprite.rect(left + 5, top + height * 0.36, width - 10, 4, (x, y, u, v) => frame[v < 0.5 ? 4 : 2]);
  // The lintel and the sill stick out a little.
  for (const [y, tall] of [[top - 4, 8], [top + height - 3, 8]]) {
    sprite.rect(left - 5, y - 1, width + 10, tall + 2, ramps.log[0]);
    sprite.rect(left - 4, y, width + 8, tall, (x, py, u, v) => tone(frame, v < 0.3 ? 0.88 : v < 0.7 ? 0.64 : 0.4));
  }
}
