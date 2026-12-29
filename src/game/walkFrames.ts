import type { Direction } from '../types/character';

export interface Picture {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
}

/** A standing character in pictures of the same size: what hangs behind it, the body in its clothes, and the head with hair and hat. */
export interface CharacterLayers {
  behind: Picture;
  body: Picture;
  head: Picture;
}

export interface BodyShape {
  feetY: number;
  /** Height of the body below the neck, compared to the medium one. */
  stretch: number;
}

/** Steps in one walk cycle, which is one step with each leg. */
export const WALK_FRAMES = 8;
/** Where a body of medium height bends, in pixels above the feet. thigh: just below the hands, where the legs part in a side view. */
const BENDS = { shoulder: 190, elbow: 152, hip: 124, hand: 104, thigh: 96, ankle: 33 };

export interface Leg {
  /** Pixels that the foot moves down. Less than 0 lifts it. */
  drop: number;
  /** Seen from the side: pixels that the foot moves ahead, and that the knee bends ahead. */
  ahead: number;
  knee: number;
}

export interface Pose {
  /** Pixels that everything above the legs moves up. */
  bob: number;
  /** Pixels that the shoulders and the head move to the right. The hips stay. */
  lean: number;
  /** The left and the right one in the picture, or the near and the far one when seen from the side. */
  legs: [Leg, Leg];
  /** How far the arms swing, from -1 to 1. They move against the legs. */
  arms: number;
}

/** step: a step of the walk, or null to stand. breath: pixels that a standing body sinks while breathing out. */
function poseFor(direction: Direction, step: number | null, breath: number): Pose {
  if (step === null) {
    const still = { drop: 0, ahead: 0, knee: 0 };
    return { bob: -breath, lean: 0, legs: [still, still], arms: 0 };
  }
  const turn = (step / WALK_FRAMES) * Math.PI * 2;
  const legAt = (angle: number): Leg => {
    const lifted = Math.max(0, -Math.sin(angle));
    if (direction === 'left' || direction === 'right') {
      return { drop: -20 * lifted - 5 * Math.max(0, -Math.cos(angle)), ahead: 34 * Math.cos(angle), knee: 11 * lifted };
    }
    // From the front, a foot that comes closer is lower in the picture. From behind it is higher.
    return { drop: 7 * Math.cos(angle) * (direction === 'front' ? 1 : -1) - 19 * lifted, ahead: 0, knee: 0 };
  };
  return { bob: Math.round(7 * Math.abs(Math.sin(turn)) - 2), lean: 0, legs: [legAt(turn), legAt(turn + Math.PI)], arms: Math.cos(turn) };
}

/** Where the hand is that holds things, in pixels of the shrunken pictures from the spot between the feet. In a side view that is the near hand. */
export function handAt(direction: Direction, step: number | null, stretch: number, breath = 0): { x: number; y: number } {
  const { bob, arms } = poseFor(direction, step, breath);
  const sideways = direction === 'left' || direction === 'right';
  const side = direction === 'front' || direction === 'left' ? -1 : 1;
  return {
    x: Math.round(sideways ? side * (6 - 1.8 * arms) : side * 15),
    y: Math.round(-37 * stretch - bob / 3 - (sideways ? 0 : 2.3 * arms)),
  };
}

export const pixelsOf = ({ data }: Picture) => new Uint32Array(data.buffer, data.byteOffset, data.length / 4);
/** 0 up to from, 1 at to and beyond. */
const rise = (value: number, from: number, to: number) => Math.max(0, Math.min(1, (value - from) / (to - from)));
/** Three quarters of the brightness, for the arm and the leg on the far side. */
export const dim = (color: number) => (((color & 0xfefefe) >>> 1) + ((color & 0xfcfcfc) >>> 2)) | 0xff000000;

