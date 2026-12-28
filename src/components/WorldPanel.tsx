import { useEffect, useRef, type ReactNode } from 'react';

interface WorldPanelProps {
  title: string;
  ribbon: 'cream' | 'purple' | 'green' | 'blue';
  /** Room for two lists next to each other. */
  wide?: boolean;
  /** The bar at the bottom of the screen belongs to the panel. */
  withBar?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** A sheet of parchment over the world, with its name on a ribbon. */
export function WorldPanel({ title, ribbon, wide = false, withBar = false, onClose, children }: WorldPanelProps) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  return (
    <div className={`world-veil ${withBar ? 'with-bar' : ''}`} onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`world-panel ${wide ? 'wide' : ''}`} role="dialog" aria-modal={!withBar} aria-label={title}>
        <h2 className={`ribbon ${ribbon}`}>{title}</h2>
        <button type="button" className="panel-close" ref={close} aria-label="Tutup" onClick={onClose}>×</button>
        <div className="panel-body">{children}</div>
      </section>
    </div>
  );
}
