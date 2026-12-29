import { CROPS } from '../data/farm';
import { FISH } from '../data/items';
import { bonusOf, FELL_XP, standing, WORK_XP } from '../data/level';
import { UNLOCKS } from '../data/unlocks';
import { PixelIcon } from './PixelIcon';
import { WorldPanel } from './WorldPanel';
import { XpBar } from './XpBar';

const inWords = (count: number) => count.toLocaleString('id-ID');
/** The least and the most experience that one of these gives. */
const range = (things: { xp: number }[]) => [Math.min, Math.max].map((pick) => pick(...things.map(({ xp }) => xp))).join('–');
const SOURCES = [
  ['Dapat ikan', range(FISH)],
  ['Panen', range(CROPS)],
  ['Tebang pohon', FELL_XP],
  ['Cangkul, tanam, siram', WORK_XP.water],
];

/** The level of the player: what the next one brings, what it opens, and where experience comes from. */
export function LevelPanel({ xp, onClose }: { xp: number; onClose: () => void }) {
  const { level, done, size } = standing(xp);
  return (
    <WorldPanel title="Level Kamu" ribbon="blue" onClose={onClose}>
      <div className="land">
        <div className="level-now"><XpBar xp={xp} /></div>
        <p>{size === null ? 'Kamu udah di level paling tinggi. Keren!' : <><b>{inWords(size - done)} EXP</b> lagi ke Level {level + 1}, bonusnya <span className="price"><PixelIcon name="coin" />{inWords(bonusOf(level + 1))}</span></>}</p>
        <h3>Cara dapat EXP</h3>
        <ul className="xp-sources">{SOURCES.map(([label, amount]) => <li key={label}>{label}<b>+{amount}</b></li>)}</ul>
        <h3>Yang kebuka tiap level</h3>
        <ul className="item-list">
          {UNLOCKS.map(({ level: needed, label, where, picture }) => (
            <li key={label} className={needed > level ? 'locked' : undefined}>
              <img src={picture} alt="" />
              <span><b>{label}</b><small>{where}</small></span>
              <b className="unlock-level">{needed > level ? `Level ${needed}` : <><PixelIcon name="check" />Kebuka</>}</b>
            </li>
          ))}
        </ul>
      </div>
    </WorldPanel>
  );
}
