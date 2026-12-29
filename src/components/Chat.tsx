import { type FormEvent, useEffect, useRef, useState } from 'react';
import { LONGEST_TALK } from '../../server/src/protocol';
import { logIn } from '../account/account';
import { useAccount } from '../hooks/useAccount';
import type { VillageLife } from '../hooks/useVillage';
import { PixelIcon } from './PixelIcon';

interface ChatProps {
  life: VillageLife;
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

/** Why nothing can be said right now, or null. */
function whyNot({ connection, mayTalk }: VillageLife, isLoggedIn: boolean): string | null {
  if (connection === 'elsewhere') return 'Akunmu lagi dipakai di perangkat lain, jadi di sini kamu nggak kelihatan pemain lain.';
  if (connection === 'old') return 'Ada versi baru. Muat ulang halamannya, ya.';
  if (connection !== 'in') return 'Belum nyambung ke pemain lain. Lagi dicoba terus, tunggu sebentar, ya.';
  if (mayTalk) return null;
  return isLoggedIn ? 'Akunmu belum kebaca. Coba keluar dari kampung, terus masuk lagi.' : 'Login dulu, ya, biar bisa ngobrol.';
}

/** What people in the village say to each other. Closed, it shows the last lines for a while. */
export function Chat({ life, open, onOpen, onClose }: ChatProps) {
  const { connection, lines, people, say } = life;
  const { state } = useAccount();
  const [text, setText] = useState('');
  const log = useRef<HTMLDivElement>(null);
  const reason = whyNot(life, state === 'in');
  const crowd = people.length ? `${people.length + 1} orang di kampung` : 'Cuma ada kamu di kampung';

  // The newest line is always in sight.
  useEffect(() => { log.current?.scrollTo(0, log.current.scrollHeight); }, [lines, open]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (text.trim()) say(text.trim());
    setText('');
    onClose();
  };
  return (
    <div className={`chat${open ? ' open' : ''}`}>
      <div className="chat-log" role="log" aria-label="Obrolan" ref={log}>
        {open && connection === 'in' && <p className="chat-crowd">{crowd}</p>}
        {lines.map(({ key, name, text: said, isOwn }) => <p key={key} className={isOwn ? 'own' : name === null ? 'note' : undefined}>{name !== null && <b>{name}: </b>}{said}</p>)}
      </div>
      {!open ? (
        <button type="button" className="chat-button" aria-label="Ngobrol" title="Ngobrol (Enter)" onClick={onOpen}>
          <PixelIcon name="talk" /><span>Ngobrol…</span><kbd>Enter</kbd>
          {connection === 'in' && <i aria-label={crowd}>{people.length + 1}</i>}
        </button>
      ) : reason ? (
        <div className="chat-form">
          <p role="status">{reason}</p>
          {connection === 'in' && state === 'out' && <button type="button" className="button green" onClick={() => void logIn()}>Login pakai Google</button>}
          <button type="button" className="button wood" onClick={onClose}>Tutup</button>
        </div>
      ) : (
        <form className="chat-form" onSubmit={send}>
          <input
            value={text}
            onChange={(event) => setText(event.target.value)}
            // The keys of the world must not hear what is typed.
            onKeyDown={(event) => {
              event.stopPropagation();
              if (event.key === 'Escape') onClose();
            }}
            maxLength={LONGEST_TALK}
            placeholder="Tulis pesan…"
            aria-label="Pesan"
            autoComplete="off"
            enterKeyHint="send"
            autoFocus
          />
          <button type="submit" className="button green">{text.trim() ? 'Kirim' : 'Tutup'}</button>
        </form>
      )}
    </div>
  );
}
