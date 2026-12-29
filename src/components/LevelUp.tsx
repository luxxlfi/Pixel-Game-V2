import { bonusBetween } from '../data/level';
import { UNLOCKS } from '../data/unlocks';
import { PixelIcon } from './PixelIcon';

const listed = new Intl.ListFormat('id-ID');

/** Tells that the player reached a new level: the coins that come with it, and what can be bought now. */
export function LevelUp({ from, to }: { from: number; to: number }) {
  const opened = UNLOCKS.filter(({ level }) => level > from && level <= to);
  return (
    <div className="level-up" role="status">
      <b className="level-badge">{to}</b>
      <div>
        <h2>Naik ke Level {to}!</h2>
        <p>Bonus <span className="price"><PixelIcon name="coin" />{bonusBetween(from, to).toLocaleString('id-ID')}</span></p>
        {opened.length > 0 && <p>Sekarang bisa beli {listed.format(opened.map(({ label }) => label))}.</p>}
      </div>
      {opened.length > 0 && <span className="level-opened">{opened.slice(0, 3).map(({ label, picture }) => <img key={label} src={picture} alt="" />)}</span>}
    </div>
  );
}
