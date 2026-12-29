import { useEffect, useState } from 'react';
import { changeSound, playSound } from '../audio/sound';
import { useSound } from '../hooks/useSound';
import { PixelIcon } from './PixelIcon';
import { WorldPanel } from './WorldPanel';

/** On a phone, the game sits in a frame. The page around it has to fill the screen, because it turns the frame. */
const page = window.frameElement?.ownerDocument ?? document;

/** Whether the page fills the screen, and how to change that. null: the browser cannot do it, for example on an iPhone. */
function useFullScreen(): { full: boolean; toggle: () => void } | null {
  const [full, setFull] = useState(() => page.fullscreenElement !== null);
  useEffect(() => {
    const look = () => setFull(page.fullscreenElement !== null);
    page.addEventListener('fullscreenchange', look);
    return () => page.removeEventListener('fullscreenchange', look);
  }, []);
  if (!page.fullscreenEnabled) return null;
  return { full, toggle: () => void (full ? page.exitFullscreen() : page.documentElement.requestFullscreen()).catch(() => {}) };
}

interface VolumeProps {
  icon: 'music' | 'sound';
  label: string;
  on: boolean;
  volume: number;
  onSwitch: (on: boolean) => void;
  onVolume: (volume: number) => void;
}

function Volume({ icon, label, on, volume, onSwitch, onVolume }: VolumeProps) {
  const heard = on && volume > 0;
  return (
    <div className="volume">
      <button type="button" className={`title-toggle ${heard ? '' : 'off'}`} aria-pressed={heard} aria-label={label} onClick={() => onSwitch(!heard)}><PixelIcon name={icon} /></button>
      <label>
        <span>{label}<b>{heard ? `${Math.round(volume * 100)}%` : 'Mati'}</b></span>
        <input type="range" min={0} max={100} step={10} value={heard ? Math.round(volume * 100) : 0} aria-label={`Volume ${label.toLowerCase()}`} onChange={(event) => onVolume(Number(event.target.value) / 100)} />
      </label>
    </div>
  );
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const sound = useSound();
  const screen = useFullScreen();
  return (
    <WorldPanel title="Pengaturan" ribbon="blue" onClose={onClose}>
      <div className="settings">
        <Volume icon="music" label="Musik" on={sound.musicOn} volume={sound.music} onSwitch={(musicOn) => changeSound({ musicOn })} onVolume={(music) => changeSound({ music, musicOn: music > 0 })} />
        <Volume icon="sound" label="Efek suara" on={sound.effectsOn} volume={sound.effects} onSwitch={(effectsOn) => changeSound({ effectsOn })} onVolume={(effects) => { changeSound({ effects, effectsOn: effects > 0 }); playSound('hit'); }} />
        {screen && (
          <div className="setting-row">
            <span>Layar penuh</span>
            <button type="button" className="button wood" aria-pressed={screen.full} onClick={screen.toggle}><PixelIcon name="full" />{screen.full ? 'Matikan' : 'Nyalakan'}</button>
          </div>
        )}
      </div>
    </WorldPanel>
  );
}
