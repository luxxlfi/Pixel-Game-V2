import { useEffect, useRef, useState } from 'react';
import { playSound } from '../audio/sound';
import { GREETINGS } from '../data/greetings';
import { BluePortrait } from './Portrait';

/** Milliseconds for one letter, and letters for one move of the mouth. */
const [LETTER, MOUTH] = [26, 4];
/** Milliseconds in which the second press has to come that skips the tutorial. */
const SURE = 3000;

interface TalkBoxProps {
  lines: string[];
  /** Milliseconds until Blue begins, while he is still on his way. */
  delay: number;
  onEnd: () => void;
  /** Given while the tutorial can still be skipped. */
  onSkip?: () => void;
}

/** What Blue says, letter by letter. A press anywhere goes on. */
export function TalkBox({ lines, delay, onEnd, onSkip }: TalkBoxProps) {
  const [open, setOpen] = useState(delay === 0);
  const [index, setIndex] = useState(0);
  const [said, setSaid] = useState(0);
  const [sure, setSure] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const line = lines[index];
  const speaks = said < line.length;

  useEffect(() => {
    if (open) return button.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setOpen(true), delay);
    return () => clearTimeout(timer);
  }, [open, delay]);
  useEffect(() => {
    if (!open || !speaks) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setSaid(line.length);
    if (said % MOUTH === 0) playSound('talk');
    const timer = setTimeout(() => setSaid(said + 1), LETTER);
    return () => clearTimeout(timer);
  }, [open, speaks, said, line]);
  useEffect(() => {
    if (!sure) return;
    const timer = setTimeout(() => setSure(false), SURE);
    return () => clearTimeout(timer);
  }, [sure]);

  const next = () => {
    if (!open) return;
    if (speaks) return setSaid(line.length);
    if (index === lines.length - 1) return onEnd();
    setIndex(index + 1);
    setSaid(0);
  };
  const nextRef = useRef(next);
  nextRef.current = next;
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      // A focused button already hears Enter and the space bar.
      const onButton = event.target instanceof HTMLButtonElement;
      if (event.code === 'KeyE' || (!onButton && (event.code === 'Enter' || event.code === 'Space'))) nextRef.current();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  return (
    <div className="talk" onPointerDown={(event) => { if (!(event.target as Element).closest('button')) next(); }}>
      {open && (
        <section className="talk-box" role="dialog" aria-label={`${GREETINGS.blue.name} ngomong`}>
          <span className="talk-face"><BluePortrait speaks={speaks && Math.floor(said / MOUTH) % 2 === 0} /></span>
          <div className="talk-text">
            <b className="name-tag">{GREETINGS.blue.name}</b>
            <p>{line.slice(0, said)}<span className="unsaid">{line.slice(said)}</span></p>
            <div className="talk-buttons">
              {onSkip && <button type="button" className="talk-skip" onClick={() => (sure ? onSkip() : setSure(true))}>{sure ? 'Yakin lewati?' : 'Lewati tutorial'}</button>}
              <button type="button" className="button green" ref={button} onClick={next}><kbd>E</kbd>{index === lines.length - 1 && !speaks ? 'Oke' : 'Lanjut'}</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
