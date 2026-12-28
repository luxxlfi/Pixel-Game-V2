import { useEffect, useRef, type ReactNode } from 'react';

interface WorldPanelProps {
  title: string;
  /** Room for two lists next to each other. */
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** A sheet of parchment over the world. */
export function WorldPanel({ title, wide = false, onClose, children }: WorldPanelProps) {
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => close.current?.focus(), []);
  return (
    <div className="world-veil" onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`world-panel ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button type="button" className="panel-close" ref={close} aria-label="Tutup" onClick={onClose}>×</button></header>
        {children}
      </section>
    </div>
  );
}
