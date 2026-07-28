/** Bölge dolgusunun saydamlığı — altındaki arazi ve semboller okunmaya devam etsin diye. */
export const BORDER_FILL_OPACITY = 0.3;

export const DEFAULT_BORDER_FILL = '#a8543f';
export const DEFAULT_BORDER_STROKE = '#3d2b1f';
export const DEFAULT_BORDER_STROKE_WIDTH = 2.5;

export const BORDER_STROKE_WIDTH_MIN = 0.5;
export const BORDER_STROKE_WIDTH_MAX = 8;
export const BORDER_STROKE_WIDTH_STEP = 0.5;

export const DEFAULT_BORDER_TENSION = 0;

export const DEFAULT_REGION_NAME_FONT_SIZE = 26;
export const REGION_NAME_FONT_SIZE_MIN = 8;
export const REGION_NAME_FONT_SIZE_MAX = 96;

export type BorderStrokeStyle = 'solid' | 'dashed' | 'dotted';

export const BORDER_STROKE_STYLES: readonly { value: BorderStrokeStyle; label: string }[] = [
  { value: 'solid', label: 'Düz' },
  { value: 'dashed', label: 'Kesikli' },
  { value: 'dotted', label: 'Noktalı' },
];

/**
 * Çizgi stilini Konva `dash` dizisine çevirir. Değerler ekran ölçeğine bölünür ki
 * yakınlaştırmada desenin sıklığı sabit kalsın.
 */
export function strokeDashPattern(
  style: BorderStrokeStyle | undefined,
  strokeWidth: number,
): number[] | undefined {
  switch (style) {
    case 'dashed':
      return [strokeWidth * 4, strokeWidth * 2.5];
    case 'dotted':
      return [strokeWidth * 0.1, strokeWidth * 2.2];
    default:
      return undefined;
  }
}
export const BORDER_TENSION_MIN = 0;
export const BORDER_TENSION_MAX = 1;
export const BORDER_TENSION_STEP = 0.05;

/** Eskimiş siyasi harita tonları — hepsi desatüre, parşömen üzerinde boğuk durur. */
export const BORDER_PALETTE: readonly { color: string; label: string }[] = [
  { color: '#a8543f', label: 'Kiremit' },
  { color: '#8a6d3f', label: 'Hardal' },
  { color: '#6f7a4a', label: 'Zeytin' },
  { color: '#4a7060', label: 'Yeşim' },
  { color: '#4f6675', label: 'Mavi-gri' },
  { color: '#6b5480', label: 'Erguvan' },
  { color: '#7a4f57', label: 'Şarap' },
  { color: '#5c5348', label: 'Kurşuni' },
  { color: '#3d2b1f', label: 'Mürekkep' },
  { color: '#e8d9b0', label: 'Parşömen' },
];

/** #rrggbb -> rgba(...) — dolguyu saydam yaparken kontur opak kalsın diye. */
export function hexToRgba(hex: string, alpha: number): string {
  const normalized = hex.replace('#', '');
  const full =
    normalized.length === 3
      ? normalized
          .split('')
          .map((character) => character + character)
          .join('')
      : normalized;
  const value = Number.parseInt(full.slice(0, 6), 16);
  if (Number.isNaN(value)) return `rgba(0, 0, 0, ${alpha})`;
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
