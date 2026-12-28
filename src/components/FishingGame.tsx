import { useEffect, useRef, useState } from 'react';
import { playSound } from '../audio/sound';
import { getFish, getRod, type FishId, type RodId } from '../data/items';

interface FishingGameProps {
  fish: FishId;
  rod: RodId;
  onEnd: (caught: boolean) => void;
}

const MISSES = 3;
/** Milliseconds in which a press does not count yet, because the player was still doing something else. */
const CALM = 300;

/** The mark runs from one end of the bar to the other and back. Pressing while it is in the green part pulls the fish closer. */
export function FishingGame({ fish, rod, onEnd }: FishingGameProps) {
  const { hits: needed, width, speed } = getFish(fish);
  const wide = Math.min(0.5, width * getRod(rod).ease);
  const [zone, setZone] = useState(() => 0.3 + Math.random() * (0.6 - wide));
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [last, setLast] = useState<'hit' | 'miss' | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const place = useRef(0);
  const opened = useRef(performance.now());
  const over = useRef(false);

  const pull = () => {
    if (over.current || performance.now() - opened.current < CALM) return;
    const hit = place.current >= zone && place.current <= zone + wide;
    setLast(hit ? 'hit' : 'miss');
    playSound(hit ? 'hit' : 'miss');
    if (hit) {
      setHits(hits + 1);
      // Somewhere else, so that the same rhythm does not work twice.
      setZone((zone + 0.25 + Math.random() * 0.4) % (1 - wide));
    } else {
      setMisses(misses + 1);
    }
    if ((hit ? hits + 1 < needed : misses + 1 < MISSES)) return;
    over.current = true;
    onEnd(hit);
  };
  const latest = useRef(pull);
  latest.current = pull;

  useEffect(() => {
    panel.current?.focus();
    let run = 0;
    let way = 0;
    let before = performance.now();
    const step = (now: number) => {
      way = (way + (Math.min(now - before, 50) / 1000) * speed) % 2;
      before = now;
      place.current = way < 1 ? way : 2 - way;
      if (mark.current) mark.current.style.left = `${place.current * 100}%`;
      run = requestAnimationFrame(step);
    };
    run = requestAnimationFrame(step);
    const press = (event: KeyboardEvent) => {
      if (!['Space', 'KeyE', 'Enter'].includes(event.code)) return;
      event.preventDefault();
      if (!event.repeat) latest.current();
    };
    window.addEventListener('keydown', press);
    return () => {
      cancelAnimationFrame(run);
      window.removeEventListener('keydown', press);
    };
  }, [speed]);

  return (
    <div className="catch" onPointerDown={(event) => { event.preventDefault(); pull(); }}>
      <div className={`catch-panel ${last ?? ''}`} role="dialog" aria-label="Tarik ikannya" tabIndex={-1} ref={panel} key={hits * 10 + misses}>
        <p className="catch-title">Tarik ikannya!</p>
        <div className="catch-bar">
          <span className="catch-zone" style={{ left: `${zone * 100}%`, width: `${wide * 100}%` }} />
          <span className="catch-mark" ref={mark} />
        </div>
        <div className="catch-count">
          <span aria-label={`Kena ${hits} dari ${needed}`}>{Array.from({ length: needed }, (_, index) => <i key={index} className={index < hits ? 'pip hit' : 'pip'} />)}</span>
          <span>Sisa salah: {MISSES - misses}</span>
        </div>
        <p className="catch-help"><span className="with-keys">Klik atau tekan spasi pas garisnya di hijau.</span><span className="with-touch">Ketuk layar pas garisnya di hijau.</span></p>
      </div>
    </div>
  );
}
