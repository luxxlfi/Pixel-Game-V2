import type { WorkPose } from '../data/swings';
import type { Direction } from '../types/character';
import { bendBody, dim, pixelsOf, type BodyShape, type CharacterLayers, type Picture } from './walkFrames';

/** The arm of a dressed character from the shoulder to the fist: the colours across it, and half of its width. */
interface Arm {
  rows: Uint32Array[];
  halves: number[];
  line: number;
}

/** A character whose arms can be moved. The pictures of the body have no arms. */
export interface Puppet {
  trunks: Record<Direction, CharacterLayers>;
  arm: Arm;
  shape: BodyShape;
}

/** Heights above the feet in the large pictures, three pixels of which are one in the world: where the arm begins, where the sleeve is one with the shirt, and where the fist ends. */
const [ARM_TOP, ARMPIT, ARM_END] = [186, 168, 103];
/** Below this, clothes can show between the fingers. */
const FIST = 107;
/** The middle of the shoulder: its height, and how far it is from the middle of the body when seen from the front and from the side. */
const [SHOULDER_Y, SHOULDER_WIDE, SHOULDER_AHEAD] = [178, 30, 6];
/** Lengths of the upper arm, and of the lower one up to the middle of the fist. */
const [UPPER, LOWER] = [33, 37];
/** Where the fist of an arm is that hangs down, in pixels of the world from the spot between the feet. */
const HANGS = [15.5, 37];
/** Colours across an arm. */
const ACROSS = 9;
/** Thickness of the dark line around the artwork. */
const LINE = 3;

const alpha = (color: number) => color >>> 24;
const isDark = (color: number) => (color & 0xff) + ((color >>> 8) & 0xff) + ((color >>> 16) & 0xff) < 92;

/** One row of an arm that hangs beside the body, in pixels from the middle: the outer end of its line, and the first and the last pixel inside. */
interface ArmRow {
  edge: number;
  first: number;
  last: number;
  /** A line parts it from the body. */
  parted: boolean;
}

/** The arm on one side of the front or the back, from the shoulder down to the end of the fist. side: -1 is the left one in the picture. */
function findArm(pixels: Uint32Array, width: number, side: number, { feetY, stretch }: BodyShape): Map<number, ArmRow> {
  const rows = new Map<number, ArmRow>();
  let before: ArmRow | null = null;
  for (let y = Math.round(feetY - ARM_TOP * stretch); y < feetY - 96 * stretch; y += 1) {
    const above = (feetY - y) / stretch;
    const colorAt = (away: number) => pixels[y * width + Math.floor(width / 2 + side * away)];
    let edge = 72;
    while (edge > 18 && alpha(colorAt(edge)) < 128) edge -= 1;
    // Below the fist there are only clothes.
    if (before && above < 116 && edge < before.edge - 5) break;
    let first = edge;
    while (first > edge - 5 && isDark(colorAt(first))) first -= 1;
    const least = above > ARMPIT ? 28 : above > 128 ? 21 : 33;
    let last = first;
    while (last - 1 > least && last > first - 26 && !isDark(colorAt(last - 1)) && alpha(colorAt(last - 1)) > 127) last -= 1;
    // A seam or a bracelet is dark all the way across: the arm goes on as above it.
    if (before && first - last < 12) [first, last] = [edge - 3, Math.min(edge - 4, before.last)];
    const row: ArmRow = { edge, first, last, parted: above <= ARMPIT && (last - 1 > least || rows.get(y - 1)?.parted === true) };
    rows.set(y, row);
    before = row;
  }
  return rows;
}

/** Takes the colours of an arm from the picture of the front. */
function takeArm({ body }: CharacterLayers, shape: BodyShape): Arm {
  const { width } = body;
  const pixels = pixelsOf(body);
  const found = [...findArm(pixels, width, -1, shape)].filter(([y]) => y < shape.feetY - FIST * shape.stretch);
  const colorAt = (y: number, away: number) => pixels[y * width + Math.floor(width / 2 - away)];
  const [middle] = found[Math.floor(found.length / 2)];
  const line = colorAt(middle, found[Math.floor(found.length / 2)][1].edge);
  const widths = found.map(([, { first, last }]) => Math.max(14, Math.min(24, first - last)));
  const rows = found.map(([y, { first }], index) => Uint32Array.from({ length: ACROSS }, (_, across) => {
    const color = colorAt(y, Math.round(first - (across / (ACROSS - 1)) * (widths[index] - 1)));
    return alpha(color) > 127 ? color : line;
  }));
  const halves = widths.map((_, index) => {
    const near = widths.slice(Math.max(0, index - 3), index + 4).sort((one, other) => one - other);
    return near[Math.floor(near.length / 2)] / 2;
  });
  return { rows, halves, line };
}

