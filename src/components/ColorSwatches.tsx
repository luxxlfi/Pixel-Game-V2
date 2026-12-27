import type { ColorOption } from '../data/hairColors';

interface ColorSwatchesProps {
  label: string;
  options: ColorOption[];
  value: string | null;
  onChange: (value: string | null) => void;
}

export function ColorSwatches({ label, options, value, onChange }: ColorSwatchesProps) {
  const isCustom = value !== null && !options.some((option) => option.value === value);
  const original = options.find((option) => option.value === null);
  return (
    <div className="swatches" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          className={`swatch ${option.value ?? option.swatch ? '' : 'none'} ${option.value === value ? 'active' : ''}`}
          style={{ backgroundColor: option.value ?? option.swatch }}
          aria-label={option.label}
          aria-pressed={option.value === value}
          title={option.label}
          onClick={() => onChange(option.value)}
        />
      ))}
      <label className={`swatch custom ${isCustom ? 'active' : ''}`} title="Pilih warna sendiri" style={isCustom ? { background: value } : undefined}>
        <input type="color" aria-label={`${label}: pilih warna sendiri`} value={value ?? original?.swatch ?? '#8f5c3c'} onChange={(event) => onChange(event.target.value)} />
      </label>
    </div>
  );
}
