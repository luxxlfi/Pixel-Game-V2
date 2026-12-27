import { cosmeticCatalog } from '../data/assetCatalog';
import type { CosmeticCategory } from '../types/character';

export const itemLabels: Partial<Record<CosmeticCategory, string>> = {
  shirt: 'Baju', pants: 'Celana', shoes: 'Sepatu', hat: 'Topi', glasses: 'Kacamata', accessory: 'Aksesori',
};

interface ItemPanelProps {
  category: CosmeticCategory;
  selected: string | null;
  onSelect: (category: CosmeticCategory, id: string) => void;
  /** Number of empty places drawn while the category has no artwork. */
  emptySlots?: number;
}

export function ItemPanel({ category, selected, onSelect, emptySlots = 4 }: ItemPanelProps) {
  const items = cosmeticCatalog[category];
  const label = itemLabels[category] ?? category;
  return (
    <section className="card" aria-label={label}>
      <div className="card-head">
        <h2>{label}</h2>
        {items.length === 0 && <span className="empty-note">Belum ada gambar</span>}
      </div>
      <div className="item-grid">
        {items.length > 0 ? items.map((item) => (
          <button key={item.id} type="button" className={`tile ${selected === item.id ? 'active' : ''}`} aria-pressed={selected === item.id} aria-label={item.label} title={item.label} onClick={() => onSelect(category, item.id)}>
            <img src={item.iconUrl} alt="" />
          </button>
        )) : Array.from({ length: emptySlots }, (_, index) => <span key={index} className="tile empty" aria-hidden="true" />)}
      </div>
    </section>
  );
}
