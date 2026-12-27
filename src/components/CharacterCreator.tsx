import { cosmeticCatalog } from '../data/assetCatalog';
import { HAIR_COLORS, HAIR_HIGHLIGHTS } from '../data/hairColors';
import type { CreatorTab } from '../hooks/useCharacterCreator';
import type { CharacterAppearance, CosmeticCategory, Direction, Gender, Height } from '../types/character';
import { CharacterStage } from './CharacterStage';
import { ColorSwatches } from './ColorSwatches';
import { ItemPanel } from './ItemPanel';
import { PixelIcon } from './PixelIcon';
import { PortraitThumb } from './PortraitThumb';

const tabs: { id: CreatorTab; label: string; categories: CosmeticCategory[] }[] = [
  { id: 'hair', label: 'Rambut', categories: [] },
  { id: 'outfit', label: 'Pakaian', categories: ['shirt', 'pants', 'shoes'] },
  { id: 'hat', label: 'Topi', categories: ['hat'] },
  { id: 'accessory', label: 'Aksesori', categories: ['glasses', 'accessory'] },
];
const genders: { id: Gender; label: string }[] = [
  { id: 'male', label: 'Cowok' }, { id: 'female', label: 'Cewek' },
];
const heights: { id: Height; label: string }[] = [
  { id: 'short', label: 'Pendek' }, { id: 'medium', label: 'Sedang' }, { id: 'tall', label: 'Tinggi' },
];

interface CharacterCreatorProps {
  appearance: CharacterAppearance;
  activeTab: CreatorTab;
  activeSlot: 1 | 2 | 3;
  status: string;
  onTabChange: (tab: CreatorTab) => void;
  onGenderChange: (gender: Gender) => void;
  onDirectionChange: (direction: Direction) => void;
  onHeightChange: (height: Height) => void;
  onCosmeticChange: (category: CosmeticCategory, id: string) => void;
  onHairColorChange: (color: string | null) => void;
  onHairHighlightChange: (color: string | null) => void;
  onSlotChange: (slot: 1 | 2 | 3) => void;
  onSave: () => void;
  onLoad: () => void;
  onRandomize: () => void;
  onReset: () => void;
  onConfirm: () => void;
}

export function CharacterCreator(props: CharacterCreatorProps) {
  const { appearance } = props;
  const { cosmetics } = appearance;
  const portrait = {
    gender: appearance.gender,
    hair: cosmetics.hair,
    eyes: cosmetics.eyes,
    mouth: cosmetics.mouth,
    hairColor: appearance.hairColor,
    hairHighlight: appearance.hairHighlight,
  };
  const portraitTiles = (category: 'hair' | 'eyes' | 'mouth') => cosmeticCatalog[category].map((option) => (
    <button key={option.id} type="button" className={`choice ${cosmetics[category] === option.id ? 'active' : ''}`} aria-pressed={cosmetics[category] === option.id} onClick={() => props.onCosmeticChange(category, option.id)}>
      <span className={`tile portrait ${category === 'hair' ? '' : 'close-up'}`}><PortraitThumb {...portrait} {...{ [category]: option.id }} focus={category} /></span>
      <span className="choice-name">{option.label}</span>
    </button>
  ));
  const activeTab = tabs.find((tab) => tab.id === props.activeTab) ?? tabs[0];

  return (
    <div className="studio">
      <CharacterStage
        title="Buat Karakter"
        appearance={appearance}
        onDirectionChange={props.onDirectionChange}
        actions={<>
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
        <nav className="tabs" aria-label="Kategori">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" className={`tab ${activeTab.id === tab.id ? 'active' : ''}`} aria-pressed={activeTab.id === tab.id} onClick={() => props.onTabChange(tab.id)}>
              <PixelIcon name={tab.id} />{tab.label}
            </button>
          ))}
        </nav>
        <div className="page">
          {activeTab.id === 'hair' ? (
            <>
              <div className="page-columns">
                <section className="card hair-card" aria-label="Rambut">
                  <h2>Gaya Rambut</h2>
                  <div className="choices hair-choices">{portraitTiles('hair')}</div>
                  <h2>Warna Rambut</h2>
                  <ColorSwatches label="Warna rambut" options={HAIR_COLORS} value={appearance.hairColor} onChange={props.onHairColorChange} />
                  <h2>Kilau Rambut</h2>
                  <ColorSwatches label="Kilau rambut" options={HAIR_HIGHLIGHTS} value={appearance.hairHighlight} onChange={props.onHairHighlightChange} />
                </section>
                <section className="card" aria-label="Mata dan mulut">
                  <h2>Mata</h2>
                  <div className="choices eyes-choices">{portraitTiles('eyes')}</div>
                  <h2>Mulut</h2>
                  <div className="choices mouth-choices">{portraitTiles('mouth')}</div>
                </section>
              </div>
              <div className="page-row">
                {(['shirt', 'hat', 'accessory'] as const).map((category) => (
                  <ItemPanel key={category} category={category} selected={cosmetics[category]} onSelect={props.onCosmeticChange} />
                ))}
              </div>
            </>
          ) : (
            <div className="page-stack">
              {activeTab.categories.map((category) => (
                <ItemPanel key={category} category={category} selected={cosmetics[category]} onSelect={props.onCosmeticChange} emptySlots={8} />
              ))}
            </div>
          )}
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
          <button type="button" className="button green" onClick={props.onConfirm}><PixelIcon name="check" />Lanjut ke katalog</button>
        </footer>
        <div className="status" aria-live="polite">{props.status}</div>
      </section>
    </div>
  );
}