/** The first column with something in it, and the one after the last. */
function columnsOf(pictures: Uint32Array[], width: number): [number, number] {
  let left = width;
  let right = 0;
  for (const pixels of pictures) {
    for (let start = 0; start < pixels.length; start += width) {
      for (let x = 0; x < left; x += 1) if (pixels[start + x] >>> 24 > 127) left = x;
      for (let x = width - 1; x >= right; x -= 1) if (pixels[start + x] >>> 24 > 127) right = x + 1;
    }
  }
  return [left, right];
}
/** The columns of a character stay the same in all of its steps. */
const columnsOfLayers = new WeakMap<CharacterLayers, [number, number]>();

/** Draws one step of a walk. step and breath: as in poseFor. */
export function drawPose(layers: CharacterLayers, direction: Direction, step: number | null, shape: BodyShape, breath = 0): Picture {
  return bendBody(layers, direction, poseFor(direction, step, breath), shape);
}

/** The first row of a picture with something in it. */
export function topOf({ data, width, height }: Pick<Picture, 'width' | 'height'> & { data: Uint8ClampedArray }): number {
  for (let index = 3; index < data.length; index += 4) if (data[index] > 127) return Math.floor(index / 4 / width);
  return height;
}

/** The pictures of somebody from one side: standing, breathing out, and the steps of the walk. */
export const WALK_COLUMNS = 2 + WALK_FRAMES;

/** One of these pictures, in the size of the world. */
export const drawColumn = (layers: CharacterLayers, direction: Direction, column: number, shape: BodyShape): Picture => shrink(drawPose(layers, direction, column < 2 ? null : column - 2, shape, column === 1 ? 3 : 0));

/** Bends the pictures of the standing character into a pose. */
export function bendBody(layers: CharacterLayers, direction: Direction, { bob, lean, legs, arms }: Pose, { feetY, stretch }: BodyShape): Picture {
  const { width, height } = layers.body;
  const [behind, body, head] = [pixelsOf(layers.behind), pixelsOf(layers.body), pixelsOf(layers.head)];
  const result: Picture = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const pixels = pixelsOf(result);
  const at = (bend: keyof typeof BENDS) => feetY - BENDS[bend] * stretch;
  const [shoulder, elbow, hip, hand, thigh, ankle] = [at('shoulder'), at('elbow'), at('hip'), at('hand'), at('thigh'), at('ankle')];
  const centerX = width / 2;

  const known = columnsOfLayers.get(layers) ?? columnsOf([behind, body, head], width);
  columnsOfLayers.set(layers, known);
  const from = Math.max(0, known[0] - 45);
  const to = Math.min(width, known[1] + 45);
  /** The artwork has hard edges, so a pixel covers what is below it or leaves it alone. */
  const put = (from: Uint32Array, fromX: number, fromY: number, target: number, far = false) => {
    const u = Math.round(fromX);
    const v = Math.round(fromY);
    if (u < 0 || v < 0 || u >= width || v >= height) return;
    const color = from[v * width + u];
    if (color >>> 24 > 127) pixels[target] = far ? dim(color) : color;
  };
  /** A row that only moves sideways. */
  const putRow = (picture: Uint32Array, row: number, line: number, shift: number) => {
    if (row < 0 || row >= height) return;
    for (let x = from; x < to; x += 1) {
      const color = picture[row * width + x - shift];
      if (color >>> 24 > 127) pixels[line + x] = color;
    }
  };
  /** The row of the standing leg to show in row y. The shoe keeps its shape, the leg above it gets longer or shorter. */
  const legRow = (y: number, top: number, drop: number) => {
    if (y >= ankle + drop) return y - drop;
    return top + ((y - top + bob) / (ankle + drop - top + bob)) * (ankle - top);
  };

  for (let y = 0; y < height; y += 1) {
    const row = y + bob;
    const line = y * width;
    const aside = Math.round(lean * (1 - rise(row, shoulder, hip)));
    putRow(behind, row, line, aside);
    if (row < shoulder) {
      putRow(body, row, line, aside);
    } else if (direction === 'front' || direction === 'back') {
      for (const side of [-1, 1]) {
        const own = row < hip ? row : legRow(y, hip, legs[side < 0 ? 0 : 1].drop);
        const swing = 7 * arms * side * rise(own, shoulder, hand) * (1 - rise(own, hand + 6, hand + 24)) * (direction === 'front' ? 1 : -1);
        for (let x = side < 0 ? from : Math.ceil(centerX); x < (side < 0 ? centerX : to); x += 1) put(body, x - aside, own - swing * rise(Math.abs(x - centerX), 30, 40), line + x);
      }
    } else {
      const ahead = direction === 'right' ? 1 : -1;
      if (row < thigh) {
        // The hand takes the clothes around it along.
        const swing = 9 * ahead * arms * rise(row, elbow, hand) * (1 - rise(row, hand, thigh));
        for (let x = from; x < to; x += 1) put(body, x - aside + swing * Math.max(0, 1 - Math.abs(x - centerX) / 46), row, line + x);
      } else {
        for (const far of [true, false]) {
          const leg = legs[far ? 1 : 0];
          const own = legRow(y, thigh, leg.drop);
          const down = rise(own, thigh - 6, feetY);
          const shift = ahead * (leg.ahead * down + leg.knee * Math.sin(Math.PI * down));
          for (let x = from; x < to; x += 1) put(body, x - shift, own, line + x, far);
        }
      }
    }
    putRow(head, row, line, Math.round(lean));
  }
  return result;
}

