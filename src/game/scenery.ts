/** What moves in the picture behind the start menu: leaves that fall and birds that pass. Measured in pixels of the picture. */

type Rows = readonly string[];
type Sprite = HTMLCanvasElement;

export const SCENE = { width: 557, height: 313 };
const FRAME = 1000 / 30;
/** The part of the picture that stays in the middle: on wide windows and on upright phones, where only a strip is left of it. */
const FOCUS = { wide: 278, narrow: 214 };

const LEAF: Rows[] = [
  ['....dd', '..dmmd', '.dmllm', 'dmlmd.', 'dddd..'],
  ['.dddd..', 'dmllmmd', '.dmmdd.'],
  ['dd....', 'dmmd..', 'mllmd.', '.dmlmd', '..dddd'],
  ['..dd', '.dmd', '.mld', 'dmd.', 'dd..'],
];
const LEAF_COLORS = [
  { d: '#2f7a35', m: '#6dbb3a', l: '#b4e65c' },
  { d: '#2f7a35', m: '#6dbb3a', l: '#b4e65c' },
  { d: '#5b8a26', m: '#a9cf3f', l: '#e4f080' },
  { d: '#a4511d', m: '#ec8f30', l: '#ffc862' },
];

const BIRD: Rows[] = [
  ['.....ddd.............', '.....dwwdd...........', '......dwwwd..........', '......dgwwwd.........', '.......dgwwwd........', '.......dggwwwd.......', '........dggwwd.ddd...', 'dd...ddddggwwddwwwd..', 'dggddgwwwwwwwwwwkwoo.', '.dggggwwwwwwwwwwwwo..', '..ddggggwwwwwwwwdd...', '....dddddddddddd.....', '.....................', '.....................', '.....................'],
  ['.....................', '.....................', '.....................', '.....................', '...dddd..............', '...dwwwddd...........', '....dgwwwwddd..ddd...', 'dd...ddgwwwwwddwwwd..', 'dggddggggwwwwwwwkwoo.', '.dggggwwwwwwwwwwwwo..', '..ddggggwwwwwwwwdd...', '....dddddddddddd.....', '.....................', '.....................', '.....................'],
  ['.....................', '.....................', '.....................', '.....................', '.....................', '.....................', '...............ddd...', 'dd...ddddddddddwwwd..', 'dggddgwwwwwwwwwwkwoo.', '.dgggdggwwwdwwwwwwo..', '..dddddggwwwddwwdd...', '.....dggwwwdddd......', '.....dgwwwd..........', '....dgwwd............', '....dddd.............'],
];
const BIRD_COLORS = [
  { d: '#33406f', w: '#fbfcff', g: '#b9c7e8', o: '#f59a2c', k: '#1c2348' },
  { d: '#5b1f2c', w: '#ff8257', g: '#cf4d3d', o: '#ffd257', k: '#2c1018' },
];
const FAR_COLORS = { d: '#4a6fa6' };
/** Birds far away are only a pair of wings. */
const FAR_BIRD: Rows[] = [
  ['d.....d', '.d...d.', '..ddd..', '.......'],
  ['.......', 'dd...dd', '..ddd..', '.......'],
  ['.......', '..ddd..', '.d...d.', 'd.....d'],
];
/** The wings go up, down, and up again. */
const FLAP = [0, 1, 2, 1];

interface Leaf {
  sprites: Sprite[];
  x: number;
  y: number;
  speed: number;
  sway: number;
  phase: number;
  ground: number;
  /** Seconds on the ground. */
  rested: number;
}

interface Bird {
  far: boolean;
  /** Which of the colours a near bird has. */
  kind: number;
  way: 1 | -1;
  x: number;
  y: number;
  speed: number;
  phase: number;
}

function paint(rows: Rows, colors: Record<string, string>, mirrored = false): Sprite {
  const sprite = document.createElement('canvas');
  sprite.width = rows[0].length;
  sprite.height = rows.length;
  const pen = sprite.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    if (!pen || !colors[letter]) return;
    pen.fillStyle = colors[letter];
    pen.fillRect(mirrored ? row.length - 1 - x : x, y, 1, 1);
  }));
  return sprite;
}

const between = (from: number, to: number) => from + Math.random() * (to - from);
const clamp = (value: number, from: number, to: number) => Math.max(from, Math.min(to, value));

/**
 * Draws the picture into the canvas and keeps it moving. front: what the birds pass behind. still: draw it once, for people who do
 * not want movement. Returns how to end it.
 */
