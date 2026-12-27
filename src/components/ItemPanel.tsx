import { cosmeticCatalog, cosmeticsFor, getCosmetic } from '../data/assetCatalog';
import type { CosmeticCategory, Gender } from '../types/character';

export const itemLabels: Partial<Record<CosmeticCategory, string>> = {
  shirt: 'Baju', pants: 'Celana', shoes: 'Sepatu', hat: 'Topi', glasses: 'Kacamata', accessory: 'Aksesori',
};

interface ItemPanelProps {
  category: CosmeticCategory;
  gender: Gender;
  selected: string | null;
  /** Gets null when the item that is worn is clicked again, to take it off. */
  onSelect: (category: CosmeticCategory, id: string | null) => void;
  /** Number of places in the grid. Those without an item are drawn empty. */
  slots: number;
}

export function ItemPanel({ category, gender, selected, onSelect, slots }: ItemPanelProps) {
  const items = cosmeticsFor(category, gender);
  const label = itemLabels[category] ?? category;
  const emptyNote = cosmeticCatalog[category].length > 0 ? `Khusus ${gender === 'male' ? 'Cewek' : 'Cowok'}` : 'Belum ada gambar';
  return (
    <section className="card" aria-label={label}>
      <div className="card-head">
        <h2>{label}</h2>
        {items.length === 0 && <span className="empty-note">{emptyNote}</span>}
      </div>
      <div className="item-grid">
        {items.map((item) => (
          <button key={item.id} type="button" className={`tile ${selected === item.id ? 'active' : ''}`} aria-pressed={selected === item.id} aria-label={item.label} title={item.label} onClick={(event) => {
            // Quick clicks in a row count as one, otherwise the second would take the item off again.
            if (event.detail < 2) onSelect(category, selected === item.id ? null : item.id);
          }}>
            <img src={(getCosmetic(category, item.id, gender) ?? item).iconUrl} alt="" />
          </button>
        ))}
        {Array.from({ length: Math.max(0, slots - items.length) }, (_, index) => <span key={index} className="tile empty" aria-hidden="true" />)}
      </div>
    </section>
  );
}
