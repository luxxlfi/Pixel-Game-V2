import { cosmeticCatalog } from '../data/assetCatalog';
import type { CharacterAppearance, CosmeticCategory, Direction } from '../types/character';
import { CharacterStage } from './CharacterStage';
import { ItemPanel, itemLabels } from './ItemPanel';
import { PixelIcon, type PixelIconName } from './PixelIcon';

const categories: { id: CosmeticCategory; icon: PixelIconName }[] = [
  { id: 'hat', icon: 'hat' },
  { id: 'shirt', icon: 'outfit' },
  { id: 'pants', icon: 'pants' },
  { id: 'shoes', icon: 'shoes' },
  { id: 'accessory', icon: 'accessory' },
];

interface CatalogScreenProps {
  appearance: CharacterAppearance;
  activeCategory: CosmeticCategory;
  status: string;
  onCategoryChange: (category: CosmeticCategory) => void;
  onDirectionChange: (direction: Direction) => void;
  onSelectItem: (category: CosmeticCategory, id: string) => void;
  onEdit: () => void;
  onReset: () => void;
  onSave: () => void;
}

export function CatalogScreen(props: CatalogScreenProps) {
  return (
    <div className="studio">
      <CharacterStage
        title="Katalog"
        appearance={props.appearance}
        onDirectionChange={props.onDirectionChange}
        actions={<button type="button" className="button wood" onClick={props.onEdit}><PixelIcon name="back" />Edit karakter</button>}
      />
      <section className="book" aria-label="Katalog item">
        <nav className="tabs" aria-label="Kategori">
          {categories.map((category) => (
            <button key={category.id} type="button" className={`tab ${props.activeCategory === category.id ? 'active' : ''}`} aria-pressed={props.activeCategory === category.id} onClick={() => props.onCategoryChange(category.id)}>
              <PixelIcon name={category.icon} />{itemLabels[category.id]}
            </button>
          ))}
        </nav>
        <div className="page">
          <div className="page-stack">
            <ItemPanel category={props.activeCategory} selected={props.appearance.cosmetics[props.activeCategory]} onSelect={props.onSelectItem} emptySlots={16} />
          </div>
        </div>
        <footer className="book-footer">
          <button type="button" className="button wood" onClick={props.onReset}><PixelIcon name="reset" />Reset</button>
          <button type="button" className="button blue" onClick={props.onSave}><PixelIcon name="save" />Simpan outfit</button>
          <button type="button" className="button green" disabled={cosmeticCatalog[props.activeCategory].length === 0} onClick={props.onSave}><PixelIcon name="check" />Pakai item</button>
        </footer>
        <div className="status" aria-live="polite">{props.status}</div>
      </section>
    </div>
  );
}
