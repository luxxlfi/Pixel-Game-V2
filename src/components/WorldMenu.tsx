import { useEffect, useRef, type KeyboardEvent } from 'react';
import { PixelIcon, type PixelIconName } from './PixelIcon';

interface WorldMenuProps {
  onClose: () => void;
  onGuide: () => void;
  onSettings: () => void;
  /** The test menu, where there is one. */
  onTest?: () => void;
  onTitle: () => void;
}

/** What drops down from the button with the three lines. A press beside it closes it. */
export function WorldMenu({ onClose, onGuide, onSettings, onTest, onTitle }: WorldMenuProps) {
  const list = useRef<HTMLElement>(null);
  useEffect(() => list.current?.querySelector('button')?.focus(), []);
  /** The arrow keys go through the list, as in other menus. */
  const step = (event: KeyboardEvent<HTMLElement>) => {
    const way = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!way || !list.current) return;
    event.preventDefault();
    const buttons = [...list.current.querySelectorAll('button')];
    buttons[(buttons.indexOf(document.activeElement as HTMLButtonElement) + way + buttons.length) % buttons.length].focus();
  };
  const entries: { icon: PixelIconName; label: string; go: () => void }[] = [
    { icon: 'play', label: 'Lanjut main', go: onClose },
    { icon: 'help', label: 'Cara main', go: onGuide },
    { icon: 'gear', label: 'Pengaturan', go: onSettings },
    ...(import.meta.env.DEV && onTest ? [{ icon: 'coin' as const, label: 'Menu tes', go: onTest }] : []),
    { icon: 'home', label: 'Menu awal', go: onTitle },
  ];
  return (
    <div className="menu-veil" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <nav className="menu-list" id="world-menu" aria-label="Menu" ref={list} onKeyDown={step}>
        {entries.map(({ icon, label, go }) => <button key={label} type="button" onClick={go}><PixelIcon name={icon} />{label}</button>)}
      </nav>
    </div>
  );
}
