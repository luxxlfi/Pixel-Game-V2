import type { ReactNode } from 'react';
import type { CharacterAppearance, Direction } from '../types/character';
import { PhaserPreview } from './PhaserPreview';

const directions: { id: Direction; label: string }[] = [
  { id: 'front', label: 'Depan' }, { id: 'right', label: 'Kanan' }, { id: 'back', label: 'Belakang' }, { id: 'left', label: 'Kiri' },
];

interface CharacterStageProps {
  title: string;
  appearance: CharacterAppearance;
  onDirectionChange: (direction: Direction) => void;
  /** Controls beside the character. */
  children?: ReactNode;
  actions?: ReactNode;
}

export function CharacterStage({ title, appearance, onDirectionChange, children, actions }: CharacterStageProps) {
  return (
    <section className="stage-column" aria-label="Preview karakter">
      <h1 className="sign">{title}</h1>
      <div className="stage">
        {children}
        <div className="platform" aria-hidden="true" />
        <div className="sprite-window"><PhaserPreview appearance={appearance} /></div>
      </div>
      <div className="view-controls" role="group" aria-label="Arah karakter">
        {directions.map((direction) => (
          <button key={direction.id} type="button" className={`mini-button ${appearance.direction === direction.id ? 'active' : ''}`} aria-pressed={appearance.direction === direction.id} aria-label={`Tampak ${direction.label.toLowerCase()}`} onClick={() => onDirectionChange(direction.id)}>
            {direction.label}
          </button>
        ))}
      </div>
      {actions && <div className="stage-actions">{actions}</div>}
    </section>
  );
}