/** The most common colour around a row, apart from lines and from what is between left and right. */
function commonColor(pixels: Uint32Array, width: number, row: number, [left, right]: [number, number]): number | null {
  const counts = new Map<number, number>();
  let best: number | null = null;
  for (let y = row - 4; y <= row + 4; y += 1) {
    for (let x = 100; x < width - 100; x += 1) {
      if (x >= left && x <= right) continue;
      const color = pixels[y * width + x];
      if (alpha(color) < 128 || isDark(color)) continue;
      const count = (counts.get(color) ?? 0) + 1;
      counts.set(color, count);
      if (best === null || count > counts.get(best)!) best = color;
    }
  }
  return best;
}

/** The body without its arms. Seen from the side, there are clothes where the arm was. */
function withoutArms({ behind, body, head }: CharacterLayers, direction: Direction, shape: BodyShape, line: number): CharacterLayers {
  const { feetY, stretch } = shape;
  const { width, height } = body;
  const trunk: Picture = { width, height, data: new Uint8ClampedArray(body.data) };
  const [from, to] = [pixelsOf(body), pixelsOf(trunk)];
  const center = width / 2;
  if (direction === 'left' || direction === 'right') {
    for (let y = Math.round(feetY - ARM_TOP * stretch); y <= Math.round(feetY - (ARM_END - 4) * stretch); y += 1) {
      const above = (feetY - y) / stretch;
      const down = Math.max(0, Math.min(1, (150 - above) / 45));
      const ends = [-7 + 7 * down, 22 + 8 * down].map((x) => Math.round(direction === 'right' ? center + x : center - x));
      const [left, right] = [Math.min(...ends), Math.max(...ends)];
      const color = commonColor(from, width, y, [left, right]);
      if (color === null) continue;
      for (let x = left; x <= right; x += 1) if (alpha(from[y * width + x]) > 127) to[y * width + x] = color;
    }
    return { behind, body: trunk, head };
  }
  for (const side of [-1, 1]) {
    for (const [y, { edge, last, parted }] of findArm(from, width, side, shape)) {
      const at = (away: number) => y * width + Math.floor(center + side * away);
      // The line between the arm and the body stays with the body.
      let keep = last - 1;
      let next = keep;
      while (next > keep - 5 && isDark(from[at(next)])) next -= 1;
      if (alpha(from[at(next)]) < 128) keep = next;
      for (let away = edge + 1; away > keep; away -= 1) to[at(away)] = 0;
      if (!parted || next === keep) for (let away = keep; away > keep - LINE; away -= 1) if (alpha(to[at(away)]) > 127) to[at(away)] = line;
    }
  }
  return { behind, body: trunk, head };
}

export function makePuppet(layers: Record<Direction, CharacterLayers>, shape: BodyShape): Puppet {
  const arm = takeArm(layers.front, shape);
  const trunkOf = (direction: Direction) => withoutArms(layers[direction], direction, shape, arm.line);
  return { arm, shape, trunks: { front: trunkOf('front'), right: trunkOf('right'), back: trunkOf('back'), left: trunkOf('left') } };
}

/** People of another height hold their tools this much higher, in pixels of the world. */
export const liftOf = (stretch: number) => (SHOULDER_Y / 3) * (stretch - 1);

