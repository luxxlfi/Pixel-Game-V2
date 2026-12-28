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
  world: ['...XXXX...', '..XXXXXX..', '.XXXXXXXX.', '.XXXXXXXX.', '.XXXXXXXX.', '..XXXXXX..', '....XX....', '....XX....', '...XXXX...', 'XXXXXXXXXX'],
  coin: ['..XXXXXX..', '.XXXXXXXX.', 'XXX....XXX', 'XX..XX..XX', 'XX.XXXXXXX', 'XX.XXXXXXX', 'XX..XX..XX', 'XXX....XXX', '.XXXXXXXX.', '..XXXXXX..'],
  bag: ['...XXXX...', '..XX..XX..', '..X....X..', '.XXXXXXXX.', 'XXXXXXXXXX', 'XXXX..XXXX', 'XXXX..XXXX', 'XXXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXX.'],
  back: ['....X.....', '...XX.....', '..XXX.....', '.XXXXXXXXX', 'XXXXXXXXXX', '.XXXXXXXXX', '..XXX.....', '...XX.....', '....X.....', '..........'],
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
