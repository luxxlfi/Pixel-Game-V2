export interface ColorOption {
  label: string;
  /** null keeps the colours of the original artwork. */
  value: string | null;
  /** Colour of the button, for an original that has a colour of its own. */
  swatch?: string;
}

export const HAIR_COLORS: ColorOption[] = [
  { label: 'Warna asli', value: null },
  { label: 'Hitam', value: '#3a3540' },
  { label: 'Cokelat tua', value: '#5f3d31' },
  { label: 'Cokelat', value: '#8f5c3c' },
  { label: 'Karamel', value: '#bd7f4b' },
  { label: 'Pirang', value: '#e6bd6a' },
  { label: 'Perak', value: '#b3b9c4' },
  { label: 'Merah', value: '#b8443a' },
  { label: 'Hijau', value: '#6f9150' },
  { label: 'Toska', value: '#3f9d9d' },
  { label: 'Biru', value: '#5a86cc' },
  { label: 'Ungu', value: '#8b63b8' },
  { label: 'Pink', value: '#ea8dab' },
];

export const HAIR_HIGHLIGHTS: ColorOption[] = [
  { label: 'Tanpa kilau warna', value: null },
  { label: 'Krem', value: '#f6dfb8' },
  { label: 'Oranye', value: '#f0a35e' },
  { label: 'Hijau muda', value: '#a9d68c' },
  { label: 'Biru muda', value: '#86cdea' },
  { label: 'Ungu muda', value: '#c09be6' },
  { label: 'Pink muda', value: '#f7a8c6' },
];

/** The skin of the original artwork. */
export const ORIGINAL_SKIN = '#fcd7cc';

/** Named "Kulit …" so that no two colour buttons on the page share a name. */
export const SKIN_COLORS: ColorOption[] = [
  { label: 'Kulit asli', value: null, swatch: ORIGINAL_SKIN },
  { label: 'Kulit putih', value: '#ffe6d9' },
  { label: 'Kulit krem', value: '#f7d0a6' },
  { label: 'Kulit langsat', value: '#e8b283' },
  { label: 'Kulit sawo matang', value: '#c98c5e' },
  { label: 'Kulit cokelat', value: '#a66b45' },
  { label: 'Kulit cokelat tua', value: '#875338' },
  { label: 'Kulit gelap', value: '#694130' },
];

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}