/** Draws an arm from the shoulder to the hand. outward: to which side the elbow gives way, apart from down. */
function drawArm(picture: Picture, { rows, halves, line }: Arm, [fromX, fromY]: [number, number], [handX, handY]: [number, number], stretch: number, outward: number, far: boolean): void {
  const pixels = pixelsOf(picture);
  const { width, height } = picture;
  const away = Math.max(1, Math.hypot(handX - fromX, handY - fromY));
  // A little further than its length, the arm gets longer.
  const scale = Math.max(stretch, away / (UPPER + LOWER - 1));
  const [upper, lower] = [UPPER * scale, LOWER * scale];
  const along = (upper ** 2 - lower ** 2 + away ** 2) / (2 * away);
  const beside = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const [dx, dy] = [(handX - fromX) / away, (handY - fromY) / away];
  const elbows = [1, -1].map((side): [number, number] => [fromX + dx * along - dy * beside * side, fromY + dy * along + dx * beside * side]);
  const goodness = ([x, y]: [number, number]) => y + outward * x;
  const elbow = goodness(elbows[0]) > goodness(elbows[1]) ? elbows[0] : elbows[1];
  const [elbowX, elbowY] = elbow;
  const [upX, upY, downX, downY] = [(elbowX - fromX) / upper, (elbowY - fromY) / upper, (handX - elbowX) / lower, (handY - elbowY) / lower];
  const reach = 18;
  const xs = [fromX, elbowX, handX];
  const ys = [fromY, elbowY, handY];
  const [left, right, bottom] = [Math.max(0, Math.floor(Math.min(...xs) - reach)), Math.min(width, Math.max(...xs) + reach), Math.min(height, Math.max(...ys) + reach)];
  for (let y = Math.max(0, Math.floor(Math.min(...ys) - reach)); y < bottom; y += 1) {
    for (let x = left; x < right; x += 1) {
      const [toX, toY, onX, onY] = [x + 0.5 - fromX, y + 0.5 - fromY, x + 0.5 - elbowX, y + 0.5 - elbowY];
      const high = Math.max(0, Math.min(upper, toX * upX + toY * upY));
      const low = Math.max(0, Math.min(lower, onX * downX + onY * downY));
      const [highFar, lowFar] = [Math.hypot(toX - upX * high, toY - upY * high), Math.hypot(onX - downX * low, onY - downY * low)];
      const isLow = lowFar <= highFar;
      const nearest = isLow ? lowFar : highFar;
      const place = isLow ? upper + low : high;
      const side = (isLow ? onY * downX - onX * downY : toY * upX - toX * upY) < 0 ? -nearest : nearest;
      const row = Math.min(rows.length - 1, Math.floor((place / (upper + lower)) * rows.length));
      const half = halves[row];
      if (nearest > half + LINE) continue;
      const color = nearest > half ? line : rows[row][Math.round((side / half + 1) * 0.5 * (ACROSS - 1))];
      pixels[y * width + x] = far ? dim(color) : color;
    }
  }
}

/** Lays a picture over another one of the same size. */
function lay(picture: Picture, over: Picture): void {
  const [to, from] = [pixelsOf(picture), pixelsOf(over)];
  for (let index = 0; index < from.length; index += 1) if (alpha(from[index]) > 127) to[index] = from[index];
}

/** The body at work, and the arms in front of the tool. An arm behind the body is part of its picture. */
export function drawWork({ trunks, arm, shape }: Puppet, direction: Direction, { hand, angle, second, lean, sink, stance }: WorkPose): { body: Picture; arms: Picture } {
  const { feetY, stretch } = shape;
  const sideways = direction === 'left' || direction === 'right';
  const ahead = direction === 'left' ? -1 : 1;
  const { width, height } = trunks[direction].body;
  const empty = (): Picture => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
  const foot = (way: number) => (sideways ? { drop: 0, ahead: stance * 3 * way, knee: 0 } : { drop: (stance * way * 3) / 2, ahead: 0, knee: 0 });
  const bent = bendBody(trunks[direction], direction, { bob: -Math.round(sink * 3), lean: lean * 3 * ahead, legs: [foot(1), foot(-1)], arms: 0 }, shape);
  const [body, arms] = [empty(), empty()];
  const spot = (x: number, y: number): [number, number] => [width / 2 + x * 3 * ahead, feetY - y * 3];
  const [handX, handY] = [hand[0], hand[1] + liftOf(stretch)];
  const turn = (angle * Math.PI) / 180;
  const secondSpot = second === null ? null : spot(handX + Math.cos(turn) * second, handY + Math.sin(turn) * second);
  const shoulder = (x: number): [number, number] => { const [left, top] = spot(x / 3 + lean, 0); return [left, top - SHOULDER_Y * stretch + sink * 3]; };
  const first = spot(handX, handY);
  if (sideways) {
    if (secondSpot) drawArm(body, arm, shoulder(SHOULDER_AHEAD + 4), secondSpot, stretch, 0, true);
    lay(body, bent);
    drawArm(arms, arm, shoulder(SHOULDER_AHEAD), first, stretch, 0, false);
    return { body, arms };
  }
  // From the front, the tool is held by the left hand in the picture, from behind by the right one.
  const own = direction === 'front' ? -1 : 1;
  const layer = direction === 'front' ? arms : body;
  if (secondSpot) {
    // The arms do not cross.
    const [left, right] = first[0] <= secondSpot[0] ? [first, secondSpot] : [secondSpot, first];
    drawArm(layer, arm, shoulder(SHOULDER_WIDE), right, stretch, 0.8, false);
    drawArm(layer, arm, shoulder(-SHOULDER_WIDE), left, stretch, -0.8, false);
  } else {
    drawArm(layer, arm, shoulder(own * SHOULDER_WIDE), first, stretch, own * 0.8, false);
    // The other one hangs beside the body.
    drawArm(layer, arm, shoulder(-own * SHOULDER_WIDE), spot(lean / 2 - own * HANGS[0], HANGS[1] * stretch - sink), stretch, -own * 0.8, false);
  }
  lay(body, bent);
  return { body, arms };
}
