import { getCosmetic } from '../data/assetCatalog';
import type { CharacterAppearance, CosmeticCategory, Direction } from '../types/character';
import { CharacterStage } from './CharacterStage';
import { ItemPanel, itemLabels } from './ItemPanel';
import { PixelIcon, type PixelIconName } from './PixelIcon';

const tabs: { id: CosmeticCategory; icon: PixelIconName; categories: CosmeticCategory[] }[] = [
  { id: 'hat', icon: 'hat', categories: ['hat'] },
  { id: 'shirt', icon: 'outfit', categories: ['shirt'] },
  { id: 'pants', icon: 'pants', categories: ['pants'] },
  { id: 'shoes', icon: 'shoes', categories: ['shoes'] },
  { id: 'accessory', icon: 'accessory', categories: ['glasses', 'accessory'] },
];

interface CatalogScreenProps {
  appearance: CharacterAppearance;
  activeCategory: CosmeticCategory;
  status: string;
  onCategoryChange: (category: CosmeticCategory) => void;
  onDirectionChange: (direction: Direction) => void;
  onSelectItem: (category: CosmeticCategory, id: string | null) => void;
  onEdit: () => void;
  onReset: () => void;
  onSave: () => void;
  onEnterWorld: () => void;
  /** Opened from the wardrobe in the house, where the only way leads back. */
  atWardrobe: boolean;
}

export function CatalogScreen(props: CatalogScreenProps) {
  const { appearance, activeCategory, atWardrobe } = props;
  const { categories } = tabs.find((tab) => tab.id === activeCategory) ?? tabs[0];
  const worn = categories.some((category) => getCosmetic(category, appearance.cosmetics[category], appearance.gender));
  return (
    <div className="studio">
      <CharacterStage
        title={atWardrobe ? 'Lemari' : 'Katalog'}
        appearance={appearance}
        onDirectionChange={props.onDirectionChange}
        actions={atWardrobe ? (
          <button type="button" className="button green" onClick={props.onEnterWorld}><PixelIcon name="check" />Kembali ke rumah</button>
        ) : (
          <>
            <button type="button" className="button wood" onClick={props.onEdit}><PixelIcon name="back" />Edit karakter</button>
            <button type="button" className="button green" onClick={props.onEnterWorld}><PixelIcon name="world" />Masuk dunia</button>
          </>
        )}
      />
      <section className="book" aria-label="Katalog item">
        <nav className="tabs" aria-label="Kategori">
          {tabs.map((tab) => (
            <button key={tab.id} type="button" className={`tab ${activeCategory === tab.id ? 'active' : ''}`} aria-pressed={activeCategory === tab.id} onClick={() => props.onCategoryChange(tab.id)}>
              <PixelIcon name={tab.icon} />{itemLabels[tab.id]}
            </button>
          ))}
        </nav>
        <div className="page">
          <div className="page-stack">
            {categories.map((category) => (
              <ItemPanel key={category} category={category} gender={appearance.gender} selected={appearance.cosmetics[category]} onSelect={props.onSelectItem} slots={16 / categories.length} />
            ))}
          </div>
        </div>
        <footer className="book-footer">
          <button type="button" className="button wood" onClick={props.onReset}><PixelIcon name="reset" />Reset</button>
          <button type="button" className="button blue" onClick={props.onSave}><PixelIcon name="save" />Simpan outfit</button>
          <button type="button" className="button green" disabled={!worn} onClick={props.onSave}><PixelIcon name="check" />Pakai item</button>
        </footer>
        <div className="status" aria-live="polite">{props.status}</div>
      </section>
    </div>
  );
}