export function playScenery(canvas: HTMLCanvasElement, scene: HTMLImageElement, front: HTMLImageElement, still: boolean): () => void {
  const pen = canvas.getContext('2d');
  const box = canvas.parentElement;
  if (!pen || !box) return () => {};
  const leaves = LEAF_COLORS.map((colors) => LEAF.map((rows) => paint(rows, colors)));
  const flock = (rows: Rows[], colors: Record<string, string>) => [false, true].map((mirrored) => rows.map((frame) => paint(frame, colors, mirrored)));
  const near = BIRD_COLORS.map((colors) => flock(BIRD, colors));
  const distant = flock(FAR_BIRD, FAR_COLORS);
  const view = { left: 0, top: 0, width: SCENE.width, height: SCENE.height };
  const falling: Leaf[] = [];
  let flying: Bird[] = [];
  let time = 0;
  let nextNear = 1.2;
  let nextFar = 9;

  const fit = () => {
    const scale = Math.max(box.clientWidth / SCENE.width, box.clientHeight / SCENE.height) || 1;
    view.width = Math.min(SCENE.width, Math.ceil(box.clientWidth / scale));
    view.height = Math.min(SCENE.height, Math.ceil(box.clientHeight / scale));
    const focus = FOCUS.narrow + (FOCUS.wide - FOCUS.narrow) * clamp((view.width - 150) / 250, 0, 1);
    view.left = Math.round(clamp(focus - view.width / 2, 0, SCENE.width - view.width));
    view.top = Math.round((SCENE.height - view.height) * 0.45);
    canvas.width = view.width;
    canvas.height = view.height;
    canvas.style.width = `${view.width * scale}px`;
    canvas.style.height = `${view.height * scale}px`;
  };

  /** Lets a leaf go, from one of the big trees or from above the picture. */
  const drop = (leaf: Leaf, anywhere = false) => {
    const source = Math.random();
    if (source < 0.3 && view.left < 60) Object.assign(leaf, { x: between(20, 86), y: between(112, 150) });
    else if (source < 0.55 && view.left + view.width > 500) Object.assign(leaf, { x: between(470, 540), y: between(60, 100) });
    else Object.assign(leaf, { x: view.left + between(0.02, 1.15) * view.width, y: view.top - 8 });
    if (anywhere) leaf.y = between(leaf.y, view.top + view.height * 0.85);
    Object.assign(leaf, { sprites: leaves[Math.floor(Math.random() * leaves.length)], speed: between(11, 20), sway: between(7, 15), phase: between(0, 6.3), ground: between(262, 306), rested: 0 });
  };

  const send = (far: boolean, start?: number) => {
    const way = Math.random() < 0.5 ? 1 : -1;
    const x = start ?? (way > 0 ? view.left - 24 : view.left + view.width + 24);
    const y = view.top + between(far ? 16 : 26, far ? 58 : 96);
    const speed = far ? between(13, 17) : between(34, 46);
    const kind = Math.floor(Math.random() * BIRD_COLORS.length);
    const count = far ? 5 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 3);
    for (let index = 0; index < count; index += 1) {
      // Far birds fly in a wedge, near ones loosely behind each other.
      const [back, side] = far ? [Math.ceil(index / 2) * 11, Math.ceil(index / 2) * (index % 2 ? 5 : -5)] : [index * between(30, 38), between(-14, 14)];
      flying.push({ far, kind, way, x: x - way * back, y: y + side, speed, phase: between(0, 4) });
    }
  };

  const move = (seconds: number) => {
    time += seconds;
    const wind = -7 + 6 * Math.sin(time * 0.31) + 3 * Math.sin(time * 0.83);
    const wanted = Math.round(clamp((view.width * view.height) / 6200, 7, 26));
    while (falling.length < wanted) {
      const leaf = {} as Leaf;
      drop(leaf, true);
      falling.push(leaf);
    }
    falling.length = wanted;
    for (const leaf of falling) {
      if (leaf.y >= leaf.ground) {
        leaf.rested += seconds;
        if (leaf.rested > 3) drop(leaf);
        continue;
      }
      leaf.phase += seconds * 1.9;
      leaf.x += (wind + Math.cos(leaf.phase) * leaf.sway) * seconds;
      // It falls slower where it swings out, and faster in between.
      leaf.y += leaf.speed * (0.7 + 0.6 * Math.abs(Math.cos(leaf.phase))) * seconds;
      if (leaf.x < view.left - 12) drop(leaf);
    }
    for (const bird of flying) {
      bird.x += bird.way * bird.speed * seconds;
      bird.phase += seconds;
    }
    flying = flying.filter(({ way, x }) => (way > 0 ? x < view.left + view.width + 90 : x > view.left - 90));
    if (time > nextNear) {
      send(false);
      nextNear = time + between(5, 10);
    }
    if (time > nextFar) {
      send(true);
      nextFar = time + between(22, 34);
    }
  };

  const draw = () => {
    pen.globalAlpha = 1;
    pen.drawImage(scene, view.left, view.top, view.width, view.height, 0, 0, view.width, view.height);
    for (const { far, kind, way, x, y, phase } of flying) {
      // A few beats of the wings, then a moment of gliding.
      const beat = phase % (far ? 5 : 3.4);
      const frame = beat < (far ? 3.6 : 2.2) ? FLAP[Math.floor(beat * (far ? 5 : 9)) % 4] : 1;
      const sprite = (far ? distant : near[kind])[way > 0 ? 0 : 1][frame];
      pen.drawImage(sprite, Math.round(x - view.left - sprite.width / 2), Math.round(y - view.top + Math.sin(phase * 2.1) * (far ? 1 : 3)));
    }
    pen.drawImage(front, view.left, view.top, view.width, view.height, 0, 0, view.width, view.height);
    for (const { sprites, x, y, phase, ground, rested } of falling) {
      const sprite = y >= ground ? sprites[1] : sprites[Math.floor(((phase / Math.PI) * 2) % 4)];
      pen.globalAlpha = clamp((3 - rested) / 0.8, 0, 1);
      pen.drawImage(sprite, Math.round(x - view.left), Math.round(y - view.top));
    }
    pen.globalAlpha = 1;
  };

  fit();
  send(true, view.left + view.width * between(0.55, 0.8));
  move(0);
  if (still) send(false, view.left + view.width * 0.2);
  draw();
  const observer = new ResizeObserver(() => {
    fit();
    draw();
  });
  observer.observe(box);
  let run = 0;
  let before = performance.now();
  const step = (now: number) => {
    run = requestAnimationFrame(step);
    if (now - before < FRAME - 2) return;
    // After a pause, for example in another tab, it goes on where it was.
    move(Math.min(0.1, (now - before) / 1000));
    before = now;
    draw();
  };
  if (!still) run = requestAnimationFrame(step);
  return () => {
    cancelAnimationFrame(run);
    observer.disconnect();
  };
}
