import type { TextLabel } from '@/lib/types/map.types';

/** Etiketlerde kullanılan yazı ailesi — parşömen üzerinde serifli durması için. */
export const LABEL_FONT_FAMILY = 'Georgia, "Times New Roman", serif';

/** Etiketin tıklama alanına eklenen pay (harita px). Küçük yazıyı yakalamayı kolaylaştırır. */
export const LABEL_HIT_PADDING = 10;

export const LABEL_CURVE_MIN = -180;
export const LABEL_CURVE_MAX = 180;
export const LABEL_CURVE_STEP = 5;

/**
 * Kavis tutamağının konumu ile kavis açısı arasındaki dönüşüm.
 * Tutamağı metnin yarı genişliği kadar yukarı çekmek 90°'ye denk gelir —
 * uzun etiketlerde de kısa etiketlerde de sürükleme hissi aynı kalır.
 */
export function curveToHandleOffset(curve: number, textWidth: number): number {
  return (-curve / 90) * (textWidth / 2);
}

export function handleOffsetToCurve(offset: number, textWidth: number): number {
  if (textWidth === 0) return 0;
  const raw = (-offset / (textWidth / 2)) * 90;
  return Math.min(LABEL_CURVE_MAX, Math.max(LABEL_CURVE_MIN, Math.round(raw)));
}

export interface GlyphPlacement {
  char: string;
  x: number;
  y: number;
  /** Radyan cinsinden dönüş */
  rotation: number;
}

export interface LabelBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface LabelLayout {
  glyphs: GlyphPlacement[];
  bounds: LabelBounds;
  /** Bükülmemiş metnin toplam genişliği */
  width: number;
}

export function labelFontString(fontSize: number, fontStyle: TextLabel['fontStyle']): string {
  const prefix = fontStyle === 'bold' ? 'bold ' : fontStyle === 'italic' ? 'italic ' : '';
  return `${prefix}${fontSize}px ${LABEL_FONT_FAMILY}`;
}

let measureContext: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (measureContext) return measureContext;
  if (typeof document === 'undefined') return null;
  measureContext = document.createElement('canvas').getContext('2d');
  return measureContext;
}

/**
 * Etiketin harflerini yerleştirir. Kavis 0 ise düz bir satır, değilse harfleri
 * bir yay üzerine dizer ve her harfi teğete göre döndürür.
 *
 * Koordinatlar etiketin kendi düğümüne göredir; (0,0) bükülmemiş metnin sol üst
 * köşesidir, böylece kavis değiştiğinde metnin ortası yerinde kalır.
 */
export function layoutLabel(
  text: string,
  fontSize: number,
  fontStyle: TextLabel['fontStyle'],
  curve: number,
): LabelLayout {
  const context = getMeasureContext();
  const characters = Array.from(text);

  if (!context || characters.length === 0) {
    return {
      glyphs: [],
      bounds: { minX: 0, minY: 0, maxX: 0, maxY: fontSize },
      width: 0,
    };
  }

  context.font = labelFontString(fontSize, fontStyle);
  const widths = characters.map((character) => context.measureText(character).width);
  const total = widths.reduce((sum, width) => sum + width, 0);
  const middleY = fontSize / 2;

  const glyphs: GlyphPlacement[] = [];
  const angle = (curve * Math.PI) / 180;

  if (Math.abs(angle) < 1e-3 || total === 0) {
    let cursor = 0;
    characters.forEach((character, index) => {
      glyphs.push({ char: character, x: cursor + widths[index] / 2, y: middleY, rotation: 0 });
      cursor += widths[index];
    });
    return {
      glyphs,
      bounds: { minX: 0, minY: 0, maxX: total, maxY: fontSize },
      width: total,
    };
  }

  const sign = angle > 0 ? 1 : -1;
  const radius = total / Math.abs(angle);
  const centerX = total / 2;
  const centerY = middleY + sign * radius;

  let cursor = 0;
  characters.forEach((character, index) => {
    const arcLength = cursor + widths[index] / 2;
    const t = (arcLength - total / 2) / radius;
    glyphs.push({
      char: character,
      x: centerX + radius * Math.sin(t),
      y: centerY - sign * radius * Math.cos(t),
      rotation: sign * t,
    });
    cursor += widths[index];
  });

  // Harf kutularını da kapsayacak şekilde sınırları genişlet.
  const half = fontSize * 0.7;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const glyph of glyphs) {
    minX = Math.min(minX, glyph.x - half);
    maxX = Math.max(maxX, glyph.x + half);
    minY = Math.min(minY, glyph.y - half);
    maxY = Math.max(maxY, glyph.y + half);
  }

  return { glyphs, bounds: { minX, minY, maxX, maxY }, width: total };
}
