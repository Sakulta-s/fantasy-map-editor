export const CANVAS_SIZE_MIN = 400;
export const CANVAS_SIZE_MAX = 4000;

export interface CanvasSizePreset {
  label: string;
  width: number;
  height: number;
}

export const CANVAS_SIZE_PRESETS: readonly CanvasSizePreset[] = [
  { label: 'Yatay', width: 1600, height: 1000 },
  { label: 'Dikey', width: 1000, height: 1600 },
  { label: 'Kare', width: 1400, height: 1400 },
  { label: 'Geniş', width: 2400, height: 1200 },
];

export function clampCanvasSize(value: number): number {
  if (!Number.isFinite(value)) return CANVAS_SIZE_MIN;
  return Math.round(Math.min(CANVAS_SIZE_MAX, Math.max(CANVAS_SIZE_MIN, value)));
}