/** Colours that differ less than this count as one. */
const ALIKE = 60;

/** A picture three times smaller. The colour that covers most of a pixel counts double: that keeps the artwork crisp, and thin lines visible. */
export function shrink(picture: Picture): Picture {
  const { width, height, data } = picture;
  const [toWidth, toHeight] = [Math.floor(width / 3), Math.floor(height / 3)];
  const result: Picture = { width: toWidth, height: toHeight, data: new Uint8ClampedArray(toWidth * toHeight * 4) };
  const [pixels, small] = [pixelsOf(picture), pixelsOf(result)];
  // The kinds of colour in one pixel: where the first of each kind is, how many there are, and their sum.
  const [first, size, sum] = [new Uint32Array(9), new Uint8Array(9), new Uint16Array(27)];
  for (let y = 0; y < toHeight; y += 1) {
    for (let x = 0; x < toWidth; x += 1) {
      const corner = (y * width + x) * 3;
      const color = pixels[corner];
      let plain = true;
      for (let cell = 1; plain && cell < 9; cell += 1) plain = pixels[corner + Math.floor(cell / 3) * width + (cell % 3)] === color;
      if (plain) {
        if (color >>> 24 > 127) small[y * toWidth + x] = color;
        continue;
      }
      let kinds = 0;
      let count = 0;
      for (let cell = 0; cell < 9; cell += 1) {
        const from = (corner + Math.floor(cell / 3) * width + (cell % 3)) * 4;
        if (data[from + 3] < 128) continue;
        let kind = 0;
        while (kind < kinds && Math.abs(data[first[kind]] - data[from]) + Math.abs(data[first[kind] + 1] - data[from + 1]) + Math.abs(data[first[kind] + 2] - data[from + 2]) >= ALIKE) kind += 1;
        if (kind === kinds) {
          first[kind] = from;
          size[kind] = 0;
          sum.fill(0, kind * 3, kind * 3 + 3);
          kinds += 1;
        }
        size[kind] += 1;
        for (let channel = 0; channel < 3; channel += 1) sum[kind * 3 + channel] += data[from + channel];
        count += 1;
      }
      if (count < 4) continue;
      let main = 0;
      for (let kind = 1; kind < kinds; kind += 1) if (size[kind] > size[main]) main = kind;
      const to = (y * toWidth + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        let all = 0;
        for (let kind = 0; kind < kinds; kind += 1) all += sum[kind * 3 + channel];
        result.data[to + channel] = (all / count + (sum[main * 3 + channel] / size[main]) * 2) / 3;
      }
      result.data[to + 3] = 255;
    }
  }
  return result;
}
