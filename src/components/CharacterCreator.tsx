import { useRef } from 'react';
import { cosmeticsFor } from '../data/assetCatalog';
import { HAIR_COLORS, HAIR_HIGHLIGHTS, SKIN_COLORS } from '../data/hairColors';
import { LONGEST_NAME } from '../storage/characterStorage';
import type { CharacterAppearance, CosmeticCategory, Direction, Gender, Height } from '../types/character';
import { CharacterStage } from './CharacterStage';
import { ColorSwatches } from './ColorSwatches';
import { PixelIcon } from './PixelIcon';
import { PortraitThumb } from './PortraitThumb';

const genders: { id: Gender; label: string }[] = [
  { id: 'male', label: 'Cowok' }, { id: 'female', label: 'Cewek' },
];
const heights: { id: Height; label: string }[] = [
  { id: 'short', label: 'Pendek' }, { id: 'medium', label: 'Sedang' }, { id: 'tall', label: 'Tinggi' },
];

interface CharacterCreatorProps {
  appearance: CharacterAppearance;
  activeSlot: 1 | 2 | 3;
  status: string;
  onNameChange: (name: string) => void;
  onGenderChange: (gender: Gender) => void;
  onDirectionChange: (direction: Direction) => void;
  onHeightChange: (height: Height) => void;
  onCosmeticChange: (category: CosmeticCategory, id: string | null) => void;
  onHairColorChange: (color: string | null) => void;
  onHairHighlightChange: (color: string | null) => void;
  onSkinColorChange: (color: string | null) => void;
  onSlotChange: (slot: 1 | 2 | 3) => void;
  onSave: () => void;
  onLoad: () => void;
  onRandomize: () => void;
  onReset: () => void;
  /** Returns whether the character is finished. */
  onConfirm: () => boolean;
  /** Leaves without saving. */
  onCancel: () => void;
}

/** The character's own looks. Clothes, hats and accessories are only changed in the game, at the wardrobe in the house. */
export function CharacterCreator(props: CharacterCreatorProps) {
  const { appearance } = props;
  const name = useRef<HTMLInputElement>(null);
  const { cosmetics } = appearance;
  const portrait = {
    gender: appearance.gender,
    hair: cosmetics.hair,
    eyes: cosmetics.eyes,
    mouth: cosmetics.mouth,
    hairColor: appearance.hairColor,
    hairHighlight: appearance.hairHighlight,
    skinColor: appearance.skinColor,
  };
  const portraitTiles = (category: 'hair' | 'eyes' | 'mouth') => cosmeticsFor(category, appearance.gender).map((option) => (
    <button key={option.id} type="button" className={`choice ${cosmetics[category] === option.id ? 'active' : ''}`} aria-pressed={cosmetics[category] === option.id} onClick={() => props.onCosmeticChange(category, option.id)}>
      <span className={`tile portrait ${category === 'hair' ? '' : 'close-up'}`}><PortraitThumb {...portrait} {...{ [category]: option.id }} focus={category} /></span>
      <span className="choice-name">{option.label}</span>
    </button>
  ));

  return (
    <div className="studio">
      <CharacterStage
        title="Buat Karakter"
        appearance={appearance}
        onDirectionChange={props.onDirectionChange}
        actions={<>
          <button type="button" className="button wood" onClick={props.onCancel}><PixelIcon name="back" />Batal</button>
          <button type="button" className="button green" onClick={props.onReset}><PixelIcon name="reset" />Reset</button>
          <button type="button" className="button blue" onClick={props.onRandomize}><PixelIcon name="dice" />Acak</button>
        </>}
      >
        <div className="gender-row">
          {genders.map((gender) => (
            <button key={gender.id} type="button" className={`gender ${gender.id} ${appearance.gender === gender.id ? 'active' : ''}`} aria-pressed={appearance.gender === gender.id} aria-label={gender.label} title={gender.label} onClick={() => props.onGenderChange(gender.id)}>
              <PixelIcon name={gender.id} />
            </button>
          ))}
        </div>
        <div className="rail height-options" role="group" aria-label="Tinggi badan">
          <span className="rail-title">Tinggi</span>
          {heights.map((height) => (
            <button key={height.id} type="button" className={appearance.height === height.id ? 'active' : ''} aria-pressed={appearance.height === height.id} onClick={() => props.onHeightChange(height.id)}>
              <i className={`figure ${height.id}`} aria-hidden="true" />{height.label}
            </button>
          ))}
        </div>
      </CharacterStage>

      <section className="book" aria-label="Pilihan tampilan">
        <div className="page">
          <div className="page-columns with-name">
            <label className="card name-card">
              <span>Nama Karakter</span>
              <input ref={name} type="text" value={appearance.name} maxLength={LONGEST_NAME} placeholder="Isi namamu" autoComplete="off" autoCapitalize="words" spellCheck={false} enterKeyHint="done" onChange={(event) => props.onNameChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
            </label>
            <section className="card" aria-label="Rambut dan kulit">
              <h2>Gaya Rambut</h2>
              <div className="choices hair-choices">{portraitTiles('hair')}</div>
              <h2>Warna Rambut</h2>
              <ColorSwatches label="Warna rambut" options={HAIR_COLORS} value={appearance.hairColor} onChange={props.onHairColorChange} />
              <h2>Kilau Rambut</h2>
              <ColorSwatches label="Kilau rambut" options={HAIR_HIGHLIGHTS} value={appearance.hairHighlight} onChange={props.onHairHighlightChange} />
              <h2>Warna Kulit</h2>
              <ColorSwatches label="Warna kulit" options={SKIN_COLORS} value={appearance.skinColor} onChange={props.onSkinColorChange} />
            </section>
            <section className="card" aria-label="Mata dan mulut">
              <h2>Mata</h2>
              <div className="choices eyes-choices">{portraitTiles('eyes')}</div>
              <h2>Mulut</h2>
              <div className="choices mouth-choices">{portraitTiles('mouth')}</div>
            </section>
          </div>
        </div>
        <footer className="book-footer">
          <div className="save-slots" role="group" aria-label="Slot simpan">
            <span>Slot</span>
            {([1, 2, 3] as const).map((slot) => (
              <button key={slot} type="button" className={`slot ${props.activeSlot === slot ? 'active' : ''}`} aria-pressed={props.activeSlot === slot} onClick={() => props.onSlotChange(slot)}>{slot}</button>
            ))}
            <button type="button" className="button wood" onClick={props.onLoad}><PixelIcon name="load" />Muat</button>
          </div>
          <button type="button" className="button blue" onClick={props.onSave}><PixelIcon name="save" />Simpan</button>
          <button type="button" className="button green" onClick={() => { if (!props.onConfirm()) name.current?.focus(); }}><PixelIcon name="check" />Simpan dan lanjut</button>
        </footer>
        <div className="status" aria-live="polite">{props.status}</div>
      </section>
    </div>
  );
}
