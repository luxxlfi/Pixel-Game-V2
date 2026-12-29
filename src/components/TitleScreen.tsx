import { useEffect, useState } from 'react';
import { version } from '../../package.json';
import logoUrl from '../../assets/ui/title/logo.png';
import raysUrl from '../../assets/ui/panels/rays.png';
import { changeSound } from '../audio/sound';
import { forgetNote } from '../account/account';
import { useAccount } from '../hooks/useAccount';
import { useSound } from '../hooks/useSound';
import { AccountPanel } from './AccountPanel';
import { AccountPlate } from './AccountPlate';
import { GuidePanel } from './GuidePanel';
import { PixelIcon, type PixelIconName } from './PixelIcon';
import { SettingsPanel } from './SettingsPanel';
import { TitleCharacter } from './TitleCharacter';
import { TitleScenery } from './TitleScenery';
import type { CharacterAppearance } from '../types/character';

interface TitleScreenProps {
  /** The character that the player made, or null if there is none yet. */
  character: CharacterAppearance | null;
  /** The browser did not save it. */
  unsaved: boolean;
  onStart: () => void;
  onCustomize: () => void;
}

export function TitleScreen({ character, unsaved, onStart, onCustomize }: TitleScreenProps) {
  const [open, setOpen] = useState<'settings' | 'about' | 'account' | 'bye' | null>(null);
  const sound = useSound();
  const account = useAccount();
  // Whoever is logged in only starts with the progress of the account.
  const isOpening = account.state === 'opening';
  const [music, effects] = [sound.musicOn && sound.music > 0, sound.effectsOn && sound.effects > 0];

  useEffect(() => {
    const press = (event: KeyboardEvent) => { if (event.code === 'Escape') setOpen(null); };
    window.addEventListener('keydown', press);
    // The world is the largest part of the game: it is fetched while the player looks at the menu.
    const fetchWorld = setTimeout(() => void import('./WorldScreen').catch(() => {}), 600);
    return () => {
      window.removeEventListener('keydown', press);
      clearTimeout(fetchWorld);
    };
  }, []);

  /** A page may only close a tab that it opened itself. Everywhere else the player is told that it is safe to close it. */
  const leave = () => {
    window.close();
    setOpen('bye');
  };
  const entries: { icon: PixelIconName; label: string; go: () => void; waits?: boolean }[] = [
    { icon: 'gear', label: 'Pengaturan', go: () => setOpen('settings') },
    { icon: 'person', label: 'Kustomisasi Karakter', go: onCustomize, waits: true },
    { icon: 'book', label: 'Tentang Game', go: () => setOpen('about') },
    { icon: 'door', label: 'Keluar', go: leave },
  ];

  return (
    <section className="world title-screen" aria-label="Menu awal">
      <TitleScenery />
      {open === 'bye' ? (
        <div className="title-front bye">
          <h1><img className="title-logo" src={logoUrl} alt="Sanverse, Santai Universe" /></h1>
          <p className="bye-note" role="status">Sampai jumpa lagi! Semua progres kamu udah tersimpan, jadi tab ini boleh ditutup.</p>
          <button type="button" className="title-button" onClick={() => setOpen(null)}><PixelIcon name="back" /><span>Balik ke menu</span></button>
        </div>
      ) : (
        <div className={`title-front ${character ? 'made' : ''}`}>
          <h1><img className="title-logo" src={logoUrl} alt="Sanverse, Santai Universe" /></h1>
          <nav className="title-menu" aria-label="Menu utama">
            <div className="title-start">
              <img className="rays" src={raysUrl} alt="" />
              <button type="button" className="title-button main" disabled={isOpening} onClick={onStart}><PixelIcon name="play" /><span>{isOpening ? 'Memuat…' : 'Mulai Game'}</span></button>
              <img className="rays right" src={raysUrl} alt="" />
            </div>
            {entries.map(({ icon, label, go, waits }) => <button key={label} type="button" className="title-button" disabled={waits && isOpening} onClick={go}><PixelIcon name={icon} /><span>{label}</span></button>)}
          </nav>
          {character && <TitleCharacter appearance={character} />}
        </div>
      )}
      <div className="title-toggles">
        <button type="button" className={`title-toggle ${music ? '' : 'off'}`} aria-pressed={music} aria-label="Musik" title={music ? 'Matikan musik' : 'Nyalakan musik'} onClick={() => changeSound({ musicOn: !music })}><PixelIcon name="music" /></button>
        <button type="button" className={`title-toggle ${effects ? '' : 'off'}`} aria-pressed={effects} aria-label="Efek suara" title={effects ? 'Matikan efek suara' : 'Nyalakan efek suara'} onClick={() => changeSound({ effectsOn: !effects })}><PixelIcon name="sound" /></button>
      </div>
      {open !== 'bye' && <AccountPlate onOpen={() => setOpen('account')} />}
      <p className="turn-tip"><PixelIcon name="phone" /><span>Paling enak main miring.<br />Putar HP-mu, ya!</span></p>
      <span className="title-version">v{version}</span>
      {unsaved && <p className="bye-note title-notice" role="status">Browser ini tidak mengizinkan penyimpanan.</p>}
      {!unsaved && account.note && open !== 'account' && <p className="bye-note title-notice" role="status">{account.note}</p>}
      {open === 'account' && account.state === 'in' && <AccountPanel onClose={() => { setOpen(null); forgetNote(); }} />}
      {open === 'settings' && <SettingsPanel onClose={() => setOpen(null)} />}
      {open === 'about' && <GuidePanel about onClose={() => setOpen(null)} />}
    </section>
  );
}
