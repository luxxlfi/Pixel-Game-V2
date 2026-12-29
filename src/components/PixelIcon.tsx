const icons = {
  male: ['.....XXXXX', '.......XXX', '......XXXX', '.XXXXXXX.X', 'XXXXXXX...', 'XX...XX...', 'XX...XX...', 'XX...XX...', 'XXXXXXX...', '.XXXXX....'],
  female: ['..XXXXXX..', '.XXXXXXXX.', '.XX....XX.', '.XX....XX.', '.XXXXXXXX.', '..XXXXXX..', '....XX....', '..XXXXXX..', '....XX....', '....XX....'],
  outfit: ['..XX..XX..', '.XXXXXXXX.', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XX.XXXX.XX', '...XXXX...', '..XXXXXX..', '..XXXXXX..', '..XXXXXX..', '..XXXXXX..'],
  pants: ['.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.', '.XXX..XXX.', '.XXX..XXX.', '.XXX..XXX.', '.XXX..XXX.', '.XXX..XXX.', '.XXX..XXX.'],
  shoes: ['.XXXX.....', '.XXXX.....', '.XXXX.....', '.XXXX.....', '.XXXXX....', '.XXXXXXX..', '.XXXXXXXXX', '.XXXXXXXXX', '..........', '.XXXXXXXXX'],
  hat: ['..........', '....XX....', '...XXXX...', '..XXXXXX..', '..XXXXXX..', '..X....X..', '..XXXXXX..', 'XXXXXXXXXX', '.XXXXXXXX.', '..........'],
  accessory: ['XX......XX', '.X......X.', '.XX....XX.', '..XX..XX..', '...XXXX...', '....XX....', '...XXXX...', '..XX..XX..', '...XXXX...', '....XX....'],
  dice: ['XXXXXXXXXX', 'X........X', 'X.XX..XX.X', 'X.XX..XX.X', 'X........X', 'X........X', 'X.XX..XX.X', 'X.XX..XX.X', 'X........X', 'XXXXXXXXXX'],
  reset: ['..XXXXX...', '.XX...XX..', 'XX.....XX.', 'X.......X.', 'X.........', 'X....X....', 'XX..XX....', '.XXXXXXXX.', '....XX....', '.....X....'],
  save: ['XXXXXXXXX.', 'XX.....XXX', 'XX...X.XXX', 'XX.....XXX', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XX......XX', 'XX.XXXX.XX', 'XX......XX', 'XXXXXXXXXX'],
  load: ['....XX....', '....XX....', '.XX.XX.XX.', '..XXXXXX..', '...XXXX...', '....XX....', 'X........X', 'X........X', 'XXXXXXXXXX', 'XXXXXXXXXX'],
  check: ['..........', '........XX', '.......XXX', '......XXX.', 'XX...XXX..', 'XXX.XXX...', '.XXXXX....', '..XXX.....', '...X......', '..........'],
  coin: ['..XXXXXX..', '.XXXXXXXX.', 'XXX....XXX', 'XX..XX..XX', 'XX.XXXXXXX', 'XX.XXXXXXX', 'XX..XX..XX', 'XXX....XXX', '.XXXXXXXX.', '..XXXXXX..'],
  back: ['....X.....', '...XX.....', '..XXX.....', '.XXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXXX', '..XXX.....', '...XX.....', '....X.....', '..........'],
  play: ['..XX......', '..XXXX....', '..XXXXXX..', '..XXXXXXX.', '..XXXXXXXX', '..XXXXXXXX', '..XXXXXXX.', '..XXXXXX..', '..XXXX....', '..XX......'],
  gear: ['....XX....', '.XX.XX.XX.', '.XXXXXXXX.', '..XXXXXX..', 'XXXX..XXXX', 'XXXX..XXXX', '..XXXXXX..', '.XXXXXXXX.', '.XX.XX.XX.', '....XX....'],
  person: ['...XXXX...', '..XXXXXX..', '..XXXXXX..', '..XXXXXX..', '...XXXX...', '..........', '..XXXXXX..', '.XXXXXXXX.', 'XXXXXXXXXX', 'XXXXXXXXXX'],
  book: ['XXX....XXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXX..XXXX', '.XXX..XXX.', '...X..X...'],
  door: ['...XXXXXXX', '...X..XXXX', '...X..XXXX', '...X..XXXX', 'XXXXX.X.XX', 'XXXXX.X.XX', '...X..XXXX', '...X..XXXX', '...X..XXXX', '...XXXXXXX'],
  music: ['...XXXXXXX', '...XXXXXXX', '...X.....X', '...X.....X', '...X.....X', '...X.....X', '.XXX...XXX', 'XXXX..XXXX', 'XXXX..XXXX', '.XX....XX.'],
  sound: ['.....X....', '....XX..X.', '..XXXX...X', 'XXXXXX.X.X', 'XXXXXX.X.X', 'XXXXXX.X.X', 'XXXXXX.X.X', '..XXXX...X', '....XX..X.', '.....X....'],
  menu: ['..........', 'XXXXXXXXXX', 'XXXXXXXXXX', '..........', 'XXXXXXXXXX', 'XXXXXXXXXX', '..........', 'XXXXXXXXXX', 'XXXXXXXXXX', '..........'],
  help: ['..XXXXXX..', '.XXXXXXXX.', '.XX....XX.', '.......XX.', '.....XXX..', '....XXX...', '....XX....', '..........', '....XX....', '....XX....'],
  home: ['....XX....', '...XXXX...', '..XXXXXX..', '.XXXXXXXX.', 'XXXXXXXXXX', '.XXXXXXXX.', '.XXX..XXX.', '.XXX..XXX.', '.XXX..XXX.', '.XXX..XXX.'],
  flag: ['.X........', '.XXXXXXXX.', '.XXXXXXXXX', '.XXXXXXX..', '.XXXXXXXXX', '.XXXXXXXX.', '.X........', '.X........', '.X........', '.X........'],
  paw: ['..XX..XX..', '..XX..XX..', 'XX.X..X.XX', 'XX......XX', '....XX....', '...XXXX...', '..XXXXXX..', '.XXXXXXXX.', '.XXXXXXXX.', '..XX..XX..'],
  basket: ['..XXXXXX..', '.XX....XX.', '.X......X.', 'XXXXXXXXXX', 'XXXXXXXXXX', '.X.XX.XX.X', '.XXXXXXXX.', '.X.XX.XX.X', '.XXXXXXXX.', '..XXXXXX..'],
  hammer: ['..XXXXXXX.', '.XXXXXXXXX', '.XXXXXXXXX', '..XXXXXXX.', '....XX....', '....XX....', '....XX....', '....XX....', '....XX....', '....XX....'],
  down: ['...XXXX...', '...XXXX...', '...XXXX...', '...XXXX...', 'XXXXXXXXXX', '.XXXXXXXX.', '..XXXXXX..', '...XXXX...', '....XX....', '..........'],
  plus: ['..........', '....XX....', '....XX....', '....XX....', '.XXXXXXXX.', '.XXXXXXXX.', '....XX....', '....XX....', '....XX....', '..........'],
  minus: ['..........', '..........', '..........', '..........', '.XXXXXXXX.', '.XXXXXXXX.', '..........', '..........', '..........', '..........'],
  talk: ['.XXXXXXXX.', 'XXXXXXXXXX', 'X..XX..XXX', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXX.', '..XXX.....', '..XX......', '..X.......', '..........'],
  phone: ['.XXXXXXXX.', '.XX....XX.', '.XX....XX.', '.XX....XX.', '.XX....XX.', '.XX....XX.', '.XX....XX.', '.XXXXXXXX.', '.XXX..XXX.', '.XXXXXXXX.'],
  full: ['XXXX..XXXX', 'XX......XX', 'X........X', 'X........X', '..........', '..........', 'X........X', 'X........X', 'XX......XX', 'XXXX..XXXX'],
} as const;

export type PixelIconName = keyof typeof icons;

export function PixelIcon({ name }: { name: PixelIconName }) {
  const path = icons[name]
    .flatMap((row, y) => [...row].map((cell, x) => (cell === 'X' ? `M${x} ${y}h1v1h-1z` : '')))
    .join('');
  return (
    <svg className="pixel-icon" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
      <path d={path} fill="currentColor" />
    </svg>
  );
}
