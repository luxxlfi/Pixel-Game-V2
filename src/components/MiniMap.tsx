import { type CSSProperties, type Ref } from 'react';
import type { MapName, WorldMap } from '../data/world';
import { PixelIcon, type PixelIconName } from './PixelIcon';

interface MiniMapProps {
  name: MapName;
  map: WorldMap;
  /** Address of the small picture of the map. */
  picture: string;
  /** Where the tutorial leads to. */
  goal: [number, number] | null;
  /** The other people, whose places come with placePeople. */
  people: string[];
  ref: Ref<HTMLElement>;
}

/** World pixels for one pixel of the page. */
const SCALE = 13;
const NAMES: Record<MapName, string> = { plot: 'Rumah kamu', village: 'Kampung' };

/**
 * Puts the player in the middle of the small map: the picture moves under the ring, and marks that lie outside wait at the rim,
 * see styles.css. Called for every step, so it does not go through React.
 */
export function moveMiniMap(element: HTMLElement | null, { x, y }: { x: number; y: number }) {
  if (!element) return;
  element.style.setProperty('--map-x', `${-x / SCALE}px`);
  element.style.setProperty('--map-y', `${-y / SCALE}px`);
  for (const mark of element.querySelectorAll<HTMLElement>('.mini-map-mark')) {
    const [right, down] = [(Number(mark.dataset.x) - x) / SCALE, (Number(mark.dataset.y) - y) / SCALE];
    const far = Math.hypot(right, down);
    mark.style.setProperty('--far', `${far}px`);
    mark.style.setProperty('--way-x', String(far && right / far));
    mark.style.setProperty('--way-y', String(far && down / far));
  }
}

/** Says where the other people are. The next step of the player shows it. */
export function placePeople(element: HTMLElement | null, places: [id: string, x: number, y: number][]) {
  for (const [id, x, y] of places) Object.assign(element?.querySelector<HTMLElement>(`[data-person="${id}"]`)?.dataset ?? {}, { x, y });
}

/** The round map in the corner of the screen. */
export function MiniMap({ name, map, picture, goal, people, ref }: MiniMapProps) {
  const { width, height, houses: [home], exits, things } = map;
  const wolf = things.find(([name]) => name === 'wolf');
  const seller = things.find(([name]) => name === 'seller-front');
  const smith = things.find(([name]) => name === 'smith-front');
  const marks: [PixelIconName, number, number][] = [
    ...(home ? [['home', home.x, home.y - 200] as [PixelIconName, number, number]] : []),
    ...(wolf ? [['paw', wolf[1], wolf[2] - 40] as [PixelIconName, number, number]] : []),
    ...(seller ? [['basket', seller[1], seller[2] - 40] as [PixelIconName, number, number]] : []),
    ...(smith ? [['hammer', smith[1], smith[2] - 40] as [PixelIconName, number, number]] : []),
    ...exits.map(({ to, box: [left, top, wide, high] }): [PixelIconName, number, number] => [to === 'plot' ? 'home' : 'down', left + wide / 2, Math.min(Math.max(top + high / 2, 0), height)]),
    // The last one lies above the others.
    ...(goal ? [['flag', ...goal] as [PixelIconName, number, number]] : []),
  ];
  const size: CSSProperties = { width: width / SCALE, height: height / SCALE };
  return (
    <figure className="mini-map" aria-label={`Peta kecil: ${NAMES[name]}`} ref={ref}>
      <div className="mini-map-view"><img src={picture} alt="" style={size} /></div>
      {marks.map(([icon, x, y]) => <span key={icon} className={`mini-map-mark ${icon}`} data-x={x} data-y={y}><PixelIcon name={icon} /></span>)}
      {people.map((id) => <i key={id} className="mini-map-mark person" data-person={id} />)}
      <i className="mini-map-player" />
      <figcaption>{NAMES[name]}</figcaption>
    </figure>
  );
}
